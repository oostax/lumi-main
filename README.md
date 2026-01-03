# Lumi SaaS Platform

Beauty salon management SaaS with admin panel and multi-tenant client app.

## Quick Links

- **Repository:** https://github.com/oostax/lumi-main
- **Setup Guide:** See SETUP.md
- **Action Plan:** See TODO_ACTIONS.txt
- **Roadmap:** See ROADMAP.md

## Architecture

```
GitHub (oostax/lumi-main)
├── apps/admin/     → Admin panel (Vercel, private)
├── apps/salon/     → Client app (Vercel, multi-tenant)
└── packages/       → Shared packages (optional)

Database (Supabase)
├── lumi_admin      → Admin database (shared)
└── tenant_*        → Per-tenant databases (created on-demand)
```

## Technology Stack

- **Frontend:** Next.js 15, React 19, Tailwind CSS
- **Backend:** Next.js API routes, Node.js
- **Database:** PostgreSQL (Supabase)
- **Auth:** NextAuth v5
- **ORM:** Prisma
- **Deployment:** Vercel (frontend + API)
- **Build:** pnpm, Turbo

## Development

```bash
# Install dependencies
pnpm install

# Start development servers
pnpm dev

# Admin: http://localhost:3001
# Salon: http://localhost:3000

# Build
pnpm build

# Lint
pnpm lint
```

## Database Commands

```bash
cd apps/admin

# Apply schema changes to database
pnpm db:push

# Create a new migration
pnpm db:migrate

# Open Prisma Studio (visual database manager)
pnpm db:studio

# Seed test data
pnpm db:seed
```

## Deployment

### Admin Panel
Single protected instance deployed to Vercel.
- **Access:** Private (only owner)
- **URL:** https://lumi-admin-xxxxx.vercel.app
- **Repo:** oostax/lumi-main (apps/admin directory)

### Salon App
Multi-tenant app deployed to Vercel.
- **Access:** Public for customers
- **Multiple instances:** One per customer
- **Repo:** oostax/lumi-main (apps/salon directory)
- **Database:** Each customer gets own Supabase database

## Key Features

### Admin Panel (`apps/admin`)
- Company management (CRUD)
- Subscription tracking
- Deployment orchestration
- Analytics and reporting
- User management

### Salon App (`apps/salon`)
- Multi-tenant architecture
- Beauty salon management
- Booking system
- Staff management
- Client database
- Admin dashboard (internal)

## Getting Started

1. **Read:** [SETUP.md](SETUP.md) - Complete setup guide
2. **Follow:** [TODO_ACTIONS.txt](TODO_ACTIONS.txt) - Step-by-step actions
3. **Plan:** [ROADMAP.md](ROADMAP.md) - Development roadmap

## Environment Variables

### Admin (.env)
```
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=...
VERCEL_TOKEN=...
GITHUB_TOKEN=...
```

### Salon (.env)
```
DATABASE_URL=postgresql://...
NEXTAUTH_SECRET=...
NEXTAUTH_URL=...
```

See `.env.example` files for complete reference.

## Important Notes

⚠️ **Admin Access Control:**
- Admin panel is PRIVATE and only accessible to owner
- Salon app is PUBLIC for customers
- Each salon gets its own database
- Data is completely isolated between tenants

## Support

- Check logs: `git log --oneline`
- Database issues: `pnpm db:studio`
- Build errors: `pnpm build`
- Deployment: Check Vercel dashboard

## License

Proprietary - Internal use only
