import { PaymentRepository } from '../repositories/payment.repository';
import { PlanRepository } from '../repositories/plan.repository';
import { RazorpayProvider } from '../providers/razorpay/razorpay.provider';
import { razorpayConfig } from '../providers/razorpay/razorpay.config';
import { prisma } from '@/config/database';
import { logger } from '@/config/logger';
import crypto from 'crypto';
import { PaymentStatus, SubscriptionStatus, UserPlan } from '@prisma/client';

const provider = new RazorpayProvider();

export class PaymentService {
  private paymentRepo = new PaymentRepository();
  private planRepo = new PlanRepository();

  async createCheckoutSession(params: {
    userId: string;
    planId: string;
    billingInterval: 'MONTHLY' | 'YEARLY' | 'ONE_TIME';
    successUrl: string;
    cancelUrl: string;
    couponCode?: string;
  }) {
    const user = await prisma.user.findUnique({ where: { id: params.userId } });
    if (!user) {
      throw new Error('User not found.');
    }

    const plan = await this.planRepo.findById(params.planId);
    if (!plan) {
      throw new Error('Pricing plan not found.');
    }

    let stripeCustomerId = user.stripeCustomerId;
    if (!stripeCustomerId || !stripeCustomerId.startsWith('cust_')) {
      logger.info(`Creating customer record on Razorpay for user: ${user.email}`);
      const customer = await provider.createCustomer({
        email: user.email,
        name: user.fullName,
        metadata: { userId: user.id }
      });
      stripeCustomerId = customer.id;

      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId }
      });
    }

    const priceId = razorpayConfig.priceMap[plan.slug];
    if (!priceId) {
      throw new Error(`No Plan ID mapped for plan slug: ${plan.slug}`);
    }

    const session = await provider.createCheckoutSession({
      customerId: stripeCustomerId,
      priceId,
      successUrl: params.successUrl,
      cancelUrl: params.cancelUrl,
      couponCode: params.couponCode,
      metadata: {
        userId: user.id,
        planId: plan.id,
        billingInterval: params.billingInterval
      }
    });

    const baseUrl = process.env.BACKEND_URL || 'http://localhost:4000';
    const checkoutUrl = `${baseUrl}/api/v1/payments/checkout-page?orderId=${session.orderId || ''}&subscriptionId=${session.subscriptionId || ''}&keyId=${session.keyId || ''}&amount=${session.amount || ''}&currency=${session.currency || ''}&userId=${user.id}`;

    return {
      checkoutUrl,
      sessionId: session.id,
      orderId: session.orderId,
      subscriptionId: session.subscriptionId,
      keyId: session.keyId,
      amount: session.amount,
      currency: session.currency
    };
  }

  async verifyPayment(params: {
    userId: string;
    razorpayOrderId?: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
    razorpaySubscriptionId?: string;
  }) {
    logger.info(`Verifying payment signature for user: ${params.userId}`);

    // If running in Mock Mode, skip crypto verification
    const isMock = !razorpayConfig.keyId || 
                   !razorpayConfig.keySecret || 
                   razorpayConfig.keyId === 'rzp_test_xxxxxxxxxxxxxxxx' || 
                   razorpayConfig.keySecret === 'your_secret_here';

    if (!isMock) {
      let expectedSignature = '';
      if (params.razorpaySubscriptionId) {
        // Subscription signature format: payment_id + '|' + subscription_id
        const body = params.razorpayPaymentId + '|' + params.razorpaySubscriptionId;
        expectedSignature = crypto
          .createHmac('sha256', razorpayConfig.keySecret)
          .update(body)
          .digest('hex');
      } else if (params.razorpayOrderId) {
        // Order signature format: order_id + '|' + payment_id
        const body = params.razorpayOrderId + '|' + params.razorpayPaymentId;
        expectedSignature = crypto
          .createHmac('sha256', razorpayConfig.keySecret)
          .update(body)
          .digest('hex');
      } else {
        throw new Error('Either razorpayOrderId or razorpaySubscriptionId must be provided.');
      }

      if (expectedSignature !== params.razorpaySignature) {
        logger.error('Razorpay signature verification failed.', { params });
        throw new Error('Payment verification failed: Invalid signature.');
      }
    } else {
      logger.info('[Razorpay Mock] Skipping actual signature check due to Mock Mode.');
    }

    const user = await prisma.user.findUnique({ where: { id: params.userId } });
    if (!user) {
      throw new Error('User not found.');
    }

    const isSubscription = !!params.razorpaySubscriptionId;

    if (isSubscription) {
      const providerSubId = params.razorpaySubscriptionId!;
      const subDetails = await provider.getSubscription(providerSubId);

      let planSlug = 'pro_monthly';
      for (const [slug, mappedPriceId] of Object.entries(razorpayConfig.priceMap)) {
        if (mappedPriceId === subDetails.priceId) {
          planSlug = slug;
          break;
        }
      }

      const plan = await prisma.plan.findUnique({ where: { slug: planSlug } });
      if (!plan) {
        throw new Error(`Plan slug ${planSlug} not found in database.`);
      }

      await prisma.subscription.upsert({
        where: { providerSubscriptionId: providerSubId },
        update: {
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: subDetails.currentPeriodStart,
          currentPeriodEnd: subDetails.currentPeriodEnd,
          cancelAtPeriodEnd: subDetails.cancelAtPeriodEnd,
          updatedAt: new Date()
        },
        create: {
          userId: user.id,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          providerSubscriptionId: providerSubId,
          currentPeriodStart: subDetails.currentPeriodStart,
          currentPeriodEnd: subDetails.currentPeriodEnd,
          cancelAtPeriodEnd: subDetails.cancelAtPeriodEnd
        }
      });

      await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: UserPlan.PRO,
          lookupsLimit: plan.maxContacts,
          lookupsRemaining: plan.maxContacts
        }
      });

      await prisma.payment.upsert({
        where: { providerPaymentIntentId: params.razorpayPaymentId },
        update: {
          status: PaymentStatus.SUCCEEDED,
          paidAt: new Date()
        },
        create: {
          userId: user.id,
          amount: 9.99,
          currency: 'INR',
          status: PaymentStatus.SUCCEEDED,
          type: 'SUBSCRIPTION',
          providerPaymentIntentId: params.razorpayPaymentId,
          paidAt: new Date()
        }
      });
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          plan: UserPlan.PRO,
          lookupsLimit: 500,
          lookupsRemaining: 500
        }
      });

      await prisma.payment.upsert({
        where: { providerPaymentIntentId: params.razorpayPaymentId },
        update: {
          status: PaymentStatus.SUCCEEDED,
          paidAt: new Date()
        },
        create: {
          userId: user.id,
          amount: 9.99,
          currency: 'INR',
          status: PaymentStatus.SUCCEEDED,
          type: 'ONE_TIME',
          providerPaymentIntentId: params.razorpayPaymentId,
          paidAt: new Date()
        }
      });
    }

    return { success: true };
  }

  async createPortalSession(userId: string, returnUrl: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.stripeCustomerId) {
      throw new Error('Customer does not have a registered billing profile.');
    }

    const session = await provider.createPortalSession({
      customerId: user.stripeCustomerId,
      returnUrl
    });

    return {
      portalUrl: session.url
    };
  }

  async getPaymentHistory(userId: string, page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [payments, total] = await Promise.all([
      this.paymentRepo.findByUserId(userId, skip, limit),
      this.paymentRepo.countByUserId(userId)
    ]);

    return {
      payments: payments.map(p => ({
        id: p.id,
        amount: p.amount.toString(),
        currency: p.currency,
        status: p.status,
        type: p.type,
        paidAt: p.paidAt,
        invoiceUrl: p.invoiceUrl
      })),
      total
    };
  }
}
