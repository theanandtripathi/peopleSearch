import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  console.log('--- INSPECTING CONTACT FIELDS IN DB ---');
  const contacts = await prisma.contact.findMany({
    take: 10,
  });
  console.log(`Found ${contacts.length} contacts.`);
  for (const c of contacts) {
    console.log(`\nContact: ${c.fullName} (${c.title})`);
    console.log(`- Emails: Primary=${c.emailPrimary}, Work=${c.emailWork}, Personal=${c.emailPersonal}`);
    console.log(`- Phones: Primary=${c.phonePrimary}, Direct=${c.phoneDirect}, Mobile=${c.phoneMobile}`);
    console.log(`- Experience: Total Exp=${c.totalYearsExp}, Tenure=${c.yearsAtCompany}`);
    console.log(`- Notable Past Companies: ${JSON.stringify(c.notablePastCompanies)}`);
    console.log(`- Skills: ${JSON.stringify(c.skills)}`);
    console.log(`- Socials: GitHub=${c.githubUsername}, Twitter=${c.twitterHandle}`);
  }
}

run()
  .catch(err => console.error(err))
  .finally(() => prisma.$disconnect());
