import { PrismaClient } from '@prisma/client';
import { FavoritesController } from '../modules/favorites/favorites.controller';
import { Request, Response } from 'express';

const prisma = new PrismaClient();
const controller = new FavoritesController();

async function run() {
  console.log('--- TESTING FAVORITE DELETE ---');

  // 1. Get dev user
  const user = await prisma.user.findUnique({
    where: { email: 'dev@peoplescope.io' }
  });
  if (!user) {
    console.error('dev@peoplescope.io user not found.');
    return;
  }

  // 2. Get a test contact
  const contact = await prisma.contact.findFirst();
  if (!contact) {
    console.error('No contact found.');
    return;
  }

  // 3. Upsert a favorite
  const fav = await prisma.favorite.upsert({
    where: {
      userId_contactId: {
        userId: user.id,
        contactId: contact.id,
      }
    },
    update: {},
    create: {
      userId: user.id,
      contactId: contact.id,
      companyId: contact.companyId,
    }
  });
  console.log('Upserted fav:', fav.id);

  const countBefore = await prisma.favorite.count({
    where: { userId: user.id }
  });
  console.log(`Count before delete: ${countBefore}`);

  // 4. Simulate a DELETE request to delete the favorite
  const mockReq = {
    user: { id: user.id },
    params: { contactId: contact.id }
  } as unknown as Request;

  let responseStatus = 0;
  let responseBody: any = null;

  const mockRes = {
    status: (code: number) => {
      responseStatus = code;
      return {
        json: (body: any) => {
          responseBody = body;
        }
      };
    }
  } as unknown as Response;

  const mockNext = (err?: any) => {
    if (err) console.error('Next called with error:', err);
  };

  await controller.delete(mockReq, mockRes, mockNext);

  console.log(`Response status: ${responseStatus}`);
  console.log(`Response body:`, responseBody);

  const countAfter = await prisma.favorite.count({
    where: { userId: user.id }
  });
  console.log(`Count after delete: ${countAfter}`);

  if (countAfter !== countBefore - 1) {
    throw new Error('Count did not decrease after deleting favorite!');
  }

  console.log('✓ DELETE FAVORITE TEST PASSED SUCCESSFULLY');
}

run()
  .catch(err => console.error(err))
  .finally(() => prisma.$disconnect());
