import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const contact = await prisma.contact.findFirst({
    where: {
      fullName: {
        contains: 'Alex Pall'
      }
    }
  });

  console.log('--- ALEX PALL DATA ---');
  console.log(JSON.stringify(contact, null, 2));
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
