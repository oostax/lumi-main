# Lumi Packages

Shared packages for the Lumi SaaS monorepo.

## Available Packages

### [@lumi/shared-types](./shared-types)
Common TypeScript types and interfaces used across applications.

**Key exports:**
- `ApiResponse`, `ApiError` - Unified API response types
- `Tenant`, `TenantContext` - Multi-tenant types
- `User`, `AuthSession` - User and authentication types
- `Pagination`, `Sort`, `Filter` - Query types

**Usage:**
```typescript
import type { ApiResponse, Tenant } from '@lumi/shared-types';
```

### [@lumi/shared-utils](./shared-utils)
Utility functions for common operations.

**Key exports:**
- `successResponse`, `errorResponse` - API response builders
- `isValidEmail`, `isValidPhone` - Validation helpers
- `formatDate`, `formatDateTime` - Date formatting
- `slugify`, `maskEmail` - String utilities
- `logger` - Structured logging

**Usage:**
```typescript
import { successResponse, isValidEmail, formatDate } from '@lumi/shared-utils';
```

### [@lumi/shared-ui](./shared-ui)
Shared React components and UI utilities.

**Key exports:**
- `LoadingSpinner` - Loading indicator
- `EmptyState` - Empty state component
- `ErrorBoundary` - React error boundary
- `cn` - Tailwind class merger

**Usage:**
```typescript
import { LoadingSpinner, ErrorBoundary } from '@lumi/shared-ui';
```

### [@lumi/tenant-core](./tenant-core)
Multi-tenant core functionality.

**Key exports:**
- `TenantStrategySelector` - Strategy selection logic
- `TenantResolver` - Tenant resolution from requests
- `TenantUtils` - Tenant utility functions
- `PLAN_LIMITS` - Plan limits configuration

**Usage:**
```typescript
import { TenantStrategySelector, TenantResolver } from '@lumi/tenant-core';
```

## Development

### Adding a Package Dependency

From the root:
```bash
pnpm add <package> --filter @lumi/package-name
```

From package directory:
```bash
cd packages/package-name
pnpm add <package>
```

### Using Workspace Dependencies

In `package.json`:
```json
{
  "dependencies": {
    "@lumi/shared-types": "workspace:*"
  }
}
```

### Building Packages

Build all packages:
```bash
pnpm build
```

Build specific package:
```bash
pnpm build --filter @lumi/package-name
```

### Type Checking

```bash
pnpm type-check
```

### Linting

```bash
pnpm lint
```

## Package Guidelines

### Structure

Each package should follow this structure:

```
packages/package-name/
├── src/
│   ├── index.ts          # Main export
│   └── ...               # Source files
├── package.json          # Package configuration
├── tsconfig.json         # TypeScript config
└── README.md            # Package documentation
```

### Naming Conventions

- Package names: `@lumi/package-name` (kebab-case)
- File names: `kebab-case.ts`
- Exports: Named exports preferred over default

### Best Practices

1. **Keep packages focused** - Single responsibility
2. **Export only public API** - Hide internal implementation
3. **Document exports** - JSDoc comments
4. **Type everything** - No `any` types
5. **Test thoroughly** - Unit tests for utilities
6. **Minimize dependencies** - Keep bundle small
7. **Version carefully** - Semantic versioning

### Creating a New Package

1. Create directory structure
2. Add `package.json` with `@lumi/` namespace
3. Add `tsconfig.json` with strict mode
4. Create `src/index.ts` as main export
5. Add to `pnpm-workspace.yaml` (already configured)
6. Document in this README

## Package Dependencies Graph

```
@lumi/shared-types (base)
    ↓
@lumi/shared-utils
    ↓
@lumi/shared-ui
    ↓
@lumi/tenant-core
    ↓
apps/* (admin, salon)
```

## Future Packages

- `@lumi/payment-sdk` - Payment provider integrations
- `@lumi/telegram-sdk` - Telegram bot and Mini App
- `@lumi/white-label` - White label customization
- `@lumi/analytics` - Analytics and tracking
- `@lumi/email` - Email templates and sending

## Versioning

Packages use semantic versioning:
- **Major (1.0.0):** Breaking changes
- **Minor (0.1.0):** New features, backwards compatible
- **Patch (0.0.1):** Bug fixes

Currently all packages are at `0.1.0` (pre-release).

## License

Proprietary - Internal use only
