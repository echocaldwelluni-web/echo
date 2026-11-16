# Levocred.com — Frontend Reference Spec

Captured live via genuine browser (desktop 1440px, tablet ~884px, mobile ~400px) on 2026-06-30.
Purpose: design reference for Echo's own frontend. Not a deployed clone.

## Design tokens (extracted from computed styles / CSS custom properties)

```css
--brand-teal-50:  #ecf6f8;
--brand-teal-100: #d2e9ee;
--brand-teal-200: #a8d3dd;
--brand-teal-300: #6fb1c2;
--brand-teal-400: #3d8da4;
--brand-teal-500: #1a7a9a;
--brand-teal-600: #0d607d;
--brand-teal-700: #094a5f;  /* primary CTA / heading color */
--brand-teal-800: #073a4a;
--brand-teal-900: #052b37;

--brand-aqua-50:  #f1faf7;
--brand-aqua-100: #e0f4ee;
--brand-aqua-200: #c9ebe2;
--brand-aqua-300: #a8e0d4;
--brand-aqua-400: #7fcebd;  /* icon-chip accent */

--ink-400: #94a3a8;
--ink-500: #6b7780;
--ink-600: #4b5563;
--ink-700: #2b3a40;
--ink-900: #0f2a33;

--surface-page:   #f7f9f9;
--surface-muted:  #f2f5f5;
--surface-sunken: #eef2f2;
--surface-raised: #ffffff;

--border-subtle:  #e6ebec;
--border-default: #d6dedf;
--border-strong:  #b9c4c6;

--brand-success: #10b981;
--brand-danger:  #ef4444;
--brand-warning: #f59e0b;
--brand-info:    #3b82f6;
```

Font: **Sora** (single family, all weights) — headings 600, body ~400-500.
H1: 72px / line-height 75.6px / letter-spacing -1.44px / weight 600, gradient text
`linear-gradient(to right, #094a5f, #0d607d, #073a4a)` via `background-clip: text`.

Buttons: pill-shaped (`border-radius: 1.67772e7px` i.e. fully rounded), 14px/600 weight text,
`padding: 0 20px`. Primary = filled teal-700, white text. Secondary = white bg, teal-700 text,
1px border ~25% opacity teal.

Breakpoints (Tailwind defaults, confirmed in shipped CSS): sm 640px / md 768px / lg 1024px /
xl 1280px / 2xl 1536px.

## Layout (top to bottom)

1. **Header** — logo left, "See your ROI" (outline pill) + "Request a demo" (filled pill) right.
   Below `lg` (1024px): nav collapses to hamburger; tapping opens a stacked dropdown menu
   (ROI link + full-width demo button) inside the same rounded glass panel, with an X close icon.
2. **Hero** — "Backed by Y Combinator" pill badge, H1 gradient headline (2 lines), subhead,
   two CTA buttons, two stat blocks ($1B+ Capital monitored / 30+ Facilities under surveillance)
   with animated count-up on load/scroll (observed mid-animation at $500M / 10+), "SCROLL" label
   + bouncing chevron button. Background: soft radial/linear off-white gradient, faint blurred
   shape top-right.
3. **Platform features** — eyebrow "PLATFORM", H2 "What Levocred Does", subhead, 3x2 grid of
   cards (2-col down to ~600px, still not 1-col until very narrow) — each: icon chip (aqua-100 bg,
   rounded-lg), bold title, gray description. Cards: white bg, subtle border, soft shadow, fade+
   slide-up reveal on scroll (Framer Motion pattern — opacity 0→1, translateY ~20px→0, staggered).
4. **Testimonial** — single card, large decorative quote mark background, client logo (Pier Asset
   Management, framed logo mark), quote text, avatar photo (circular, aqua ring), name + title,
   LinkedIn link.
5. **Impact / "Before vs Levocred"** — eyebrow "IMPACT", H2, subhead, segmented pill toggle
   (Credit Fund / Borrower — active = filled teal-700 pill, inactive = plain text), 3-column table
   (Workflow / Today / With Levocred) with 5 rows, header row on `--surface-muted`, alternating
   plain rows, "With Levocred" column values bold teal.
6. **Why Levocred** — eyebrow "WHY US", H2, subhead, 3-card row (Domain depth / Audit-ready /
   One rail, both sides), same card style as features, icon chips.
7. **CTA / demo form** — full-bleed dark teal gradient section (teal-900→teal-600ish diagonal),
   eyebrow "GET STARTED" (light), H2 "See Levocred in action" (white), subhead, glassmorphic
   form card (semi-transparent white/blur) with 2 fields side-by-side (Name / Work email) + full
   width Company field + full-width white submit button "Request a demo →". Below: "Or email us
   directly at info@levocred.com" (mailto link).
8. **Footer** — light bg, logo + tagline left, LinkedIn + email icons + copyright right. Minimal,
   single row on desktop, stacks on mobile.

## Motion inventory (for the Forge/animated build)

- **Floating nav on scroll**: header starts full-width flat bar; once you scroll past hero, it
  becomes a shorter, centered, rounded glass pill (max-w-7xl, backdrop-blur, translucent white bg,
  soft shadow) that sticks near the top — classic "shrinking floating navbar" pattern.
  Confirmed via inline styles: `backdrop-filter: blur(14px)`, `border-radius`, `transform: none`
  (Framer Motion-driven, `data-framer`-style projection).
- **Count-up stats**: hero numbers animate from 0 (or a smaller value) up to $1B+ / 30+ on
  mount/scroll-into-view.
- **Scroll-reveal cards**: feature/why-us cards fade + slide up as they enter viewport, staggered
  per card (observed a card still mid-fade while siblings were fully visible).
- **Hover states**: buttons darken slightly / lift; outline button border firms up on hover.
- **Mobile menu**: hamburger → X, dropdown panel slides/fades in below the pill nav.
- Standard CSS keyframes present in the shipped stylesheet: `spin`, `pulse` (likely just loading
  spinners, not used on the marketing sections observed).

## Responsive behavior confirmed

- **Desktop (≥1024px)**: full inline nav, 3-col feature/why-us grids, 3-col impact table stays
  3-col, hero H1 at 72px.
  - **~884px (tablet)**: nav already collapsed to hamburger (breakpoint is `lg`=1024, so tablet
  portrait/landscape under that gets the hamburger), feature grid drops to 2 columns, hero stays
  centered single column, stat numbers stack 2-up.
  - **~600–400px (mobile)**: feature/why-us grids remain 2-column down to a fairly narrow width
  (single-column collapse happens below the observed range), hero H1 wraps to 2–3 lines, form
  fields (Name/Email) stay side-by-side down to ~600px before likely stacking narrower than tested.

## Known gaps / not fully verified

- True sub-400px breakpoint (very small phones) and the exact px where the 2-col grids finally
  collapse to 1-col were not pinned down — narrowest confirmed 2-col sighting was ~400px CSS width.
- Exact easing/duration values for Framer Motion transitions weren't extracted (no transition
  declarations found in static CSS — they're driven by inline/JS, not visible via stylesheet
  inspection alone).
- Testimonial section's decorative quote-mark SVG and the "Pier Asset Management" logo mark were
  observed but not pixel-measured.
