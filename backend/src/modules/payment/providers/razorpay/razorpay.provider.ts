import Razorpay from 'razorpay';
import crypto from 'crypto';
import { IPaymentProvider } from '../payment-provider.interface';
import { razorpayConfig } from './razorpay.config';
import { logger } from '@/config/logger';
import {
  CreateCustomerParams,
  ProviderCustomer,
  CreateCheckoutParams,
  CheckoutSession,
  CreatePortalParams,
  PortalSession,
  CreateSubscriptionParams,
  ProviderSubscription,
  CancelOptions,
  ProviderPaymentIntent,
  ProviderRefund,
  ProviderInvoice,
  ProviderEvent
} from '../../types/provider.types';

export class RazorpayProvider implements IPaymentProvider {
  private client: any = null;
  private isMock = false;

  constructor() {
    this.isMock = !razorpayConfig.keyId || 
                  !razorpayConfig.keySecret || 
                  razorpayConfig.keyId === 'rzp_test_xxxxxxxxxxxxxxxx' || 
                  razorpayConfig.keySecret === 'your_secret_here';

    if (!this.isMock) {
      this.client = new Razorpay({
        key_id: razorpayConfig.keyId,
        key_secret: razorpayConfig.keySecret,
      });
      logger.info('Razorpay provider initialized successfully.');
    } else {
      logger.warn('Razorpay keys not set or placeholder. Running Razorpay provider in MOCK mode.');
    }
  }

  async createCustomer(params: CreateCustomerParams): Promise<ProviderCustomer> {
    if (this.isMock) {
      logger.info('[Razorpay Mock] Creating customer', params as any);
      return {
        id: `cus_mock_${Math.random().toString(36).substring(7)}`,
        email: params.email,
        name: params.name
      };
    }
    
    // Clean name: keep only letters and spaces, fallback if empty or too short (Razorpay requires min 3 characters)
    let cleanName = params.name ? params.name.replace(/[^a-zA-Z\s]/g, '').trim() : '';
    if (cleanName.length < 3) {
      cleanName = 'PeopleScope User';
    }

    const customer = await this.client.customers.create({
      name: cleanName,
      email: params.email,
      notes: params.metadata
    });
    return {
      id: customer.id,
      email: customer.email,
      name: customer.name
    };
  }

  async getCustomer(providerId: string): Promise<ProviderCustomer> {
    if (this.isMock) {
      return {
        id: providerId,
        email: 'mock-customer@example.com',
        name: 'Mock Customer'
      };
    }
    const customer = await this.client.customers.fetch(providerId);
    return {
      id: customer.id,
      email: customer.email,
      name: customer.name
    };
  }

  async updateCustomer(providerId: string, params: Partial<CreateCustomerParams>): Promise<void> {
    if (this.isMock) return;
    
    let cleanName = params.name ? params.name.replace(/[^a-zA-Z\s]/g, '').trim() : undefined;
    if (cleanName !== undefined && cleanName.length < 3) {
      cleanName = 'PeopleScope User';
    }

    await this.client.customers.edit(providerId, {
      name: cleanName,
      email: params.email,
      notes: params.metadata
    });
  }

