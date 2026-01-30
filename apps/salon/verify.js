require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.salon.findMany().then(s => {
  console.log(`\n📊 Клиник: ${s.length}`);
  s.forEach(c => console.log(`  ✅ ${c.name}`));
  return p.user.findMany({ where: { role: 'EMPLOYEE' } });
}).then(d => {
  console.log(`\n👨‍⚕️ Врачей: ${d.length}`);
  d.forEach(doc => console.log(`  ✅ ${doc.name}`));
  return p.service.findMany();
}).then(s => {
  console.log(`\n💉 Услуг: ${s.length}`);
  s.forEach(srv => console.log(`  ✅ ${srv.name} - ${srv.price}₽`));
  p.$disconnect();
});
