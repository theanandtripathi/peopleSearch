import { prisma } from '@/config/database';
import { Invoice, InvoiceStatus } from '@prisma/client';

export class InvoiceRepository {
  async findByUserId(userId: string): Promise<Invoice[]> {
    return prisma.invoice.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findByProviderInvoiceId(providerInvoiceId: string): Promise<Invoice | null> {
    return prisma.invoice.findUnique({
      where: { providerInvoiceId }
    });
  }

  async upsert(data: {
    userId: string;
    subscriptionId?: string | null;
    providerInvoiceId: string;
    amount: number;
    currency: string;
    status: InvoiceStatus;
    pdfUrl?: string | null;
  }): Promise<Invoice> {
    return prisma.invoice.upsert({
      where: { providerInvoiceId: data.providerInvoiceId },
      update: {
        status: data.status,
        pdfUrl: data.pdfUrl,
        amount: data.amount as unknown as never
      },
      create: {
        userId: data.userId,
        subscriptionId: data.subscriptionId,
        providerInvoiceId: data.providerInvoiceId,
        amount: data.amount as unknown as never,
        currency: data.currency,
        status: data.status,
        pdfUrl: data.pdfUrl
      }
    });
  }
}
