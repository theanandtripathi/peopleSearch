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
} from '../types/provider.types';

export interface IPaymentProvider {
  // Customer management
  createCustomer(params: CreateCustomerParams): Promise<ProviderCustomer>;
  getCustomer(providerId: string): Promise<ProviderCustomer>;
  updateCustomer(providerId: string, params: Partial<CreateCustomerParams>): Promise<void>;

  // Checkout
  createCheckoutSession(params: CreateCheckoutParams): Promise<CheckoutSession>;
  createPortalSession(params: CreatePortalParams): Promise<PortalSession>;

  // Subscriptions
  createSubscription(params: CreateSubscriptionParams): Promise<ProviderSubscription>;
  getSubscription(providerId: string): Promise<ProviderSubscription>;
  cancelSubscription(providerId: string, opts?: CancelOptions): Promise<void>;
  resumeSubscription(providerId: string): Promise<ProviderSubscription>;
  changePlan(providerId: string, newPriceId: string): Promise<ProviderSubscription>;

  // Payments
  getPaymentIntent(id: string): Promise<ProviderPaymentIntent>;
  refundPayment(chargeId: string, amount?: number): Promise<ProviderRefund>;

  // Invoices
  listInvoices(customerId: string): Promise<ProviderInvoice[]>;
  getInvoice(id: string): Promise<ProviderInvoice>;

  // Webhooks
  constructEvent(payload: Buffer, signature: string): ProviderEvent;
}
