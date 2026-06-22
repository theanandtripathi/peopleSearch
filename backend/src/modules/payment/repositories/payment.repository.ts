import { prisma } from '@/config/database';
import { Payment, PaymentStatus, PaymentType } from '@prisma/client';

export class PaymentRepository {
  async findByUserId(userId: string, skip = 0, take = 50): Promise<Payment[]> {
    return prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip,
      take
    });
  }

  async countByUserId(userId: string): Promise<number> {
    return prisma.payment.count({
      where: { userId }
    });
  }

  async findByPaymentIntentId(providerPaymentIntentId: string): Promise<Payment | null> {
    return prisma.payment.findUnique({
      where: { providerPaymentIntentId }
    });
  }

  async create(data: {
    userId: string;
    amount: number;
    currency: string;
    status: PaymentStatus;
    type: PaymentType;
    providerPaymentIntentId: string;
    providerChargeId?: string;
    invoiceUrl?: string;
    paidAt?: Date;
  }): Promise<Payment> {
    return prisma.payment.create({
      data: {
        userId: data.userId,
        amount: data.amount as unknown as never,
        currency: data.currency,
        status: data.status,
        type: data.type,
        providerPaymentIntentId: data.providerPaymentIntentId,
        providerChargeId: data.providerChargeId,
        invoiceUrl: data.invoiceUrl,
        paidAt: data.paidAt
      }
    });
  }

  async updateStatus(
    providerPaymentIntentId: string,
    status: PaymentStatus,
    chargeId?: string,
    paidAt?: Date
  ): Promise<Payment> {
    return prisma.payment.update({
      where: { providerPaymentIntentId },
      data: {
        status,
        providerChargeId: chargeId,
        paidAt
      }
    });
  }

  async refund(chargeId: string, refundedAmount: number): Promise<Payment | null> {
    const payment = await prisma.payment.findFirst({
      where: { providerChargeId: chargeId }
    });
    if (!payment) return null;
    return prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: 'REFUNDED',
        refundedAmount: refundedAmount as unknown as never
      }
    });
  }
}
