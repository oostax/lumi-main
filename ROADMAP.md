# Lumi SaaS - Roadmap 2025-2026

## Фаза 1: MVP & Launch (Янв-Март 2025)

### Admin Panel Foundation
- [x] Базовая структура админки (Next.js, Prisma, NextAuth)
- [x] Управление компаниями (CRUD)
- [x] Система деплоя на Supabase + Vercel
- [ ] Кастомная админка для первого заказчика
- [ ] Email отправка (приветственные письма)
- [ ] Базовый dashboard

### Salon App Foundation
- [x] Базовая структура (Next.js, многотенантность)
- [x] Prisma схема (салоны, сотрудники, клиенты, записи)
- [ ] Полный функционал бронирования
- [ ] Кабинет администратора салона
- [ ] Мобильно-friendly UI

### Infrastructure
- [ ] GitHub репозиторий настроен
- [ ] Vercel деплой админки (prod)
- [ ] Vercel деплой первого салона (demo)
- [ ] Supabase проекты/БД для admin + первого тенанта
- [ ] Branch protection + CI/CD
- [ ] GitHub Actions для тестов (опционально)

### Документация
- [ ] README проекта
- [ ] SETUP инструкция
- [ ] API документация
- [ ] Database schema доки

---

## Фаза 2: Feature Complete (Март-Май 2025)

### Admin Panel Expansion
- [ ] Управление подписками (планы)
- [ ] Статистика и аналитика
- [ ] Интеграция с платежами (Stripe/YooKassa)
- [ ] Email & SMS уведомления
- [ ] Управление SSL сертификатами
- [ ] Мониторинг и логи деплоев

### Salon App Features
- [ ] Расписание и доступность мастеров
- [ ] SMS/Email напоминания о записях
- [ ] История клиентов и их предпочтения
- [ ] Финансовый отчет
- [ ] Экспорт данных (Excel)
- [ ] Поддержка нескольких филиалов

### Tenant Management
- [ ] Динамическое создание тенантов
- [ ] Изоляция данных (security audit)
- [ ] Backup & restore функции
- [ ] Миграция данных между тенантами
- [ ] Rate limiting & DDoS protection

### Customer Support
- [ ] Help центр / FAQ
- [ ] Support ticket система
- [ ] Live chat (опционально)
- [ ] Video tutorials

---

## Фаза 3: Scale & Optimize (Май-Август 2025)

### Performance
- [ ] CDN для статических файлов
- [ ] Database query optimization
- [ ] Caching стратегия (Redis)
- [ ] Image optimization
- [ ] Lighthouse score > 90

### Security
- [ ] Penetration testing
- [ ] GDPR compliance
- [ ] Two-factor authentication
- [ ] API rate limiting
- [ ] Encryption at rest

### Integrations
- [ ] Google Calendar sync
- [ ] Telegram notifications
- [ ] WhatsApp интеграция
- [ ] CRM интеграция
- [ ] Accounting software (1C, etc)

### Mobile
- [ ] React Native app (iOS + Android)
- [ ] Offline mode
- [ ] Push notifications

---

## Фаза 4: Market Ready (Август-Октябрь 2025)

### Marketing
- [ ] Landing page
- [ ] Demo video
- [ ] Case studies с первыми клиентами
- [ ] SEO оптимизация
- [ ] Social media presence

### Customer Onboarding
- [ ] Automated onboarding flow
- [ ] Training videos
- [ ] Data import из других систем
- [ ] Personalized setup wizard
- [ ] Dedicated account manager для enterprise

### Monetization
- [ ] Payment processing (Stripe)
- [ ] Invoice & billing
- [ ] Subscription management
- [ ] Usage analytics & upsell
- [ ] Referral program

### Legal & Compliance
- [ ] Terms of Service
- [ ] Privacy Policy
- [ ] Data processing agreements
- [ ] SLA документы
- [ ] Financial audit

---

## Фаза 5: Enterprise Ready (Октябрь 2025+)

### Enterprise Features
- [ ] White-label solution
- [ ] Custom branding per tenant
- [ ] Advanced permissions & roles
- [ ] Audit logs
- [ ] API for partners
- [ ] Custom webhooks

