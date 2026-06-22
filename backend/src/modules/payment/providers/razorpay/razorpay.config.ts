import { env } from '@/config/env';

export const razorpayConfig = {
  keyId: env.RAZORPAY_KEY_ID || '',
  keySecret: env.RAZORPAY_KEY_SECRET || '',
  webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
  // Mapping local database plan slug to Razorpay Plan ID
  priceMap: {
    free: 'free_plan_placeholder',
    pro_monthly: process.env.RAZORPAY_PLAN_PRO_MONTHLY || 'plan_mock_monthly_id',
    pro_yearly: process.env.RAZORPAY_PLAN_PRO_YEARLY || 'plan_mock_yearly_id',
  } as Record<string, string>,
};
