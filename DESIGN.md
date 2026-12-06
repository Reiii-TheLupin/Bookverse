---
name: Warm & Literary Sanctuary
colors:
  surface: '#fff8f5'
  surface-dim: '#e3d8d3'
  surface-bright: '#fff8f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fdf1ec'
  surface-container: '#f8ebe6'
  surface-container-high: '#f2e6e1'
  surface-container-highest: '#ece0db'
  on-surface: '#201a18'
  on-surface-variant: '#414844'
  inverse-surface: '#352f2c'
  inverse-on-surface: '#faeee9'
  outline: '#717973'
  outline-variant: '#c1c8c2'
  surface-tint: '#3f6653'
  primary: '#012d1d'
  on-primary: '#ffffff'
  primary-container: '#1b4332'
  on-primary-container: '#86af99'
  inverse-primary: '#a5d0b9'
  secondary: '#93474d'
  on-secondary: '#ffffff'
  secondary-container: '#fd9fa4'
  on-secondary-container: '#783339'
  tertiary: '#352200'
  on-tertiary: '#ffffff'
  tertiary-container: '#523600'
  on-tertiary-container: '#d89a25'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#c1ecd4'
  primary-fixed-dim: '#a5d0b9'
  on-primary-fixed: '#002114'
  on-primary-fixed-variant: '#274e3d'
  secondary-fixed: '#ffdada'
  secondary-fixed-dim: '#ffb3b6'
  on-secondary-fixed: '#3d050e'
  on-secondary-fixed-variant: '#753137'
  tertiary-fixed: '#ffdeae'
  tertiary-fixed-dim: '#fdba45'
  on-tertiary-fixed: '#281900'
  on-tertiary-fixed-variant: '#604100'
  background: '#fff8f5'
  on-background: '#201a18'
  surface-variant: '#ece0db'
typography:
  display-lg:
    fontFamily: Literata
    fontSize: 48px
    fontWeight: '600'
    lineHeight: 56px
  display-lg-mobile:
    fontFamily: Literata
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-lg:
    fontFamily: Literata
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Literata
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Literata
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Literata
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-tablet: 2rem
  margin-desktop: 3rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The design system reflects the tactile, nostalgic charm of an archive or quiet independent bookshop, infused with modern marketplace clarity. Catering to Indonesian students, bibliophiles, and collector communities, the interface prioritizes intellectual warmth, trust, and approachable affordability.

The design movement combines **Contemporary Editorial Warmth** with **Tactile/Skeuomorphic touches**. It evokes the sensation of aged archival paper, linen bookbindings, and brass index clips, while avoiding ornamental clutter. Micro-details—such as deckled dividers, authentic literary condition tags, and high-legibility typographic hierarchies—create an environment that invites slow browsing, curated discovery, and confident peer-to-peer purchasing.

## Colors
The color palette anchors on botanical and historical library tones, balanced by cream and parchment paper backdrops.

- **Primary (`#1B4332`)**: Classic Library Forest Green. Serves as the primary structural authority across high-emphasis elements, main navigation, headers, and verified store badges. Supported by deep moss (`#2D6A4F`) for hover and interactive accents.
- **Secondary (`#5C1D24`)**: Vintage Burgundy / Maroon. Denotes curatorial selections, rare book tags, collectible badges, bookmark anchors, and special student deal flags.
- **Tertiary (`#D99B26`)**: Warm Golden Mustard. Dedicated to primary conversion actions, high-impact CTA buttons, cart highlights, and price drops. High-contrast dark text (`#1F1A18`) is strictly required over this color.
- **Neutral Surface Foundations**: Base surfaces eschew sterile whites in favor of authentic paper stocks:
  - Base Canvas: Soft Parchment (`#FAF7F0`)
  - Elevated Container: Warm Linen (`#F3EDE2`)
  - Border & Inset Fill: Aged Paper Edge (`#E8DFD1`)
  - Primary Body Text: Deep Bibliophile Umber (`#2C2623`)

## Typography
Typography bridges classical book-making with mobile screen readability.

- **Display & Headlines (`Literata`)**: A bespoke reading serif designed for extended legibility and literary personality. Used exclusively for book titles, curated editorial collection showcases, section headers, and author highlights. Provides a crafted, antiquarian feel without sacrificing pixel clarity.
- **Body & Labels (`Plus Jakarta Sans`)**: A warm, geometric-humanist grotesque tailored for high-density transactional interfaces. Handles marketplace metadata (ISBN, publisher notes, page counts, delivery timelines, seller ratings) cleanly.
- Titles and prices default to semi-bold weights to guarantee immediate scanning on mobile viewports.

