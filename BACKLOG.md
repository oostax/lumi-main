# 📋 Lumi SaaS - Backlog

Active tasks, bugs, and improvements for the Lumi SaaS platform.

**Last Updated:** 2026-01-28

---

## 🚧 In Progress

### Phase 4: Payment Integration (Week 3)
- [ ] Create @lumi/payment-sdk package
- [ ] ЮKassa integration (payment, webhooks, refunds)
- [ ] Tinkoff Acquiring integration
- [ ] CloudPayments integration
- [ ] Payment flow in booking process

---

## 🔴 High Priority

### Multi-Tenant Implementation
- [ ] Implement tenant resolution middleware (subdomain, custom domain)
- [ ] Create shared DB with RLS policies in Supabase
- [ ] Implement schema-per-tenant provisioning
- [ ] Build dedicated DB provisioning via Supabase API
- [ ] Automated tenant creation workflow (<2 min target)
- [ ] Tenant migration system (zero-downtime)

### Payment Integration (Critical for Launch)
- [ ] Create @lumi/payment-sdk package
- [ ] Integrate ЮKassa (ЮMoney)
  - [ ] Payment creation API
  - [ ] Webhook handling
  - [ ] Refund processing
  - [ ] Subscription billing
- [ ] Integrate Tinkoff Acquiring
  - [ ] Payment API
  - [ ] Webhook handling
- [ ] Integrate CloudPayments
  - [ ] Recurrent payments for subscriptions
- [ ] Add payment flow to booking process
- [ ] Payment history & receipts

### Security & Compliance
- [ ] Implement 2FA (TOTP-based)
- [ ] GDPR compliance tools
  - [ ] Data export functionality
  - [ ] Right to be forgotten (data deletion)
  - [ ] Consent management
- [ ] 152-ФЗ compliance (Russian data protection)
- [ ] Audit logging system (all user actions)
- [ ] Enhanced rate limiting (per user, per IP, per tenant)

---

## 🟡 Medium Priority

### White Label Basic
- [ ] Theme customization system
  - [ ] Logo upload & management
  - [ ] Color picker (primary, secondary, accent)
  - [ ] Font selection (Google Fonts integration)
- [ ] Branding UI in admin panel
- [ ] Custom domain configuration
- [ ] CSS variable override system
- [ ] Theme preview mode
- [ ] Tenant theme persistence in database

### Telegram Enhancement
- [ ] Create @lumi/telegram-sdk package
- [ ] Enhanced bot commands
  - [ ] /start - Welcome & onboarding
  - [ ] /book - Quick booking
  - [ ] /my - My appointments
  - [ ] /cancel - Cancel appointment
- [ ] Rich notifications with inline keyboards
- [ ] Mini App improvements
  - [ ] Better auth flow
  - [ ] Mobile-optimized components
  - [ ] Telegram theme integration

### UX/UI Improvements
- [ ] Add Framer Motion animations
  - [ ] Page transitions
  - [ ] Micro-interactions
  - [ ] Loading states
- [ ] Skeleton loaders for all async content
- [ ] Improved error states with recovery actions
- [ ] Mobile responsiveness audit
- [ ] Accessibility improvements (WCAG 2.1 AA)
- [ ] Performance optimization
  - [ ] Image optimization (next/image)
  - [ ] Lazy loading for heavy components
  - [ ] Code splitting optimization

### Employee Portal
- [ ] Enhanced schedule management
- [ ] Real-time availability updates
- [ ] Mobile-friendly schedule view
- [ ] Push notifications for new bookings
- [ ] Tips & commission tracking
- [ ] Performance dashboard

### Customer Features
- [ ] Loyalty program basics
- [ ] Referral system
- [ ] Customer reviews & ratings
- [ ] Favorite employees
- [ ] Appointment reminders (SMS/Email/Telegram)
- [ ] Booking history with notes

---

## 🟢 Low Priority / Future

### Advanced Features
- [ ] Drag-and-drop calendar view (FullCalendar or similar)
- [ ] Inventory management system
- [ ] Advanced analytics & BI dashboard
- [ ] A/B testing framework for marketing
- [ ] Multi-language support (i18n)
- [ ] Mobile apps (React Native)

### Integrations
- [ ] YClients CRM integration
- [ ] SMS providers (Twilio, SMS.ru)
- [ ] Email providers (SendGrid, Mailgun)
- [ ] Accounting software (1C, МойСклад)
- [ ] Social media auto-posting

### White Label Advanced
- [ ] Visual page builder (GrapeJS or Builder.io)
- [ ] Custom component library
- [ ] Template marketplace
- [ ] Advanced theming (multiple themes per tenant)

---

## 🐛 Known Issues

### Critical
None currently

### High Priority
- [ ] **API Response Inconsistency:** Some routes return different formats (being fixed in Phase 2)
- [ ] **Type Definitions:** Duplicated types across apps (moving to @lumi/shared-types)

