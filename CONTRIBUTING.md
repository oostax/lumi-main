# 🤝 Contributing to main_lumi

Thank you for your interest in contributing to main_lumi! This document provides guidelines and instructions for contributing.

---

## 📋 Table of Contents

1. [Code of Conduct](#code-of-conduct)
2. [Getting Started](#getting-started)
3. [Development Workflow](#development-workflow)
4. [Code Standards](#code-standards)
5. [Testing](#testing)
6. [Pull Request Process](#pull-request-process)
7. [Project Structure](#project-structure)

---

## 📜 Code of Conduct

### Our Pledge
- Be respectful and inclusive
- Welcome newcomers
- Accept constructive criticism
- Focus on what's best for the project

### Unacceptable Behavior
- Harassment or discrimination
- Trolling or insulting comments
- Publishing others' private information
- Unprofessional conduct

---

## 🚀 Getting Started

### Prerequisites
```bash
node -v  # v20+
pnpm -v  # v10+
git --version
```

### Fork & Clone
```bash
# Fork the repository on GitHub
# Then clone your fork
git clone https://github.com/YOUR_USERNAME/lumi-main.git
cd lumi-main

# Add upstream remote
git remote add upstream https://github.com/oostax/lumi-main.git
```

### Install Dependencies
```bash
pnpm install
```

### Setup Environment
```bash
# Copy example env files
cp apps/admin/.env.example apps/admin/.env
cp apps/salon/.env.example apps/salon/.env

# Edit .env files with your values
```

### Start Development
```bash
# Start both apps
pnpm dev

# Or start individually
cd apps/admin && pnpm dev
cd apps/salon && pnpm dev
```

---

## 🔄 Development Workflow

### 1. Create a Branch
```bash
# Update your main branch
git checkout main
git pull upstream main

# Create feature branch
git checkout -b feature/your-feature-name

# Or bugfix branch
git checkout -b fix/bug-description
```

### 2. Make Changes
- Write clean, readable code
- Follow existing patterns
- Add comments for complex logic
- Update documentation if needed

### 3. Test Your Changes
```bash
# Lint code
pnpm lint

# Run tests
pnpm test

# Build to check for errors
pnpm build
```

### 4. Commit Changes
```bash
# Stage files
git add .

# Commit with clear message
git commit -m "feat: add new feature description"
```

**Commit Message Format**:
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `test`: Adding tests
- `chore`: Maintenance tasks

**Examples**:
```bash
git commit -m "feat(admin): add company filtering by industry"
git commit -m "fix(salon): resolve appointment booking timezone issue"
git commit -m "docs: update API documentation with new endpoints"
```

---

## 📏 Code Standards

### TypeScript
- Use TypeScript for all new code
- Avoid `any` type - use proper types or `unknown`
- Define interfaces for data structures
- Use type inference when obvious

**Good**:
```typescript
interface User {
  id: string;
  name: string;
  email: string;
}

function getUser(id: string): Promise<User> {
  // ...
}
```

**Bad**:
```typescript
function getUser(id: any): any {
  // ...
}
```

### React Components
- Use functional components with hooks
- Prefer named exports over default
- Extract complex logic into custom hooks
- Use proper TypeScript types for props

**Good**:
```tsx
interface ButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export function Button({ label, onClick, variant = 'primary' }: ButtonProps) {
  return (
    <button onClick={onClick} className={variant}>
      {label}
    </button>
  );
}
```

### File Naming
- Components: `PascalCase.tsx`
- Utilities: `kebab-case.ts`
- Hooks: `use-hook-name.ts`
- Types: `types.ts` or inline

### Code Style
```typescript
// Use const for variables that don't change
const API_URL = '/api/users';

// Use meaningful names
const activeUsers = users.filter(user => user.isActive);

// Use early returns
function validateUser(user: User) {
  if (!user) return false;
  if (!user.email) return false;
  return true;
}

// Extract magic numbers
const MAX_RETRIES = 3;
const TIMEOUT_MS = 5000;
```

### Imports Order
```typescript
// 1. React imports
import { useState, useEffect } from 'react';

// 2. External libraries
import { format } from 'date-fns';
import { toast } from 'sonner';

// 3. Internal components
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

// 4. Utilities and hooks
import { cn } from '@/lib/utils';
import { useUser } from '@/hooks/use-user';

// 5. Types
import type { User } from '@/types';
```

---

## 🧪 Testing

### Unit Tests
```typescript
// Example: lib/utils.test.ts
import { formatPhoneNumber } from './utils';

describe('formatPhoneNumber', () => {
  it('formats Russian phone numbers', () => {
    expect(formatPhoneNumber('79991234567')).toBe('+7 (999) 123-45-67');
  });

  it('handles invalid input', () => {
    expect(formatPhoneNumber('')).toBe('');
  });
});
```

### E2E Tests (Playwright)
```typescript
// Example: tests/booking.spec.ts
import { test, expect } from '@playwright/test';

test('user can book appointment', async ({ page }) => {
  await page.goto('/booking');
  await page.click('text=Book Now');
  await page.fill('input[name="name"]', 'John Doe');
  await page.click('button[type="submit"]');
  await expect(page.locator('text=Booking confirmed')).toBeVisible();
});
```

### Run Tests
```bash
# Unit tests (when implemented)
pnpm test

# E2E tests
pnpm test:e2e

# Specific test file
pnpm test:e2e tests/booking.spec.ts
```

---

## 📤 Pull Request Process

### Before Submitting
- [ ] Code follows project style guidelines
- [ ] All tests pass
- [ ] Documentation is updated
- [ ] Commit messages are clear
- [ ] No merge conflicts with main
- [ ] Branch is up to date with upstream

### Create Pull Request
1. Push your branch to GitHub
2. Go to repository and click "New Pull Request"
3. Select your branch
4. Fill in PR template:

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
How to test these changes

## Screenshots (if applicable)
Add screenshots here

## Checklist
- [ ] Code follows style guidelines
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes (or documented)
```

### PR Review Process
1. Automated checks run (linting, tests)
2. Maintainer reviews code
3. Address feedback if requested
4. Once approved, PR is merged

### After Merge
```bash
# Update your local main
git checkout main
git pull upstream main

# Delete feature branch
git branch -d feature/your-feature-name
```

---

## 📁 Project Structure

```
main_lumi/
├── apps/
│   ├── admin/          # Admin panel app
│   │   ├── src/
│   │   │   ├── app/    # Next.js app directory
│   │   │   ├── components/  # React components
│   │   │   ├── lib/    # Utilities and services
│   │   │   └── types/  # TypeScript types
│   │   ├── prisma/     # Database schema
│   │   └── package.json
│   │
│   └── salon/          # Salon/tenant app
│       ├── src/
│       │   ├── app/    # Next.js app directory
│       │   ├── components/  # React components
│       │   ├── lib/    # Utilities and services
│       │   └── types/  # TypeScript types
│       ├── prisma/     # Database schema
│       └── package.json
│
├── packages/           # Shared packages (future)
├── tests/             # E2E tests
├── .github/           # GitHub workflows
└── docs/              # Documentation
```

### Key Directories

**Admin App**:
- `src/app/api/` - API routes for admin operations
- `src/lib/` - Business logic (deployment, billing, etc.)
- `src/components/` - UI components

**Salon App**:
- `src/app/api/` - API routes for salon operations
- `src/lib/` - Business logic (booking, payments, etc.)
- `src/components/` - UI components

---

## 🎨 UI Components

### Using shadcn/ui
```bash
# Add new component
npx shadcn-ui@latest add button
```

### Component Guidelines
- Use Radix UI primitives
- Apply Tailwind for styling
- Support dark mode
- Make components accessible

---

## 🔍 Code Review Checklist

### For Reviewers
- [ ] Code is readable and maintainable
- [ ] No obvious bugs or issues
- [ ] Tests are adequate
- [ ] Performance is acceptable
- [ ] Security concerns addressed
- [ ] Documentation is clear

### For Contributors
- [ ] Self-review completed
- [ ] Edge cases handled
- [ ] Error handling implemented
- [ ] Loading states added
- [ ] Mobile responsive
- [ ] Accessibility considered

---

## 📚 Resources

### Documentation
- [Next.js Docs](https://nextjs.org/docs)
- [React Docs](https://react.dev)
- [Prisma Docs](https://www.prisma.io/docs)
- [Tailwind CSS](https://tailwindcss.com/docs)

### Tools
- [VS Code](https://code.visualstudio.com/)
- [Prisma Studio](https://www.prisma.io/studio)
- [Playwright](https://playwright.dev/)

---

## ❓ Questions?

- Check existing issues and discussions
- Read documentation thoroughly
- Ask in project discussions
- Contact maintainers

---

## 🎉 Recognition

Contributors are listed in:
- README.md
- Release notes
- Git history

Thank you for contributing! 🙏
