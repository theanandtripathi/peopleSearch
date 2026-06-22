import { Request, Response, NextFunction } from 'express';
import { prisma } from '@/config/database';
import { ApiResponse } from '@/common/response/api-response';
import { NotFoundError } from '@/common/errors/app.error';
import '@/middleware/auth.middleware';

export class FavoritesController {
  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;

      const favorites = await prisma.favorite.findMany({
        where: {
          userId,
          contact: { deletedAt: null },
          company: { deletedAt: null },
        },
        include: {
          contact: true,
          company: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      res.status(200).json(ApiResponse.success(favorites));
    } catch (error) {
      next(error);
    }
  };

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const { contactId } = req.body;

      // Find the contact first to extract its companyId
      const contact = await prisma.contact.findFirst({
        where: { id: contactId, deletedAt: null },
      });

      if (!contact) {
        throw new NotFoundError('Contact');
      }

      // Check if already favorited
      const existingFavorite = await prisma.favorite.findUnique({
        where: {
          userId_contactId: {
            userId,
            contactId,
          },
        },
      });

      // If it is a new favorite, enforce a max limit of 10
      if (!existingFavorite) {
        const count = await prisma.favorite.count({
          where: { userId },
        });

        if (count >= 10) {
          res.status(400).json(
            ApiResponse.error(
              'LIMIT_EXCEEDED',
              'You can only have up to 10 favorites. Please remove one first.'
            )
          );
          return;
        }
      }

      // Upsert the favorite
      const favorite = await prisma.favorite.upsert({
        where: {
          userId_contactId: {
            userId,
            contactId,
          },
        },
        create: {
          userId,
          contactId,
          companyId: contact.companyId,
          notes: req.body.notes || null,
          tags: req.body.tags || [],
        },
        update: {
          notes: req.body.notes || null,
          tags: req.body.tags || [],
        },
        include: {
          contact: true,
          company: true,
        },
      });

      res.status(201).json(ApiResponse.success(favorite));
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const { contactId } = req.params;

      await prisma.favorite.delete({
        where: {
          userId_contactId: {
            userId,
            contactId,
          },
        },
      });

      res.status(200).json(ApiResponse.success({ message: 'Favorite removed' }));
    } catch (error) {
      // Prisma P2025 error code means record does not exist
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        return next(new NotFoundError('Favorite'));
      }
      next(error);
    }
  };
}
