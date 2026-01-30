# 🌟 Lumi SaaS Platform

Modern multi-tenant SaaS platform for beauty salons with hybrid architecture, white-label capabilities, and Russian market focus.

**Version:** 2.0.0 | **Status:** 🚧 Active Development | **Updated:** January 28, 2026

---

## 📖 Table of Contents

- [Quick Start](#-quick-start)
- [Architecture](#-architecture)
- [Technology Stack](#-technology-stack)
- [Project Structure](#-project-structure)
- [Development](#-development)
- [Deployment](#-deployment)
- [Key Features](#-key-features)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)

---

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- pnpm 10+
- PostgreSQL (Supabase account)
- Git

### Installation

```bash
# Clone repository
git clone https://github.com/oostax/lumi-main.git
cd lumi-main

# Install dependencies
pnpm install

# Setup environment variables
cp apps/admin/.env.example apps/admin/.env
cp apps/salon/.env.example apps/salon/.env

# Configure your database URLs and secrets in .env files

# Run database migrations
cd apps/admin && pnpm db:push && cd ..
cd apps/salon && pnpm db:push && cd ..

# Start development servers
pnpm dev
```

### Access Points

- **Admin Panel:** http://localhost:3001
- **Salon App:** http://localhost:3000
- **Default Login:** admin@salon.local / TestPassword123!

### Environment Variables

#### Admin Panel (.env)
```env
DATABASE_URL="postgresql://..."           # Admin database (Supabase)
NEXTAUTH_SECRET="your-secret-key"        # Generate: openssl rand -base64 32
NEXTAUTH_URL="http://localhost:3001"
VERCEL_TOKEN="your-vercel-token"         # For deployment orchestration
GITHUB_TOKEN="your-github-token"         # For repository management
```

#### Salon App (.env)
```env
DATABASE_URL="postgresql://..."           # Tenant database
NEXTAUTH_SECRET="your-secret-key"
NEXTAUTH_URL="http://localhost:3000"
TELEGRAM_BOT_TOKEN="your-bot-token"      # Optional: for Telegram integration
ENCRYPTION_SECRET_KEY="your-encryption-key" # For PII encryption
```

See `.env.example` files for complete reference.

---

## 🏗️ Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────┐
│                   Vercel Edge Network                    │
│                    (Load Balancer)                       │
└────────────────┬────────────────────────────────────────┘
                 │
        ┌────────┴────────┐
        │                 │
┌───────▼──────┐  ┌──────▼────────┐
│  Admin App   │  │   Salon App   │
│  (Port 3001) │  │  (Port 3000)  │
│              │  │               │
│ - Tenants    │  │ - Booking     │
│ - Billing    │  │ - Employees   │
│ - Deploy     │  │ - Services    │
│ - Analytics  │  │ - Customers   │
└──────┬───────┘  └───────┬───────┘
       │                  │
       │    ┌─────────────┴──────────┐
       │    │  Shared Packages       │
       │    │  - @lumi/shared-types  │
       │    │  - @lumi/shared-utils  │
       │    │  - @lumi/shared-ui     │
       │    │  - @lumi/tenant-core   │
       │    └────────────────────────┘
       │                  │
  ┌────▼─────┐   ┌───────▼─────────┐
  │ Admin DB │   │   Tenant DBs    │
  │(Supabase)│   │   (Multiple)    │
  │          │   │                 │
  │-Companies│   │ Strategy-based: │
  │-Subscr.  │   │ • Shared + RLS  │
  │-Billing  │   │ • Schema/tenant │
  └──────────┘   │ • Dedicated DB  │
                 └─────────────────┘
```

### Multi-Tenant Architecture (Hybrid)

**Decision:** We use a hybrid approach with 3 isolation strategies based on tenant size and plan.

#### 1. Shared DB + Row Level Security (RLS)
**For:** Basic plan, small tenants (< 1,000 appointments/month)

- All tenants in one database
- Supabase RLS for data isolation
- Most cost-effective
- 50-100 tenants per database

**Pros:** Low cost, fast provisioning, easy management  
**Cons:** Potential noisy neighbor issues

#### 2. Schema Per Tenant
**For:** Pro plan, medium tenants (1,000-10,000 appointments/month)

- Separate PostgreSQL schema per tenant
- Better isolation than shared DB
- 10-50 tenants per database

**Pros:** Good cost/isolation balance, easier migrations  
**Cons:** Schema limit per database

#### 3. Dedicated Database
**For:** Enterprise plan, large tenants (> 10,000 appointments/month)

- Completely separate database per tenant
- Maximum isolation and performance
- Full control and customization

**Pros:** Best performance, compliance-friendly  
**Cons:** Higher cost, more operational overhead

**Strategy Selection Algorithm:**
```typescript
if (plan === 'enterprise') return 'dedicated';
if (plan === 'pro' && monthlyAppointments > 10000) return 'dedicated';
if (plan === 'pro' && monthlyAppointments > 1000) return 'schema';
return 'shared';
```

### Monorepo Structure

We use **Turborepo** for efficient monorepo management:

```
lumi-main/
├── apps/
│   ├── admin/              # Admin panel (Next.js 15)
│   └── salon/              # Salon app (Next.js 15)
├── packages/
│   ├── shared-types/       # TypeScript types
│   ├── shared-utils/       # Utilities (validation, date, string)
│   ├── shared-ui/          # React components
│   └── tenant-core/        # Multi-tenant logic
└── docs/                   # Documentation
```

**Benefits:**
- Shared code reduces duplication
- Type-safe across applications
- Faster builds with Turborepo caching
- Independent versioning per package

### API Response Format (Unified)

All API routes return consistent format:

**Success:**
```typescript
{
  success: true,
  data: { /* your data */ },
  meta: {
    timestamp: "2026-01-28T10:00:00Z",
    requestId: "req_123",
    pagination?: { page, limit, total, hasNext, hasPrev }
  }
}
```

**Error:**
```typescript
{
  success: false,
  error: {
    code: "VALIDATION_ERROR",      // Standardized error codes
    message: "Invalid input",
    details?: { field: "email" }
  },
  meta: { timestamp, requestId }
}
```

**Error Codes:**
- `UNAUTHORIZED`, `FORBIDDEN` - Auth errors
- `VALIDATION_ERROR`, `INVALID_INPUT` - Validation
- `NOT_FOUND`, `ALREADY_EXISTS` - Resources
- `TENANT_NOT_FOUND`, `TENANT_SUSPENDED` - Tenant
- `RATE_LIMIT_EXCEEDED` - Rate limiting
- `INTERNAL_ERROR`, `DATABASE_ERROR` - Server

---

## 🛠️ Technology Stack

### Frontend
- **Framework:** Next.js 15 (App Router)
- **UI Library:** React 19
- **Styling:** Tailwind CSS v4
- **Components:** Shadcn UI
- **State Management:** Zustand, React Query
- **Forms:** React Hook Form + Zod validation
- **Animations:** Framer Motion

### Backend
- **Runtime:** Node.js 20+
- **API:** Next.js API Routes
- **ORM:** Prisma
- **Database:** PostgreSQL (Supabase)
- **Auth:** NextAuth v5
- **Validation:** Zod schemas

### Infrastructure
- **Hosting:** Vercel (apps + API)
- **Database:** Supabase (PostgreSQL)
- **Storage:** Vercel Blob
- **Monitoring:** Vercel Analytics
- **CI/CD:** GitHub Actions

### Development Tools
- **Monorepo:** Turborepo
- **Package Manager:** pnpm
- **Language:** TypeScript (strict mode)
- **Linting:** ESLint
- **Testing:** Vitest, Playwright

### Integrations (Planned/In Progress)
- **Payments:** ЮKassa, Tinkoff Acquiring, CloudPayments
- **Messaging:** Telegram Bot + Mini App
- **Analytics:** Built-in dashboard
- **Email:** Nodemailer

---

## 📁 Project Structure

### Apps

#### Admin Panel (`apps/admin`)
Company and subscription management dashboard.

```
apps/admin/
├── src/
│   ├── app/                 # Next.js routes
│   │   ├── (dashboard)/     # Dashboard pages
│   │   ├── api/            # API routes
│   │   └── login/          # Auth pages
│   ├── components/         # React components
│   ├── lib/                # Utilities & services
│   └── types/              # TypeScript types
├── prisma/
│   └── schema.prisma       # Admin database schema
└── package.json
```

**Key Features:**
- Company CRUD operations
- Subscription management
- Deployment orchestration (Vercel/VPS)
- Analytics and reporting
- Billing and invoices

#### Salon App (`apps/salon`)
Multi-tenant salon management application.

```
apps/salon/
├── src/
│   ├── app/
│   │   ├── (routes)/       # Public & protected pages
│   │   │   ├── admin/      # Admin dashboard
│   │   │   ├── booking/    # Booking flow
│   │   │   ├── employee-dashboard/  # Employee portal
│   │   │   └── profile/    # User profile
│   │   └── api/            # API routes (~70 endpoints)
│   ├── components/
│   │   ├── admin/          # Admin components
│   │   ├── booking/        # Booking components
│   │   ├── employee/       # Employee components
│   │   └── ui/             # Shadcn UI components
│   ├── hooks/              # Custom React hooks
│   ├── lib/                # Business logic & utilities
│   └── types/              # TypeScript types
├── prisma/
│   └── schema.prisma       # Tenant database schema
└── package.json
```

**Key Features:**
- Appointment booking system
- Employee management & scheduling
- Customer database & CRM
- Service catalog
- Financial reporting & KPI
- Reviews & ratings
- Telegram Mini App integration

### Packages

#### @lumi/shared-types
Common TypeScript types and interfaces.

```typescript
// API types
import type { ApiResponse, ApiError } from '@lumi/shared-types';

// Tenant types
import type { Tenant, TenantPlan, TenantStrategy } from '@lumi/shared-types';

// User types
import type { User, UserRole } from '@lumi/shared-types';
```

#### @lumi/shared-utils
Reusable utility functions.

```typescript
// API responses
import { successResponse, errorResponse } from '@lumi/shared-utils';

// Validation
import { isValidEmail, isValidPhone } from '@lumi/shared-utils';

// Date formatting (Russian locale)
import { formatDate, formatDateTime } from '@lumi/shared-utils';

// String utilities (Cyrillic support)
import { slugify, maskEmail } from '@lumi/shared-utils';

// Logging
import { logger } from '@lumi/shared-utils';
```

#### @lumi/shared-ui
Shared React components.

```typescript
import { LoadingSpinner, EmptyState, ErrorBoundary } from '@lumi/shared-ui';
```

#### @lumi/tenant-core
Multi-tenant core logic.

```typescript
import { 
  TenantStrategySelector,  // Strategy selection
  TenantResolver,          // Subdomain/domain resolution
  TenantUtils              // Utilities
} from '@lumi/tenant-core';
```

---

## 💻 Development

### Common Commands

```bash
# Install dependencies
pnpm install

# Start both apps in dev mode
pnpm dev

# Build all apps and packages
pnpm build

# Run linting
pnpm lint

# Run type checking
pnpm type-check

# Run tests
pnpm test
```

### Working with Packages

```bash
# Add dependency to a package
pnpm add <package-name> --filter @lumi/shared-utils

# Build specific package
pnpm build --filter @lumi/shared-types

# Run command in specific app
pnpm --filter admin dev
```

### Database Commands

```bash
# Admin database
cd apps/admin
pnpm db:push          # Apply schema changes
pnpm db:migrate       # Create migration
pnpm db:studio        # Open Prisma Studio
pnpm db:seed          # Seed data

# Salon database
cd apps/salon
pnpm db:push
pnpm db:studio
```

### Creating a New Feature

1. **Define types** in `@lumi/shared-types`
2. **Create utilities** in `@lumi/shared-utils` if needed
3. **Build API route** in appropriate app
4. **Create UI components**
5. **Add tests**
6. **Update documentation**

### Code Style

- **File naming:** kebab-case.ts
- **Component naming:** PascalCase
- **Function naming:** camelCase
- **Type naming:** PascalCase
- **Constants:** UPPER_SNAKE_CASE
- **Exports:** Named exports preferred

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/payment-integration

# Commit with conventional commits
git commit -m "feat(payment): add ЮKassa integration"

# Push and create PR
git push origin feature/payment-integration
```

---

## 🚀 Deployment

### Admin Panel Deployment

**Platform:** Vercel  
**Access:** Private (authentication required)  
**URL:** https://lumi-admin.vercel.app (example)

**Steps:**
1. Connect GitHub repository to Vercel
2. Set root directory to `apps/admin`
3. Configure environment variables
4. Deploy automatically on push to `main`

**Environment Variables (Production):**
```
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=https://your-admin-domain.com
VERCEL_TOKEN=...
GITHUB_TOKEN=...
```

### Salon App Deployment

**Platform:** Vercel (per-tenant) or VPS  
**Access:** Public  
**URL:** Custom domains per tenant

#### Vercel Deployment (Automated)
1. Admin creates tenant
2. System provisions database (Supabase)
3. System creates Vercel project via API
4. System configures environment variables
5. System deploys from GitHub
6. Custom domain configured (optional)

**Time:** < 2 minutes per tenant

#### VPS Deployment (Manual)
1. Provision VPS (Digital Ocean, AWS, etc.)
2. Install Node.js, PostgreSQL, Nginx
3. Clone repository
4. Configure environment
5. Run migrations
6. Start with PM2
7. Configure Nginx reverse proxy

### Database Management

#### Admin Database
- Single Supabase project
- Stores: companies, subscriptions, billing

#### Tenant Databases
- **Shared:** One Supabase project, RLS policies
- **Schema:** One project, multiple schemas
- **Dedicated:** Separate Supabase project per tenant

**Backup Strategy:**
- Daily automated backups (Supabase)
- Point-in-time recovery enabled
- Manual backup before major changes

### Monitoring & Alerts

- **Vercel Analytics:** Page views, performance
- **Database Monitoring:** Supabase dashboard
- **Error Tracking:** Console logs (Sentry planned)
- **Uptime Monitoring:** Vercel status

---

## ✨ Key Features

### Multi-Tenancy
- ✅ Hybrid architecture (Shared/Schema/Dedicated)
- ✅ Automatic tenant provisioning
- ✅ Subdomain routing (salon.lumi.app)
- ✅ Custom domain support
- ✅ Data isolation per tenant
- 🚧 Zero-downtime migrations

### White Label (Basic)
- ✅ Custom logo upload
- ✅ Brand colors (primary, secondary, accent)
- ✅ Company name customization
- 🚧 Custom domain configuration
- 🚧 CSS variable overrides
- 🚧 Custom fonts
- 📅 Advanced: Visual page builder (Month 2)

### Booking System
- ✅ Real-time availability
- ✅ Multi-service booking
- ✅ Employee selection
- ✅ Calendar view (drag-and-drop planned)
- ✅ Email/SMS notifications
- ✅ Appointment management (create, reschedule, cancel)
- ✅ Recurring appointments

### Employee Management
- ✅ Employee profiles
- ✅ Schedule management
- ✅ Work hours & days off
- ✅ Service assignments
- ✅ KPI tracking
- ✅ Commission calculation
- ✅ Performance analytics

### Customer Management
- ✅ Customer database
- ✅ Appointment history
- ✅ Notes & preferences
- ✅ Promo codes (personal & general)
- ✅ Loyalty discounts
- 🚧 Automated marketing campaigns

### Financial Management
- ✅ Revenue tracking
- ✅ Employee KPI & commissions
- ✅ Service popularity analytics
- ✅ Excel/PDF report exports
- ✅ Tax reporting (УСН)
- 🚧 Payment integrations (ЮKassa, Tinkoff, CloudPayments)

### Security & Compliance
- ✅ Data encryption (AES-256 for PII)
- ✅ Row Level Security (RLS)
- ✅ HTTPS everywhere
- ✅ Rate limiting
- 🚧 2FA authentication
- 🚧 GDPR compliance tools
- 🚧 152-ФЗ compliance (Russian data protection)
- 🚧 Audit logging

### Telegram Integration
- ✅ Bot notifications
- ✅ Mini App (web interface in Telegram)
- ✅ Simplified authorization
- 🚧 Appointment booking via chat
- 🚧 Automated reminders

**Legend:** ✅ Implemented | 🚧 In Progress | 📅 Planned

---

## 🗺️ Roadmap

### Phase 1: Foundation ✅ COMPLETE (Week 1)
- [x] Monorepo setup with Turborepo
- [x] Shared packages (@lumi/*)
- [x] Multi-tenant core logic
- [x] Unified API response format
- [x] Architecture documentation

### Phase 2: Integration (Week 2) 🚧 IN PROGRESS
- [x] Install packages in apps
- [ ] Migrate API routes to unified format (~70 routes)
- [ ] Tenant resolution middleware
- [ ] Update type definitions
- [ ] Integration tests

### Phase 3: Multi-Tenant Implementation (Week 3-4)
- [ ] Shared DB + RLS implementation
- [ ] Schema isolation per tenant
- [ ] Dedicated DB provisioning (Supabase API)
- [ ] Tenant migration system
- [ ] Automated tenant creation (<2 min)

### Phase 4: Payment Integration (Month 1, Week 1-2)
- [ ] Create @lumi/payment-sdk package
- [ ] ЮKassa (ЮMoney) integration
  - [ ] Payment creation
  - [ ] Webhooks
  - [ ] Refunds
- [ ] Tinkoff Acquiring integration
- [ ] CloudPayments integration
- [ ] Payment flow in booking
- [ ] Subscription billing

### Phase 5: White Label Basic (Month 1, Week 3-4)
- [ ] Theme system (logo, colors, fonts)
- [ ] Branding UI in admin panel
- [ ] Custom domain setup
- [ ] CSS variable overrides
- [ ] Preview mode
- [ ] Tenant customization persistence

### Phase 6: Telegram Enhancement (Month 2, Week 1-2)
- [ ] Create @lumi/telegram-sdk package
- [ ] Telegram Bot improvements
  - [ ] Command handlers (/start, /book, /my)
  - [ ] Rich notifications
  - [ ] Inline keyboards
- [ ] Mini App enhancements
  - [ ] Telegram WebApp API integration
  - [ ] Auth flow optimization
  - [ ] Mobile-optimized UI

### Phase 7: Security & Compliance (Month 2, Week 3)
- [ ] 2FA implementation (TOTP, SMS)
- [ ] GDPR compliance
  - [ ] Data export
  - [ ] Right to be forgotten
  - [ ] Consent management
- [ ] 152-ФЗ compliance (Russian data protection)
- [ ] Audit logging system
- [ ] Security headers (CSP, HSTS)
- [ ] Rate limiting improvements

### Phase 8: UX/UI Polish (Month 2, Week 4)
- [ ] Animations with Framer Motion
- [ ] Loading states & skeletons
- [ ] Error handling improvements
- [ ] Mobile responsiveness
- [ ] Accessibility (WCAG 2.1 AA)
- [ ] Performance optimization
  - [ ] Image optimization
  - [ ] Lazy loading
  - [ ] Code splitting

### Phase 9: Testing & QA (Month 3, Week 1)
- [ ] Unit tests for packages (>80% coverage)
- [ ] Integration tests for API routes
- [ ] E2E tests with Playwright
- [ ] Performance testing
- [ ] Security audit
- [ ] Load testing

### Phase 10: Production Launch (Month 3, Week 2-4)
- [ ] Final bug fixes
- [ ] Documentation completion
- [ ] Monitoring setup (Sentry)
- [ ] Backup verification
- [ ] Disaster recovery plan
- [ ] Production deployment
- [ ] Customer onboarding materials

### Future Enhancements (Post-Launch)
- White Label Advanced (Visual page builder)
- YClients CRM integration
- SMS provider integration
- Advanced analytics & BI
- Mobile apps (iOS, Android)
- API for third-party integrations
- Multi-language support (i18n)

---

## 🤝 Contributing

### Development Setup

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Make changes and test thoroughly
4. Commit with conventional commits: `git commit -m "feat: add amazing feature"`
5. Push to branch: `git push origin feature/amazing-feature`
6. Open Pull Request

### Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `style:` Code style changes (formatting)
- `refactor:` Code refactoring
- `test:` Adding tests
- `chore:` Build process, dependencies

### Code Review Process

1. All PRs require review
2. Tests must pass
3. Type checking must pass
4. Linting must pass
5. At least one approval required

### Testing Requirements

- Unit tests for utilities
- Integration tests for API routes
- E2E tests for critical flows
- Maintain >80% code coverage

---

## 📊 Project Status

**Current Phase:** Phase 2 - Integration  
**Progress:** 20% complete  
**Active Development:** Yes  
**Production Ready:** Q2 2026 (estimated)

**Recent Updates:**
- ✅ Monorepo architecture implemented
- ✅ 4 shared packages created
- ✅ Hybrid multi-tenant strategy defined
- 🚧 API migration in progress

**Known Issues:** See [BACKLOG.md](./BACKLOG.md)

---

## 📞 Support & Contact

- **Documentation:** Check `/docs` folder
- **Issues:** [GitHub Issues](https://github.com/oostax/lumi-main/issues)
- **Backlog:** [BACKLOG.md](./BACKLOG.md)
- **Contributing:** [CONTRIBUTING.md](./CONTRIBUTING.md)

---

## 📄 License

Proprietary - Internal use only

---

**Built with ❤️ for beauty industry professionals**
