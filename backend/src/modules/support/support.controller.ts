import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/database';
import { ApiResponse } from '@/common/response/api-response';

export class SupportController {
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const userEmail = req.user!.email;
      const { subject, message, email } = req.body;

      const finalEmail = email || userEmail;

      const supportQuery = await prisma.supportQuery.create({
        data: {
          userId,
          email: finalEmail,
          subject,
          message,
        },
      });

      res.status(201).json(ApiResponse.success(supportQuery));
    } catch (error) {
      next(error);
    }
  };
}
