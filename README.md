# Purogy

Workspace for the [purogy.co](https://purogy.co) Shopify store.

## Where things are

```
.
├── theme/                  Customized Dawn theme (ready to push)
│   ├── sections/           Custom Purogy sections (10 new + Dawn defaults)
│   ├── snippets/           Includes purogy-free-shipping-bar
│   ├── templates/
│   │   ├── index.json      Custom homepage layout
│   │   └── product.purogy.json   Custom PDP layout (apply to both SKUs)
│   ├── assets/             Purogy CSS, logo SVG, AI product mockups
│   └── config/             Brand palette + theme settings
├── checkout-app/           Shopify App with Checkout UI Extensions
│   └── extensions/
│       └── purogy-shipping-banner/   Free-shipping banner + thank-you upsell
├── scripts/                Admin API automation
│   ├── lib/shopify.mjs     Client-credentials auth + GraphQL helper
│   ├── 01-products.mjs     Creates Cleaners collection + 2 SKUs + uploads images
│   ├── 02-discounts-shipping.mjs   Buy-2 / Buy-3 quantity discounts
│   └── 03-publish-theme.mjs        Pushes ./theme/ as draft "Purogy 1.0"
├── .cursor/mcp.json        Cursor MCP config (storefront + admin + dev)
└── .env                    Local secrets (gitignored)
```

## Quickstart — the only thing you need to do

Once the Dev Dashboard app (`Purogy`, client ID `662a772b8f39ea82cfe1ded4a99fdf09`) is **installed on `purogy.co`**, run:

```bash
cd /Users/eugene/purogy
npm install            # if not already
npm run go             # = create products, then create discounts, then push theme
```

`npm run go` is idempotent and skips anything already created.

Then in Shopify admin:
- **Online Store → Themes → Purogy 1.0 → Actions → Publish** when you're happy with the preview
- **Online Store → Themes → Customize → Product templates → assign `product.purogy` to both SKUs**
- **Settings → Shipping → Canada zone → Add conditional rate: "Free shipping", min $50 CAD, Free** (Shopify doesn't expose this via API)
- **Settings → Payments → Activate Shopify Payments (or PayPal)**
- **Apps → Install: [Judge.me](https://apps.shopify.com/judgeme), [ReConvert](https://apps.shopify.com/reconvert), [Shopify Subscriptions](https://apps.shopify.com/shopify-subscriptions), [Shopify Forms](https://apps.shopify.com/shopify-forms)**
- **Settings → Apps → Disable password protection** when ready to launch

## Checkout extensions

```bash
cd checkout-app
npm install
npm run deploy
```

Same admin install prerequisite. Adds a free-shipping banner inside checkout and a dishwasher-tabs upsell on the thank-you page.

## What's already built

- **Brand palette** (`theme/config/settings_data.json`): light blue `#0EA5E9` primary, deep ink `#0F172A`, soft cream `#FAFAFA`, sunset `#F97316` for sale badges
- **Placeholder wordmark logo** (`theme/assets/purogy-logo.svg`) — swap in your final logo by uploading via theme editor or replacing this file
- **AI product mockups** — branded pouches for both SKUs + hero lifestyle shot, in `theme/assets/purogy-*.png`
- **10 custom theme sections** (announcement-countdown, hero-split, trust-strip, how-it-works, comparison-table, testimonials-carousel, faq-accordion, product-quantity-tiers, product-sticky-atc, frequently-bought-together)
- **Free-shipping progress bar** wired into Dawn's cart drawer (`snippets/purogy-free-shipping-bar.liquid`)
- **Checkout UI Extensions** for in-checkout free-shipping banner + thank-you page upsell
- **Product copy & SEO** for both SKUs (see `scripts/01-products.mjs`)
- **2 automatic quantity discounts**: Buy 2 save $5, Buy 3 save $15

## Daily commands

```bash
npm run theme:dev           # local preview against live store data
npm run theme:check         # validate Liquid + schemas
npm run theme:push:draft    # push current ./theme as a new draft
```

## Open dependencies

| What | Required for | How |
| --- | --- | --- |
| Install Purogy app on store | Phase 1, 5 (everything via Admin API) | Dev Dashboard → app Home → Install app → purogy.co |
| Shopify CLI browser OAuth | `theme:dev`, `theme:push` | runs automatically on first command |
| Shopify Payments activation | Real money checkout | Settings → Payments |
| Free-shipping shipping rate | Free-shipping CTA actually being free | Settings → Shipping → conditional rate $50 |
| Real logo | Replace placeholder wordmark | Upload via theme editor or replace `theme/assets/purogy-logo.svg` |
| Real product photos | Replace AI mockups | Upload via Admin → Product → Media |
