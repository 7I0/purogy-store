# Purogy Checkout App

Two Checkout UI Extensions:

1. `purchase.checkout.block.render` — free-shipping progress banner inside the checkout (mirrors the cart drawer).
2. `purchase.thank-you.block.render` — last-chance dishwasher tab upsell on the thank-you page.

## Deploy

```bash
cd checkout-app
npm install
npx shopify app dev      # local testing on a dev preview store
npx shopify app deploy   # push to your live Purogy app version
```

`shopify app deploy` requires you to be logged in (`shopify auth login`) **and** the Dev Dashboard app `Purogy` (`client_id 662a772b8f39ea82cfe1ded4a99fdf09`) must already be installed on `purogy.co`.

## Configuration knobs

- Free-shipping threshold lives in `extensions/purogy-shipping-banner/src/Checkout.tsx` (`THRESHOLD = 50_00`).
- Currency in the same file (`CURRENCY = 'CAD'`).

Keep these in sync with `theme/config/settings_data.json -> free_shipping_threshold`.
