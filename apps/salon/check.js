require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.salon.findMany().then(s => {
  console.log(`\n📊 Клиник в БД: ${s.length}`);
  s.forEach(c => console.log(`  ✅ ${c.name}`));
  prisma.$disconnect();
});
