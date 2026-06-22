import Razorpay from 'razorpay';

const rzp = new Razorpay({
  key_id: 'rzp_test_T3RymB9VFsWoPU',
  key_secret: 'Mz6yIiZ1iGqhQnyMORA06QbQ',
});

async function run() {
  try {
    console.log('Creating plan...');
    const plan = await rzp.plans.create({
      period: 'monthly',
      interval: 1,
      item: {
        name: 'Pro Monthly Plan',
        amount: 999, // INR 9.99 (999 paise)
        currency: 'INR',
        description: 'PeopleScope Pro Monthly Subscription',
      },
    });
    console.log('Plan created successfully:', plan);
  } catch (err: any) {
    console.error('Error occurred in Razorpay API:', err);
  }
}

run();
