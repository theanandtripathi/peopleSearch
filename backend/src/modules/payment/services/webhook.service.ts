import { WebhookRepository } from '../repositories/webhook.repository';
import { SubscriptionRepository } from '../repositories/subscription.repository';
import { PaymentRepository } from '../repositories/payment.repository';
import { InvoiceRepository } from '../repositories/invoice.repository';
import { PlanRepository } from '../repositories/plan.repository';
import { razorpayConfig } from '../providers/razorpay/razorpay.config';
import { prisma } from '@/config/database';
import { logger } from '@/config/logger';
import { ProviderEvent } from '../types/provider.types';
import { SubscriptionStatus, PaymentStatus, InvoiceStatus, UserPlan } from '@prisma/client';

export class WebhookService {
  private webhookRepo = new WebhookRepository();
  private subRepo = new SubscriptionRepository();
  private paymentRepo = new PaymentRepository();
  private invoiceRepo = new InvoiceRepository();
  private planRepo = new PlanRepository();

  async processEvent(event: ProviderEvent) {
    const existingEvent = await this.webhookRepo.findByEventId(event.id);
    
    if (existingEvent) {
      if (existingEvent.status === 'SUCCEEDED') {
        logger.info(`Webhook event ${event.id} already processed. Skipping.`);
        return { success: true, duplicate: true };
      }
      logger.info(`Webhook event ${event.id} already received with status ${existingEvent.status}. Re-processing.`);
    } else {
      await this.webhookRepo.create(event.id);
    }

    try {
      logger.info(`Processing Razorpay webhook event type: ${event.type}`, { eventId: event.id });
      
      switch (event.type) {
        case 'subscription.activated':
        case 'subscription.updated':
          await this.handleSubscriptionUpdated(event.data.subscription?.entity || event.data.object);
          break;

        case 'subscription.charged':
          await this.handleSubscriptionCharged(
            event.data.subscription?.entity,
            event.data.payment?.entity || event.data.object
          );
          break;

        case 'subscription.cancelled':
        case 'subscription.completed':
          await this.handleSubscriptionDeleted(event.data.subscription?.entity || event.data.object);
          break;

        case 'payment.captured':
          await this.handlePaymentCaptured(event.data.payment?.entity || event.data.object);
          break;

        case 'payment.failed':
          await this.handlePaymentFailed(event.data.payment?.entity || event.data.object);
          break;

        case 'refund.created':
          await this.handleChargeRefunded(event.data.refund?.entity || event.data.object);
          break;

        default:
          logger.info(`Unhandled Razorpay webhook event type: ${event.type}`);
      }

      await this.webhookRepo.updateStatus(event.id, 'SUCCEEDED');
      return { success: true };
    } catch (err: any) {
      logger.error(`Error processing webhook event ${event.id}:`, err);
      await this.webhookRepo.updateStatus(event.id, 'FAILED', err.message || String(err));
      throw err;
    }
  }