## Layout & Spacing
The layout system leverages a fluid responsive 12-column grid on desktop, a 6-column grid on tablet, and a 4-column structure on mobile devices.

- **Mobile (< 768px)**: Canvas margins set to `margin` (1rem). Product cards organize into a two-column grid using `gutter` (1rem) for efficient catalog browsing.
- **Tablet (768px – 1023px)**: Margins expand to `margin-tablet` (2rem) with relaxed row spacing.
- **Desktop (≥ 1024px)**: Outer margins cap with a maximum content container width of 1280px centered. Spacing scales to `margin-desktop` (3rem) with `gutter-desktop` (1.5rem).

A consistent 4px/8px modular rhythm governs vertical layout. Generous padding around editorial excerpts mimics classical book margins, letting featured covers and author notes breathe.

## Elevation & Depth
Depth avoids synthetic, high-blur dark drop-shadows in favor of grounded physical paper layers and delicate warm outlines.

- **Surface Tiers**: Hierarchy forms through contrast between `#FAF7F0` (canvas) and `#F3EDE2` (elevated card containers).
- **Tactile Outlines**: Interactive components and container cards employ a 1px solid stroke in `#E8DFD1`. Focused or highlighted elements elevate with a 1px solid stroke in `#1B4332`.
- **Warm Ambient Shadows**: Where physical separation is required (such as sticky purchase footers, active modals, and book cover lift effects), use warm-tinted, diffuse shadows:
  - Low Elevation (Card hover): `box-shadow: 0 4px 12px rgba(44, 38, 35, 0.06), 0 1px 3px rgba(44, 38, 35, 0.04);`
  - High Elevation (Floating filters, popovers): `box-shadow: 0 12px 28px rgba(44, 38, 35, 0.10), 0 4px 8px rgba(44, 38, 35, 0.04);`

## Shapes
Roundedness is set to Level 2 (0.5rem base radius). This produces balanced, friendly corners that evoke trimmed book spines, library cards, and bookmark tags without feeling overly bubbly.

- Standard cards, input fields, and standard buttons take `0.5rem` (`rounded`).
- Editorial containers, modal dialogs, and feature banners take `1rem` (`rounded-lg`).
- Filter chips, search bars, and metadata pill tags utilize full pills (`rounded-full`) to delineate them from structured product cards.

## Components

### Buttons
- **Primary CTA ("Beli Sekarang", "Tambah ke Keranjang")**: Background in Warm Golden Mustard (`#D99B26`), text in `#1F1A18` (`font-weight: 700`), 0.5rem corner radius. Hover state deepens to `#C78B1D`.
- **Secondary ("Tawar", "Chat Penjual")**: Outline style with `#1B4332` border, `#1B4332` text, transparent background on `#F3EDE2`. Hover fills with subtle `#1B4332` at 8% opacity.
- **Tertiary / Ghost**: Text-only in `#5C1D24` or `#1B4332` with an underline transition for literary links.

### Book Condition Badges
A core pillar of the second-hand experience. Displayed prominently on every product listing:
- **"Baru & Bersih"**: Deep green pill (`#EAF2ED`), border `1px solid #1B4332`, text `#1B4332`.
- **"Bekas - Mulus"**: Warm parchment pill (`#F5EEDB`), border `1px solid #C49746`, text `#6E4F0A`.
- **"Bekas - Catatan"**: Muted terracotta/maroon pill (`#F8EBEA`), border `1px solid #94444D`, text `#5C1D24`. Includes an ink/pencil icon indicator.

### Product & Listing Cards
- Built on `#F3EDE2` with a 1px border (`#E8DFD1`).
- Book cover thumbnails are displayed in standard 2:3 vertical proportion with an inner 1px inset shadow simulating a bound book spine on the left edge.
- Price displayed in bold modern numerals, with crossed-out original prices styled in muted umber (`#756C68`).

### Input Fields & Search Bars
- Background set to `#FFFFFF` or `#FAF7F0` with a 1px border in `#D9CFBF`.
- The global book search bar uses full pill rounding (`rounded-full`), an inset search icon, and a vintage bookplate-style placeholder: *"Cari judul, pengarang, penerbit, atau ISBN..."*
- Active focus state applies a 1.5px ring in `#1B4332` without harsh blue default outlines.

### Chips & Filter Tags
- Horizontal scrollable row of genre and condition filters with `0.5rem` vertical and `1rem` horizontal padding.
- Unselected: Surface `#FAF7F0`, border `#E8DFD1`, text `#2C2623`.
- Selected: Background `#1B4332`, text `#FAF7F0`, border `#1B4332`.