  async createCheckoutSession(params: CreateCheckoutParams): Promise<CheckoutSession> {
    const isSubscription = params.metadata?.billingInterval !== 'ONE_TIME';
    if (this.isMock) {
      logger.info('[Razorpay Mock] Creating checkout session', params as any);
      const mockId = isSubscription 
        ? `sub_mock_${Math.random().toString(36).substring(7)}` 
        : `order_mock_${Math.random().toString(36).substring(7)}`;
      return {
        id: mockId,
        url: `${params.successUrl}?session_id=${mockId}`,
        orderId: isSubscription ? undefined : mockId,
        subscriptionId: isSubscription ? mockId : undefined,
        keyId: 'rzp_test_mock_key',
        amount: 9900,
        currency: 'INR'
      };
    }

    if (isSubscription) {
      const resolvedPriceId = await this.resolvePlanId(params.priceId);
      const sub = await this.client.subscriptions.create({
        plan_id: resolvedPriceId,
        customer_notify: 1,
        quantity: 1,
        total_count: 120,
        notes: params.metadata,
      });
      return {
        id: sub.id,
        url: `${params.successUrl}?subscription_id=${sub.id}`,
        subscriptionId: sub.id,
        keyId: razorpayConfig.keyId,
        currency: 'INR'
      };
    } else {
      const amount = params.metadata?.amount ? parseFloat(params.metadata.amount) : 9.99;
      const order = await this.client.orders.create({
        amount: Math.round(amount * 100), // in paise
        currency: 'INR',
        receipt: `receipt_${Date.now()}`,
        notes: params.metadata,
      });
      return {
        id: order.id,
        url: `${params.successUrl}?order_id=${order.id}`,
        orderId: order.id,
        keyId: razorpayConfig.keyId,
        amount: order.amount,
        currency: order.currency
      };
    }
  }

  async createPortalSession(params: CreatePortalParams): Promise<PortalSession> {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return {
      id: `portal_mock_${Math.random().toString(36).substring(7)}`,
      url: `${frontendUrl}/billing?customerId=${params.customerId}`
    };
  }

  async createSubscription(params: CreateSubscriptionParams): Promise<ProviderSubscription> {
    if (this.isMock) {
      const now = new Date();
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      return {
        id: `sub_mock_${Math.random().toString(36).substring(7)}`,
        customerId: params.customerId,
        status: 'active',
        priceId: params.priceId,
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
        cancelAtPeriodEnd: false
      };
    }
    const resolvedPriceId = await this.resolvePlanId(params.priceId);
    const sub = await this.client.subscriptions.create({
      plan_id: resolvedPriceId,
      customer_notify: 1,
      quantity: 1,
      total_count: 120,
      notes: params.metadata,
    });
    return this.mapSubscription(sub);
  }

  async getSubscription(providerId: string): Promise<ProviderSubscription> {
    if (this.isMock) {
      const now = new Date();
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      return {
        id: providerId,
        customerId: 'cus_mock_default',
        status: 'active',
        priceId: 'price_mock_default',
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
        cancelAtPeriodEnd: false
      };
    }
    const sub = await this.client.subscriptions.fetch(providerId);
    return this.mapSubscription(sub);
  }

  async cancelSubscription(providerId: string, opts?: CancelOptions): Promise<void> {
    if (this.isMock) return;
    await this.client.subscriptions.cancel(providerId, opts?.atPeriodEnd ?? true);
  }

  async resumeSubscription(providerId: string): Promise<ProviderSubscription> {
    if (this.isMock) {
      const now = new Date();
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      return {
        id: providerId,
        customerId: 'cus_mock_default',
        status: 'active',
        priceId: 'price_mock_default',
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
        cancelAtPeriodEnd: false
      };
    }
    const sub = await this.client.subscriptions.fetch(providerId);
    return this.mapSubscription(sub);
  }

  async changePlan(providerId: string, newPriceId: string): Promise<ProviderSubscription> {
    if (this.isMock) {
      const now = new Date();
      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      return {
        id: providerId,
        customerId: 'cus_mock_default',
        status: 'active',
        priceId: newPriceId,
        currentPeriodStart: now,
        currentPeriodEnd: nextMonth,
        cancelAtPeriodEnd: false
      };
    }
    const sub = await this.client.subscriptions.update(providerId, {
      plan_id: newPriceId,
      schedule_change_at: 'now'
    });
    return this.mapSubscription(sub);
  }

  async getPaymentIntent(id: string): Promise<ProviderPaymentIntent> {
    if (this.isMock) {
      return { id, amount: 9900, currency: 'INR', status: 'succeeded' };
    }
    const payment = await this.client.payments.fetch(id);
    return {
      id: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      chargeId: payment.id
    };
  }

