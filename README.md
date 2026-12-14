# IslaSource Seafoods Storefront

Production customer storefront for **IslaSource Seafoods** — a Bantayan Island, Cebu seafood sourcing and resale platform where buyers request custom quotes and complete orders without creating an account.

- **Live Storefront:** `https://islasource.shop`
- **Admin Workspace:** `https://admin.islasource.shop`
- **Backend API:** `https://api.islasource.shop`

## Tech Stack

- **Framework:** Next.js `16.4.6` (App Router), React `19.3`, TypeScript `5`
- **Styling & Fonts:** Tailwind CSS `4`, self-hosted DM Sans & DM Serif Display (`public/fonts`)
- **Edge Deployment:** `vinext` `1.4.7` + `@vinext/cloudflare` on **Cloudflare Workers** (with Workers Cache API + Logs/Traces observability)
- **CI/CD:** GitHub Actions (`.github/workflows/deploy-cloudflare.yml`)

## Key Features

- **Live Seafood Catalog & Category SEO Pages:** API-backed listings (`/seafood`, `/seafood/fresh`, `/seafood/dried`, `/seafood/frozen`) and product detail pages (`/seafood/[slug]`) with multi-image gallery carousels, verified buyer reviews, and dynamic Bantayan/Cebu mix-and-match order minimums synced from Admin Settings.
- **No-Account Guest Quote Flow (RFQ):** Persistent basket (`localStorage`, up to 10 items + custom seafood requests), location-aware order minimum checks (default `3 kg` free delivery within mainland Bantayan Island; `5 kg` for mainland Cebu via Ceres Bus or island trucking), and email OTP verification before quote submission.
- **Private Tokenized Guest Pages:** Scoped 64-character token links (`noindex`, `Referrer-Policy: no-referrer`) for supply reschedule responses (`/request-update/[token]`), quotation review & acceptance (`/quote/[reference]`), order status tracking, two-way messaging, delivery confirmation, and verified buyer reviews (`/order/[token]`).
- **Manual GCash & Maya Payment Page (`/order/[token]/pay`):** Displays live static QR codes, 1-tap **Save GCash / Maya QR** attachment downloads (via Laravel download endpoint), copyable amount/number/reference buttons, and receipt uploads (`JPG`, `PNG`, `WebP`, `HEIC`, `PDF` up to `8 MB`) with automatic upload lock during admin review.
- **IslaSource AI Assistant:** Gemini-backed floating seafood concierge (compact circular button on mobile, expandable pill on desktop) with remote enable/disable kill-switch from Admin Settings.
- **SEO & Structured Data:** Dynamic `sitemap.xml`, `robots.txt`, IslaSource WaveMark favicons (`icon.png`, `icon.svg`, `favicon.ico`, `apple-icon.png`), canonical URLs, Open Graph & Twitter cards, and Schema.org JSON-LD (`Organization`, `WebSite`, `BreadcrumbList`, `CollectionPage`, `BlogPosting`, `FAQPage`, plus `Product` + `AggregateRating` automatically emitted once verified reviews exist).

## Routes

### Public Indexable Pages
| Route | Description |
| --- | --- |
| `/` | Homepage with dynamic hero carousel, advisory banner, featured catch, and story |
| `/seafood` | Searchable, filterable seafood catalog |
| `/seafood/fresh`, `/seafood/dried`, `/seafood/frozen` | Category SEO landing pages |
| `/seafood/[slug]` | Product detail page, gallery carousel, reviews, and add-to-quote controls |
| `/blog`, `/blog/[slug]` | Island blog posts and catch updates with internal catalog links |
| `/how-it-works` | Step-by-step Bantayan & Cebu ordering guide and FAQ |
| `/about` | IslaSource sourcing story (`/our-island` permanently redirects here) |
| `/terms` | Dynamic delivery, upfront payment, refund, and privacy terms |

### Private Guest Pages (`noindex`, excluded in `robots.txt`)
| Route | Description |
| --- | --- |
| `/request-quote` | Quote basket editor, custom item entry, zone minimums, and email OTP submission |
| `/request-received` | Post-submission confirmation screen |
| `/request-update/[token]` | Supply schedule / reschedule response link |
| `/quote/[reference]` | Tokenized personal quotation review and acceptance/decline |
| `/order/[token]` | Order status tracker, timeline, private messaging, receipt links, and review form |
| `/order/[token]/pay` | Manual GCash & Maya QR display, 1-tap Save QR download, and receipt upload |

## Environment Variables

Copy `.env.example` to `.env.local` for local development:

```dotenv
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# Optional:
# NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
# INTERNAL_SSR_KEY=
```

## Local Development & Verification

```bash
npm install
npm run dev          # Next.js dev server on http://localhost:3000
npm run dev:vinext   # Local Vite / vinext preview on http://localhost:3001
```

Before pushing changes, run all verification checks:

```bash
npm run check        # Storefront unit & contract checks (scripts/check-basket.cjs)
npm run lint         # ESLint
npm run build:vinext # Production Cloudflare Workers bundle check
```

## Deployment (Cloudflare Workers CI/CD)

Pushes to `main` automatically run `.github/workflows/deploy-cloudflare.yml`:
1. Runs `npm ci`, `npm run check`, and `npm run lint`.
2. Builds and deploys to Cloudflare Workers (`islasource-frontend`) via `npm run deploy:vinext` (`vinext-cloudflare deploy`) with `NEXT_PUBLIC_API_URL=https://api.islasource.shop` and `NEXT_PUBLIC_SITE_URL=https://islasource.shop`.

Required GitHub Actions repository secret: `CLOUDFLARE_API_TOKEN` (optional repository variable: `CLOUDFLARE_ACCOUNT_ID`).

## Asset Attribution

Local bundled fonts and starter photography licenses are documented in `public/ASSET-CREDITS.md` and `public/fonts/`.
