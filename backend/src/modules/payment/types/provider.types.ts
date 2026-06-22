export interface CreateCustomerParams {
  email: string;
  name: string;
  metadata?: Record<string, string>;
}

export interface ProviderCustomer {
  id: string; // Provider Customer ID (e.g. Stripe Customer ID)
  email: string;
  name?: string | null;
}

export interface CreateCheckoutParams {
  customerId: string;
  priceId: string; // Provider Price ID
  successUrl: string;
  cancelUrl: string;
  couponCode?: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSession {
  id: string;
  url: string;
  // Razorpay-specific properties
  orderId?: string;
  subscriptionId?: string;
  keyId?: string;
  amount?: number;
  currency?: string;
}

export interface CreatePortalParams {
  customerId: string;
  returnUrl: string;
}

export interface PortalSession {
  id: string;
  url: string;
}

export interface CreateSubscriptionParams {
  customerId: string;
  priceId: string;
  trialDays?: number;
  couponCode?: string;
  metadata?: Record<string, string>;
}

export interface ProviderSubscription {
  id: string;
  customerId: string;
  status: string; // active, trialing, past_due, canceled, etc.
  priceId: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt?: Date | null;
  trialStart?: Date | null;
  trialEnd?: Date | null;
}

export interface CancelOptions {
  atPeriodEnd?: boolean;
}

export interface ProviderPaymentIntent {
  id: string;
  amount: number;
  currency: string;
  status: string; // succeeded, processing, requires_payment_method, etc.
  chargeId?: string | null;
}

export interface ProviderRefund {
  id: string;
  amount: number;
  status: string;
}

export interface ProviderInvoice {
  id: string;
  customerId: string;
  subscriptionId?: string | null;
  amount: number;
  currency: string;
  status: string; // paid, unpaid, open, void
  pdfUrl?: string | null;
  createdAt: Date;
}

export interface ProviderEvent {
  id: string;
  type: string; // e.g. checkout.session.completed
  data: any;
}