  private async handleSubscriptionUpdated(razorpaySub: any) {
    logger.info(`Handling subscription.activated/updated: ${razorpaySub.id}`);
    
    const subDetails = await this.mapSubscriptionObject(razorpaySub);
    
    const user = await prisma.user.findUnique({
      where: { stripeCustomerId: subDetails.customerId }
    });

    if (!user) {
      logger.warn(`User with Razorpay Customer ID ${subDetails.customerId} not found.`);
      return;
    }

    let planSlug = 'free';
    for (const [slug, priceId] of Object.entries(razorpayConfig.priceMap)) {
      if (priceId === subDetails.priceId) {
        planSlug = slug;
        break;
      }
    }

    const plan = await this.planRepo.findBySlug(planSlug);
    if (!plan) {
      logger.warn(`Plan matching slug ${planSlug} not found in DB.`);
      return;
    }

    const status = this.mapProviderStatus(subDetails.status);
    await this.subRepo.upsert({
      userId: user.id,
      planId: plan.id,
      status: status,
      providerSubscriptionId: subDetails.id,
      currentPeriodStart: subDetails.currentPeriodStart,
      currentPeriodEnd: subDetails.currentPeriodEnd,
      cancelAtPeriodEnd: subDetails.cancelAtPeriodEnd,
      canceledAt: subDetails.canceledAt,
      trialStart: subDetails.trialStart,
      trialEnd: subDetails.trialEnd
    });

    const userPlan = (status === 'ACTIVE' || status === 'TRIALING') && planSlug.startsWith('pro')
      ? UserPlan.PRO
      : UserPlan.FREE;

    const limit = userPlan === UserPlan.PRO ? plan.maxContacts : 5;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        plan: userPlan,
        lookupsLimit: limit,
        lookupsRemaining: limit
      }
    });
  }

  private async handleSubscriptionDeleted(razorpaySub: any) {
    logger.info(`Handling subscription.cancelled/completed: ${razorpaySub.id}`);
    
    const localSub = await this.subRepo.findByProviderSubscriptionId(razorpaySub.id);
    if (!localSub) {
      logger.warn(`Local subscription mapping not found for Razorpay Subscription ${razorpaySub.id}`);
      return;
    }

    await prisma.subscription.update({
      where: { id: localSub.id },
      data: {
        status: 'CANCELED',
        deletedAt: new Date()
      }
    });

    await prisma.user.update({
      where: { id: localSub.userId },
      data: {
        plan: UserPlan.FREE,
        lookupsLimit: 5,
        lookupsRemaining: 5
      }
    });
  }

  private async handleSubscriptionCharged(razorpaySub: any, payment: any) {
    logger.info(`Handling subscription.charged: sub=${razorpaySub?.id}, payment=${payment?.id}`);
    if (!razorpaySub || !payment) return;

    const user = await prisma.user.findUnique({
      where: { stripeCustomerId: razorpaySub.customer_id }
    });

    if (!user) {
      logger.warn(`User with Razorpay Customer ID ${razorpaySub.customer_id} not found.`);
      return;
    }

    let localSubId: string | null = null;
    const localSub = await this.subRepo.findByProviderSubscriptionId(razorpaySub.id);
    if (localSub) {
      localSubId = localSub.id;
    }

    await this.invoiceRepo.upsert({
      userId: user.id,
      subscriptionId: localSubId,
      providerInvoiceId: `inv_${payment.id}`,
      amount: payment.amount / 100,
      currency: payment.currency || 'INR',
      status: InvoiceStatus.PAID,
      pdfUrl: payment.notes?.invoice_pdf || null
    });

    await this.paymentRepo.create({
      userId: user.id,
      amount: payment.amount / 100,
      currency: payment.currency || 'INR',
      status: PaymentStatus.SUCCEEDED,
      type: 'SUBSCRIPTION',
      providerPaymentIntentId: payment.id,
      providerChargeId: payment.id,
      invoiceUrl: payment.notes?.invoice_pdf || undefined,
      paidAt: new Date()
    });
  }

  private async handlePaymentCaptured(payment: any) {
    logger.info(`Handling payment.captured: ${payment.id}`);
    const userId = payment.notes?.userId;
    if (!userId) return;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return;

    await this.paymentRepo.create({
      userId: user.id,
      amount: payment.amount / 100,
      currency: payment.currency || 'INR',
      status: PaymentStatus.SUCCEEDED,
      type: payment.notes?.billingInterval === 'ONE_TIME' ? 'ONE_TIME' : 'SUBSCRIPTION',
      providerPaymentIntentId: payment.id,
      providerChargeId: payment.id,
      paidAt: new Date()
    });

    let limit = 500;
    const planId = payment.notes?.planId;
    if (planId) {
      const plan = await this.planRepo.findById(planId);
      if (plan) {
        limit = plan.maxContacts;
      }
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        plan: UserPlan.PRO,
        lookupsLimit: limit,
        lookupsRemaining: limit
      }
    });
  }

  private async handlePaymentFailed(payment: any) {
    logger.info(`Handling payment.failed: ${payment.id}`);
    const userId = payment.notes?.userId;
    if (!userId) return;

    await this.paymentRepo.create({
      userId,
      amount: payment.amount / 100,
      currency: payment.currency || 'INR',
      status: PaymentStatus.FAILED,
      type: 'ONE_TIME',
      providerPaymentIntentId: payment.id,
      providerChargeId: payment.id
    });
  }

  private async handleChargeRefunded(refund: any) {
    logger.info(`Handling refund.created: ${refund.id}`);
    const paymentId = refund.payment_id;
    if (paymentId) {
      await this.paymentRepo.refund(paymentId, refund.amount / 100);
    }
  }

  private mapProviderStatus(status: string): SubscriptionStatus {
    const s = status.toLowerCase();
    if (s === 'active' || s === 'authenticated') return SubscriptionStatus.ACTIVE;
    if (s === 'trialing') return SubscriptionStatus.TRIALING;
    if (s === 'past_due') return SubscriptionStatus.PAST_DUE;
    if (s === 'canceled' || s === 'cancelled' || s === 'completed') return SubscriptionStatus.CANCELED;
    if (s === 'unpaid') return SubscriptionStatus.UNPAID;
    if (s === 'incomplete') return SubscriptionStatus.INCOMPLETE;
    if (s === 'paused') return SubscriptionStatus.PAUSED;
    return SubscriptionStatus.INCOMPLETE;
  }

  private async mapSubscriptionObject(sub: any) {
    return {
      id: sub.id,
      customerId: sub.customer_id || '',
      status: sub.status,
      priceId: sub.plan_id || '',
      currentPeriodStart: sub.current_start ? new Date(sub.current_start * 1000) : new Date(),
      currentPeriodEnd: sub.current_end ? new Date(sub.current_end * 1000) : new Date(),
      cancelAtPeriodEnd: !!sub.cancel_at_cycle_end,
      canceledAt: sub.cancelled_at ? new Date(sub.cancelled_at * 1000) : null,
      trialStart: sub.trial_start ? new Date(sub.trial_start * 1000) : null,
      trialEnd: sub.trial_end ? new Date(sub.trial_end * 1000) : null
    };
  }
}
