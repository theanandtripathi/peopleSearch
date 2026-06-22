import { prisma } from '@/config/database';
import { WebhookEvent, WebhookStatus } from '@prisma/client';

export class WebhookRepository {
  async findByEventId(id: string): Promise<WebhookEvent | null> {
    return prisma.webhookEvent.findUnique({
      where: { id }
    });
  }

  async create(id: string, provider = 'STRIPE'): Promise<WebhookEvent> {
    return prisma.webhookEvent.create({
      data: {
        id,
        provider,
        status: 'PENDING'
      }
    });
  }

  async updateStatus(id: string, status: WebhookStatus, errorMessage?: string): Promise<WebhookEvent> {
    return prisma.webhookEvent.update({
      where: { id },
      data: {
        status,
        errorMessage,
        processedAt: new Date()
      }
    });
  }
}
