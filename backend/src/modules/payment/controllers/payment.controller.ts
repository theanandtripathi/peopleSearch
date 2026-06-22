import { Request, Response, NextFunction } from 'express';
import { PaymentService } from '../services/payment.service';
import { ApiResponse } from '@/common/response/api-response';

export class PaymentController {
  private paymentService = new PaymentService();

  createCheckout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const { planId, billingInterval, couponCode, successUrl, cancelUrl } = req.body;
      const result = await this.paymentService.createCheckoutSession({
        userId,
        planId,
        billingInterval,
        successUrl,
        cancelUrl,
        couponCode
      });

      const token = req.headers.authorization?.split(' ')[1];
      if (token && result.checkoutUrl) {
        result.checkoutUrl = `${result.checkoutUrl}&token=${token}`;
      }

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  verifyPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id || req.body?.userId;
      if (!userId) throw new Error('Unauthenticated');

      const { razorpay_order_id, razorpay_payment_id, razorpay_signature, razorpay_subscription_id } = req.body;
      const result = await this.paymentService.verifyPayment({
        userId,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        razorpaySubscriptionId: razorpay_subscription_id
      });

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  serveCheckoutPage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { orderId, subscriptionId, keyId, amount, currency, userId, token } = req.query;

      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Complete your PeopleScope Subscription</title>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #0B0F19;
      --card-bg: rgba(17, 24, 39, 0.7);
      --border: rgba(255, 255, 255, 0.08);
      --accent: #6C63FF;
      --accent-hover: #5b52e0;
      --text: #F3F4F6;
      --text-muted: #9CA3AF;
      --success: #10B981;
    }
    body {
      margin: 0;
      padding: 0;
      background-color: var(--bg);
      color: var(--text);
      font-family: 'Outfit', sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background-image: 
        radial-gradient(at 0% 0%, rgba(108, 99, 255, 0.15) 0px, transparent 50%),
        radial-gradient(at 100% 100%, rgba(16, 185, 129, 0.08) 0px, transparent 50%);
    }
    .checkout-container {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 40px;
      width: 100%;
      max-width: 450px;
      box-shadow: 0 20px 40px rgba(0,0,0,0.4);
      backdrop-filter: blur(16px);
      text-align: center;
      box-sizing: border-box;
    }
    .logo-badge {
      width: 60px;
      height: 60px;
      background: var(--accent);
      border-radius: 16px;
      margin: 0 auto 20px;
      display: flex;
      justify-content: center;
      align-items: center;
      font-size: 2rem;
      font-weight: 700;
      box-shadow: 0 8px 24px rgba(108, 99, 255, 0.3);
    }
    h2 {
      margin: 0 0 10px;
      font-size: 1.8rem;
      font-weight: 600;
    }
    p {
      color: var(--text-muted);
      margin: 0 0 30px;
      font-size: 0.95rem;
      line-height: 1.5;
    }
    .pay-btn {
      background: var(--accent);
      color: white;
      border: none;
      border-radius: 12px;
      padding: 16px 32px;
      font-size: 1.1rem;
      font-weight: 600;
      cursor: pointer;
      width: 100%;
      box-shadow: 0 4px 14px rgba(108, 99, 255, 0.4);
      transition: all 0.2s ease;
    }
    .pay-btn:hover {
      background: var(--accent-hover);
      transform: translateY(-2px);
    }
    .status-container {
      display: none;
    }
    .success-icon {
      width: 60px;
      height: 60px;
      background: var(--success);
      border-radius: 50%;
      margin: 0 auto 20px;
      display: flex;
      justify-content: center;
      align-items: center;
      color: white;
      font-size: 2rem;
      box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);
    }
    .success-title {
      color: var(--success);
    }
    .footer-note {
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-top: 24px;
    }
  </style>
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body>
  <div class="checkout-container" id="checkout-box">
    <div id="init-view">
      <div class="logo-badge">P</div>
      <h2>Complete Checkout</h2>
      <p>Click below to open the secure Razorpay payment gateway and upgrade to PeopleScope Pro.</p>
      <button class="pay-btn" id="open-pay-btn">Pay Now</button>
      <div class="footer-note">🔒 Secured by Razorpay. Encrypted transactions.</div>
    </div>

    <div id="status-view" class="status-container">
      <div class="success-icon" id="status-icon">✓</div>
      <h2 class="success-title" id="status-title">Payment Successful!</h2>
      <p id="status-text">Your subscription is active. You can now close this window and refresh the PeopleScope sidebar.</p>
    </div>
  </div>

  <script>
    const keyId = "${keyId || ''}";
    const subscriptionId = "${subscriptionId || ''}";
    const orderId = "${orderId || ''}";
    const amount = "${amount || ''}";
    const currency = "${currency || 'INR'}";
    const userId = "${userId || ''}";
    const token = "${token || ''}";

    document.getElementById('open-pay-btn').addEventListener('click', () => {
      const options = {
        key: keyId || 'rzp_test_mock_key',
        name: 'PeopleScope',
        description: 'Pro Subscription',
        theme: { color: '#6C63FF' },
        handler: async function (response) {
          document.getElementById('init-view').style.display = 'none';
          const statusView = document.getElementById('status-view');
          statusView.style.display = 'block';
          
          const iconEl = document.getElementById('status-icon');
          const titleEl = document.getElementById('status-title');
          const textEl = document.getElementById('status-text');

          textEl.textContent = 'Processing payment confirmation...';

          try {
            const headers = { 'Content-Type': 'application/json' };
            if (token) {
              headers['Authorization'] = 'Bearer ' + token;
            }
            const res = await fetch('/api/v1/payments/verify', {
              method: 'POST',
              headers: headers,
              body: JSON.stringify({
                userId: userId,
                razorpay_order_id: response.razorpay_order_id || orderId,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                razorpay_subscription_id: response.razorpay_subscription_id || subscriptionId
              })
            });
            const payload = await res.json();
            if (payload.success) {
              iconEl.textContent = '✓';
              iconEl.style.backgroundColor = 'var(--success)';
              titleEl.textContent = 'Payment Successful!';
              titleEl.style.color = 'var(--success)';
              textEl.textContent = 'Your account has been upgraded to Pro successfully. You can close this window now.';
            } else {
              iconEl.textContent = '✗';
              iconEl.style.backgroundColor = '#EF4444';
              titleEl.textContent = 'Verification Failed';
              titleEl.style.color = '#EF4444';
              textEl.textContent = payload.error?.message || 'Verification failed. Please contact support.';
            }
          } catch (err) {
            iconEl.textContent = '✗';
            iconEl.style.backgroundColor = '#EF4444';
            titleEl.textContent = 'Error';
            titleEl.style.color = '#EF4444';
            textEl.textContent = 'Failed to connect to backend server.';
          }
        },
        modal: {
          ondismiss: function() {
            console.log('Checkout modal closed.');
          }
        }
      };

      if (subscriptionId) {
        options.subscription_id = subscriptionId;
      } else if (orderId) {
        options.order_id = orderId;
        options.amount = amount;
        options.currency = currency;
      }

      const rzp = new Razorpay(options);
      rzp.open();
    });

    // Auto open modal on load
    window.addEventListener('load', () => {
      setTimeout(() => {
        document.getElementById('open-pay-btn').click();
      }, 500);
    });
  </script>
</body>
</html>
      `;

      res.setHeader('Content-Type', 'text/html');
      res.status(200).send(html);
    } catch (err) {
      next(err);
    }
  };

  createPortal = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const { returnUrl } = req.body;
      const result = await this.paymentService.createPortalSession(userId, returnUrl || 'http://localhost:4000');

      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  getHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user?.id;
      if (!userId) throw new Error('Unauthenticated');

      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 50;

      const result = await this.paymentService.getPaymentHistory(userId, page, limit);

      res.status(200).json(
        ApiResponse.paginated(
          result.payments,
          result.total,
          page,
          limit
        )
      );
    } catch (error) {
      next(error);
    }
  };
}