### Medium Priority
- [ ] **Mobile Calendar:** Calendar view not fully responsive on small screens
- [ ] **Loading States:** Some pages missing loading indicators
- [ ] **Error Handling:** Generic error messages, need more specific feedback

### Low Priority
- [ ] **Date Formatting:** Inconsistent date formats across UI
- [ ] **Validation Messages:** Some validation errors not user-friendly
- [ ] **Console Warnings:** React strict mode warnings in development

---

## ✅ Recently Completed

### Week 2 (Jan 28, 2026) - Session 2
- [x] Demo/Prod system architecture design
- [x] Updated Company schema with DeploymentStage, HostingType enums
- [x] Added demo-specific fields (demoExpiresAt, demoCreatedAt)
- [x] Added VPS configuration fields (vpsIpAddress, vpsProvider, etc)
- [x] Created demo provisioning service
  - [x] createDemo() - instant demo creation
  - [x] provisionDemo() - DB setup, seeding
  - [x] expireOldDemos() - auto-expiration (7 days)
  - [x] getDemoStats() - analytics
- [x] Created VPS deployment service
  - [x] deployToVPS() - full VPS setup via SSH
  - [x] createPostgresDB() - dedicated DB per company
  - [x] setupApplication() - clone, build, deploy
  - [x] configureNginx() - reverse proxy setup
  - [x] PM2 process management
- [x] Created demo→prod migration service
  - [x] migrateDemoToProd() - full migration pipeline
  - [x] exportDemoData() - pg_dump or Prisma export
  - [x] importDataToProd() - data import via SSH
  - [x] backupDemoData() - automatic backups
- [x] Created demo management APIs
  - [x] POST /api/demo/create
  - [x] POST /api/demo/migrate-to-prod
  - [x] GET /api/demo/stats

### Week 2 (Jan 28, 2026) - Session 1
- [x] Documentation cleanup (22 → 3 MD files)
- [x] Installed @lumi/* packages in both apps
- [x] Updated TypeScript configs with path mappings
- [x] Migrated API error handling to unified format
- [x] Added requestId tracking to all responses
- [x] Implemented tenant resolution middleware (subdomain/domain/header)
- [x] Created tenant utilities (getTenantSlug, requireTenantSlug)
- [x] Updated admin Prisma schema with TenantStrategy
- [x] Created tenant management service
- [x] Built tenant CRUD API (GET, POST, PUT, DELETE)
- [x] Added tenant lookup from admin database
- [x] Successful build verification

### Week 1 (Jan 21-27, 2026)
- [x] Monorepo structure with Turborepo
- [x] Created @lumi/shared-types package
- [x] Created @lumi/shared-utils package
- [x] Created @lumi/shared-ui package
- [x] Created @lumi/tenant-core package
- [x] Architecture Decision Records (ADRs)
- [x] Unified API response format design
- [x] Hybrid multi-tenant strategy design

### Previous
- [x] Next.js 15 + React 19 upgrade
- [x] Tailwind CSS v4 migration
- [x] Prisma schema optimization
- [x] Basic Telegram Mini App integration
- [x] Employee schedule management
- [x] Financial reporting (revenue, KPI)
- [x] Promo code system

---

## 📊 Bug Statistics

- **Total Open:** 8
- **Critical:** 0
- **High:** 2
- **Medium:** 3
- **Low:** 3

---

## 🎯 Sprint Goals

### Current Sprint (Week 2)
**Goal:** Complete API migration and tenant middleware

**Tasks:**
1. Install shared packages in both apps
2. Migrate 20+ API routes to unified format
3. Implement tenant resolution middleware
4. Add request ID tracking
5. Write integration tests

**Success Criteria:**
- All API routes return unified format
- Type checking passes without errors
- Integration tests pass
- Documentation updated

### Next Sprint (Week 3)
**Goal:** Multi-tenant DB implementation

**Tasks:**
1. Implement shared DB with RLS
2. Schema-per-tenant provisioning
3. Dedicated DB automation
4. Tenant migration system

---

## 💡 Ideas & Proposals

### Performance
- Implement Redis caching for frequently accessed data
- Use Vercel Edge Functions for auth
- Optimize Prisma queries (remove N+1)
- Add database connection pooling

### Features
- AI-powered appointment suggestions
- Smart scheduling (optimize employee workload)
- Automated marketing campaigns
- Customer segmentation

### DevOps
- Automated database backups
- Blue-green deployments
- Canary releases for major updates
- Monitoring with Sentry

---

## 📝 Notes

- All bugs and features are tracked in this file
- High priority items are blocking production launch
- Medium priority items enhance user experience
- Low priority items are nice-to-have

**Review Frequency:** Weekly  
**Last Review:** 2026-01-28  
**Next Review:** 2026-02-04