### Advanced Analytics
- [ ] Business intelligence dashboard
- [ ] Predictive analytics
- [ ] Customer segmentation
- [ ] Revenue forecasting
- [ ] KPI tracking

### Global Expansion
- [ ] Multi-language support (RU, EN, etc)
- [ ] Multi-currency
- [ ] Local payment methods per region
- [ ] GDPR compliance (EU)
- [ ] Data residency options

### Operations
- [ ] Managed infrastructure (Kubernetes)
- [ ] Auto-scaling
- [ ] Multi-region deployment
- [ ] Disaster recovery
- [ ] 24/7 support team

---

## Current Tech Stack

```
Frontend:
- Next.js 15 + React 19
- TypeScript
- Tailwind CSS + shadcn/ui
- Zustand (state)
- React Query (data fetching)

Backend:
- Next.js API routes
- Node.js
- Prisma ORM

Database:
- PostgreSQL (Supabase)
- Redis (optional, for caching)

Deployment:
- Vercel (frontend + API)
- GitHub (version control)
- GitHub Actions (CI/CD optional)

External Services:
- Supabase (PostgreSQL + Management API)
- Vercel (hosting)
- SMTP (email)
- Telegram Bot API (notifications)
```

---

## Success Metrics

### Q1 2025 (MVP)
- ✅ MVP deployed and live
- ✅ 1-2 paying customers
- ✅ Uptime > 99%
- ✅ Page load < 2s

### Q2 2025 (Growth)
- 5-10 paying customers
- Monthly recurring revenue (MRR) > $5k
- Net promoter score (NPS) > 50
- Customer satisfaction > 4.5/5

### Q3 2025 (Scale)
- 20+ paying customers
- MRR > $20k
- Churn rate < 5%
- Mobile app launched

### Q4 2025+ (Enterprise)
- 50+ customers
- MRR > $50k
- Enterprise customers
- International expansion

---

## Risk Management

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Market doesn't want SaaS | Critical | Early customer validation |
| Data breach | Critical | Security audit, insurance |
| Customer churn | High | Better support, features |
| Tech debt | High | Refactoring sprints |
| Key person leaves | High | Documentation, knowledge sharing |
| Competitors enter | Medium | Fast iteration, unique features |

---

## Team & Resources

### Required (MVP)
- 1 Full-stack developer (you)
- 1 DevOps engineer (or outsource)
- 1 Marketer (part-time)

### Scaling (Q2-Q3)
- +1 Full-stack developer
- +1 UI/UX designer
- +1 Customer success manager

### Enterprise (Q4+)
- +2 More developers
- +1 QA engineer
- +1 Product manager
- +1 Sales person

---

## Financial Projections (Conservative)

```
Q1 2025: MVP Launch
- Development cost: $0 (bootstrapped)
- Infrastructure: $200/mo
- Revenue: $0

Q2 2025: First Customers
- Customers: 5-10
- Price: $500-1000/mo per salon
- MRR: $3k-8k
- Costs: $1.5k (infra + tools)
- Profit: Break-even to +$2k

Q3 2025: Growth
- Customers: 20+
- MRR: $15k-25k
- Costs: $3k (infra + 1 part-time hire)
- Profit: +$12k-22k

Q4 2025+: Scale
- Customers: 50+
- MRR: $40k-60k
- Costs: $8k (full team)
- Profit: +$32k-52k
```

---

## Next Immediate Actions

1. **Week 1:** GitHub + Vercel setup (THIS WEEK)
2. **Week 2-3:** First customer deployment + feedback
3. **Week 4:** Refine based on feedback, add 1-2 critical features
4. **Month 2:** Launch 3-5 more customers, iterate
5. **Month 3:** Evaluate market fit, decide on funding/continuation

---

## Decision Gates

- **After MVP:** Do customers actually use it and pay? → Continue or pivot
- **After 5 customers:** Is churn low? Support is good? → Scale to 20+
- **After Q2:** Can we get enterprise customers? → Decide on enterprise features
- **After Q3:** Should we raise funding? → Go all-in or stay bootstrapped?
