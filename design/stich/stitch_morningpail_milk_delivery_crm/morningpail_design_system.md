---
name: "MorningPail Operations CRM"
description: "Clean, modern light-mode operational CRM design system for MorningPail daily dairy delivery in India."
---

## Overview

MorningPail is an operational CRM built for a single daily operations administrator managing morning milk and dairy home deliveries across India. The interface prioritizes clarity, fast scanning, and confident execution before the 7:00 AM lockout and 8:00 PM order cutoff.

The visual direction is **Corporate / Modern**: crisp white cards resting on a cool light-gray canvas (`#F5F7FA`), anchored by a trustworthy Fresh Blue (`#2563EB`) accent and unmistakable semantic status cues for Delivered (green), Pending (amber), and Not Delivered / Failed (red). Typography uses **Inter** with tabular numerals so rupee amounts (₹), IST timestamps, and route counts align cleanly across every table and metric card.

## Colors

The palette pairs high-legibility neutral surfaces with a fresh blue primary action color and clear semantic status colors. Color is always paired with text labels or icons so status is never conveyed by hue alone.

- **Fresh Blue (`#2563EB` / `#004AC6`):** Used for primary actions, active sidebar navigation, focus rings, and interactive links. Deep `#004AC6` is used for high-contrast filled buttons with white text, while `#2563EB` serves as the brand accent and primary container.
- **Surfaces:** Cool light-gray canvas (`#F5F7FA`) with pure white (`#FFFFFF`) elevated cards and subtle borders (`#E2E8F0`).
- **Semantic Statuses:** Emerald green for Delivered / Success / Active, Amber for Pending / Cutoff Warning, and Crimson Red for Failed / Not Delivered / Low Wallet Balance.

```yaml
colors:
  fresh-blue: "#2563EB"
  fresh-blue-soft: "#EFF6FF"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-bright: "#16A34A"
  success-container: "#DCFCE7"
  on-success-container: "#166534"
  warning: "#B45309"
  warning-bright: "#F59E0B"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#92400E"
  light:
    primary: "#004AC6"
    on-primary: "#FFFFFF"
    primary-container: "#2563EB"
    on-primary-container: "#FFFFFF"
    secondary: "#475569"
    on-secondary: "#FFFFFF"
    secondary-container: "#E2E8F0"
    on-secondary-container: "#1E293B"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#991B1B"
    background: "#F5F7FA"
    on-background: "#0F172A"
    surface: "#F5F7FA"
    surface-dim: "#E2E8F0"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8FAFC"
    surface-container: "#F1F5F9"
    surface-container-high: "#E2E8F0"
    surface-container-highest: "#CBD5E1"
    on-surface: "#0F172A"
    surface-variant: "#F1F5F9"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E8F0"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#93C5FD"
    shadow: "#0F172A"
    scrim: "#0F172A"
  dark:
    primary: "#93C5FD"
    on-primary: "#002A78"
    primary-container: "#2563EB"
    on-primary-container: "#FFFFFF"
    secondary: "#94A3B8"
    on-secondary: "#0B1220"
    secondary-container: "#1E293B"
    on-secondary-container: "#E2E8F0"
    error: "#FCA5A5"
    on-error: "#7F1D1D"
    error-container: "#991B1B"
    on-error-container: "#FEE2E2"
    background: "#0B1220"
    on-background: "#F8FAFC"
    surface: "#0B1220"
    surface-dim: "#060A12"
    surface-bright: "#1E293B"
    surface-container-lowest: "#151E2E"
    surface-container-low: "#151E2E"
    surface-container: "#1E293B"
    surface-container-high: "#334155"
    surface-container-highest: "#475569"
    on-surface: "#F8FAFC"
    surface-variant: "#1E293B"
    on-surface-variant: "#CBD5E1"
    outline: "#94A3B8"
    outline-variant: "#334155"
    inverse-surface: "#F8FAFC"
    inverse-on-surface: "#0B1220"
    inverse-primary: "#2563EB"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

**Inter** is used across all headings, UI labels, tables, and body text for crisp legibility at high data density. **JetBrains Mono** is used for Razorpay payment IDs and reference codes. All currency values (`₹`), percentages, and IST timestamps use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop-first (1440px) layout with a fixed 240px left sidebar (`<aside>`) and a 64px sticky top bar (`<header>`). On tablet and mobile viewports (`< 1024px`), the sidebar collapses behind a top-left menu toggle button and multi-column stat/detail grids reflow from 4 columns to 2 columns or 1 column. All spacing follows a 4px/8px grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 24px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through surface contrast—pure white cards (`#FFFFFF`) over the `#F5F7FA` canvas—paired with crisp `1px` `outline-variant` (`#E2E8F0`) borders and soft, diffused ambient shadows (`0 1px 3px rgba(15, 23, 42, 0.05), 0 4px 12px rgba(15, 23, 42, 0.03)`). Modals and dropdowns use a slightly deeper ambient shadow with a `#0F172A` 40% scrim.

## Shapes

Cards, modals, and major containers use `12px` (`rounded-md`) corners for a friendly yet structured operational feel. Buttons, inputs, and sidebar nav items use `8px` (`rounded`) corners, while status badges and avatars use `9999px` (`rounded-full`) pills.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate so daily operations feel responsive. Hover states and toggle switches transition within `120ms`, while modals and toast notifications enter with a smooth `200ms` decelerating curve. Nothing loops or animates purely for decoration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, operational, and clear—written for an Indian dairy operations manager. Avoid marketing fluff or filler.
- **Capitalisation:** Sentence case for table headers, helper text, and button labels; Title Case for sidebar navigation items and page titles.
- **Numbers, Currency & Time:** Always format currency in Indian Rupees with `₹` and Indian numbering commas (e.g., `₹1,24,500`, `₹480`). Always format dates and times in IST 12-hour format (e.g., `07 Dec 2026, 6:42 AM IST` or `8:00 PM IST`).
- **Action Labels:** Specific verb-noun labels (`Add Rider`, `Assign Customers`, `Add Credit`, `Create Offer`, `Resolve Complaint`, `Save Settings`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Toast** → `@components/toast.html` — `toast-success`
