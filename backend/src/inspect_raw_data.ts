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

  if (!contact || !contact.rawProviderData) {
    console.log('No contact or raw data found.');
    return;
  }

  const raw = contact.rawProviderData as any;
  console.log('--- TOP LEVEL KEYS ---');
  console.log(Object.keys(raw));

  console.log('\n--- EDUCATION ---');
  console.log(raw.education_history);

  console.log('\n--- ORGANIZATION ---');
  if (raw.organization) {
    console.log(Object.keys(raw.organization));
    console.log('Industry:', raw.organization.industry);
    console.log('Tech Stack:', raw.organization.technology_names);
  }
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
