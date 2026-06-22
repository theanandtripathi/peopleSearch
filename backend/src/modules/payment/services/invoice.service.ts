import { InvoiceRepository } from '../repositories/invoice.repository';
import { RazorpayProvider } from '../providers/razorpay/razorpay.provider';
import { prisma } from '@/config/database';
import { InvoiceStatus } from '@prisma/client';

const provider = new RazorpayProvider();

export class InvoiceService {
  private invoiceRepo = new InvoiceRepository();

  async getInvoices(userId: string) {
    return this.invoiceRepo.findByUserId(userId);
  }

  async syncInvoices(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.stripeCustomerId) return [];

    const providerInvoices = await provider.listInvoices(user.stripeCustomerId);

    const synced = [];
    for (const inv of providerInvoices) {
      let status: InvoiceStatus = InvoiceStatus.OPEN;
      const upperStatus = inv.status.toUpperCase();
      if (upperStatus === 'PAID') status = InvoiceStatus.PAID;
      else if (upperStatus === 'UNPAID') status = InvoiceStatus.UNPAID;
      else if (upperStatus === 'VOID') status = InvoiceStatus.VOID;

      const record = await this.invoiceRepo.upsert({
        userId,
        subscriptionId: null,
        providerInvoiceId: inv.id,
        amount: inv.amount / 100,
        currency: inv.currency,
        status: status,
        pdfUrl: inv.pdfUrl
      });
      synced.push(record);
    }

    return synced;
  }
}