  async refundPayment(chargeId: string, amount?: number): Promise<ProviderRefund> {
    if (this.isMock) {
      return { id: `rfnd_mock_${Math.random().toString(36).substring(7)}`, amount: amount || 9900, status: 'processed' };
    }
    const refund = await this.client.payments.refund(chargeId, amount ? { amount: amount * 100 } : {});
    return {
      id: refund.id,
      amount: refund.amount,
      status: refund.status || 'processed'
    };
  }

  async listInvoices(customerId: string): Promise<ProviderInvoice[]> {
    if (this.isMock) {
      return [];
    }
    const invoices = await this.client.invoices.all({ customer_id: customerId });
    return invoices.items.map((inv: any) => this.mapInvoice(inv));
  }

  async getInvoice(id: string): Promise<ProviderInvoice> {
    if (this.isMock) {
      return {
        id,
        customerId: 'cus_mock_default',
        amount: 9900,
        currency: 'INR',
        status: 'paid',
        createdAt: new Date()
      };
    }
    const inv = await this.client.invoices.fetch(id);
    return this.mapInvoice(inv);
  }

  constructEvent(payload: Buffer, signature: string): ProviderEvent {
    if (this.isMock) {
      const data = JSON.parse(payload.toString());
      return {
        id: data.id || `evt_mock_${Math.random().toString(36).substring(7)}`,
        type: data.type,
        data: data.data
      };
    }

    const webhookSecret = razorpayConfig.webhookSecret;
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(payload)
      .digest('hex');

    if (expectedSignature !== signature) {
      throw new Error('Invalid Razorpay webhook signature');
    }

    const data = JSON.parse(payload.toString());
    return {
      id: data.event_id || `evt_${Math.random().toString(36).substring(7)}`,
      type: data.event,
      data: data.payload
    };
  }

  private async resolvePlanId(priceId: string): Promise<string> {
    if (priceId === 'plan_mock_monthly_id' || priceId === 'plan_mock_yearly_id') {
      const planSlug = priceId === 'plan_mock_monthly_id' ? 'pro_monthly' : 'pro_yearly';
      const isYearly = planSlug === 'pro_yearly';

      // Load correct price dynamically from DB
      const { prisma } = await import('@/config/database');
      const dbPlan = await prisma.plan.findUnique({
        where: { slug: planSlug }
      });
      const dbPrice = dbPlan ? Number(isYearly ? dbPlan.priceYearly : dbPlan.priceMonthly) : (isYearly ? 99 : 9.99);

      // Append price to planName to ensure a new plan is created on Razorpay if price changes
      const planName = planSlug === 'pro_monthly' ? `Pro Monthly Plan v${dbPrice}` : `Pro Yearly Plan v${dbPrice}`;
      const amount = Math.round(dbPrice * 100); // convert to paise

      logger.info(`Searching for existing Razorpay plan for ${planName}...`);
      const existingPlans = await this.client.plans.all({ count: 100 });
      const matchedPlan = existingPlans.items.find(
        (p: any) => p.item?.name === planName || p.item?.description === `PeopleScope ${planName}`
      );

      if (matchedPlan) {
        logger.info(`Found existing Razorpay plan: ${matchedPlan.id} for ${planName}`);
        return matchedPlan.id;
      } else {
        logger.info(`Plan ${planName} not found on Razorpay. Creating programmatically...`);
        const newPlan = await this.client.plans.create({
          period: isYearly ? 'yearly' : 'monthly',
          interval: 1,
          item: {
            name: planName,
            amount: amount,
            currency: 'INR',
            description: `PeopleScope ${planName}`
          }
        });
        logger.info(`Successfully created Razorpay plan: ${newPlan.id} for ${planName}`);
        return newPlan.id;
      }
    }
    return priceId;
  }

  private mapSubscription(sub: any): ProviderSubscription {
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

  private mapInvoice(inv: any): ProviderInvoice {
    return {
      id: inv.id,
      customerId: inv.customer_id || '',
      subscriptionId: inv.subscription_id || null,
      amount: inv.amount_paid || inv.amount || 0,
      currency: inv.currency,
      status: inv.status || 'paid',
      pdfUrl: inv.short_url,
      createdAt: inv.date ? new Date(inv.date * 1000) : new Date()
    };
  }
}
