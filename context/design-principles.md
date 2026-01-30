# 💎 Lumi S-Tier Dashboard Design Checklist

This document defines the design standards and UI/UX requirements for the **Lumi SaaS Platform**. It combines the precision of high-end SaaS products with the flexibility required for both **Beauty** and **Medical** multi-tenant environments.

---

## I. Core Design Philosophy & Strategy

* [ ] **Industry-Specific Adaptation:** The UI must dynamically adjust its aesthetic (colors, icons, and terminology) based on the `COMPANY_INDUSTRY` environment variable (e.g., BEAUTY vs. MEDICINE).
* [ ] **Zero-Friction Booking:** Prioritize the "New Appointment" workflow to ensure it is achievable in under 3 clicks.
* [ ] **Clean & Professional Polish:** Maintain a "Light & Airy" feel using high-quality white space and subtle shadows to reduce administrative burnout.
* [ ] **Consistency Across Tenants:** Ensure a uniform experience across different salon instances while allowing for brand-specific primary colors.
* [ ] **Speed & Performance:** Design for "Snappy" interactions using optimistic UI updates for status changes (e.g., marking an appointment as "Paid").

---

## II. Design System Foundation (Tokens & Components)

* [ ] **Dynamic Color Palette:**
    * [ ] **Base Neutrals:** Use a scale of grays (e.g., Slate or Zinc) for consistent borders, backgrounds, and text.
    * [ ] **Industry Primaries:** * **Beauty:** Soft pinks, rose gold, or elegant violets.
        * **Medicine:** Clinical blues, teal, or professional cyans.
    * [ ] **Semantic States:** Define distinct colors for Appointment Statuses: Success (Confirmed), Destructive (Cancelled), Warning (No-show), and Info (Waiting List).
* [ ] **Typographic Scale:**
    * [ ] **Primary Fonts:** Use `Inter` or `Manrope` for maximum legibility in data-dense calendar views.
    * [ ] **Visual Hierarchy:** Use `SemiBold` for client names and `Medium/Regular` for secondary metadata like service types.
* [ ] **Component Library (shadcn/ui Based):**
    * [ ] **Buttons:** Standardized `radius-md` (8px) for a modern, approachable feel.
    * [ ] **Cards:** Use `border-slate-100` and `shadow-sm` for a lightweight, "floating" appearance.
    * [ ] **Badges:** Utilize rounded pill shapes for status indicators (e.g., "Deployed", "Pending").

---

## III. Layout & Visual Structure

* [ ] **Navigation Strategy:**
    * [ ] **Sidebar:** Persistent but collapsible left sidebar for primary navigation (Calendar, Clients, Staff, Settings).
    * [ ] **Command Palette:** Implementation of `Cmd+K` for rapid global search of clients and bookings.
* [ ] **Calendar Grid (The Core):**
    * [ ] **Responsive View:** A 12-column grid system that adapts seamlessly from ultra-wide monitors to mobile screens for masters on the go.
* [ ] **Strategic White Space:** Use ample negative space to separate different staff columns in the daily schedule.

---

## IV. Specific Module Design Tactics

### A. Interactive Calendar & Booking
* [ ] **Drag-and-Drop UX:** Enable intuitive rescheduling by dragging appointment blocks across time slots or staff columns.
* [ ] **Contextual Icons:**
    * **Beauty:** Display staff avatars in headers.
    * **Medicine:** Display doctor specializations and room numbers.
* [ ] **Slot Visualization:** High-contrast distinction between "Available," "Occupied," and "Break/Blocked" time.

### B. CRM & Client Management
* [ ] **Terminology Mapping:** Automatically swap "Client" for "Patient" in the UI when the `MEDICINE` industry is active.
* [ ] **360° Profile View:** Centralized card showing visit history, technical notes (e.g., color formulas), and total lifetime value.
* [ ] **Smart Filtering:** Ability to filter the database by "Last Visit," "Total Spend," or "Assigned Specialist".

### C. Deployment Orchestrator (Admin Panel)
* [ ] **Real-Time Progress:** A visual stepper showing the current state of `DeploymentJob` (e.g., Supabase setup -> Vercel deploy -> Ready).
* [ ] **Live Logs:** A monospace terminal view for streaming logs from the orchestration API.
* [ ] **Health Indicators:** Color-coded status badges for tenant database health and SSL status.

---

## V. CSS & Technical Implementation

* [ ] **Tailwind Integration:** Define all design tokens as CSS variables in `tailwind.config.ts` to support real-time industry theme switching.
* [ ] **Skeleton States:** Implement `shadcn/ui` skeletons for the calendar and client tables to prevent layout shift during data fetching.
* [ ] **Mobile-First Tables:** Ensure all data tables support horizontal swiping with "sticky" primary columns (e.g., Client Name).
* [ ] **Dark Mode Support:** Ensure all color tokens are mapped for an accessible dark theme, essential for late-shift workers.

---
**Next Step:** Would you like me to generate the `tailwind.config.ts` file with these dynamic variables for Beauty and Medicine?