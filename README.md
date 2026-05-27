# Purogy

Workspace for the [purogy.co](https://purogy.co) Shopify store.

## What's connected

| Surface | How | Auth |
| --- | --- | --- |
| **Storefront MCP** (catalog/cart/policy reads) | `https://purogy.co/api/mcp` | None — built into every Shopify store |
| **Admin MCP** (products, orders, inventory, customers, metafields) | [`shopify-mcp`](https://www.npmjs.com/package/shopify-mcp) wired via `.cursor/mcp.json` | Admin API token from a custom app (see `.env.example`) |
| **Theme code** | [Shopify CLI](https://shopify.dev/docs/api/shopify-cli) (`npx shopify theme …`) | Browser OAuth on first run |

## Layout

```
.
├── .cursor/mcp.json   # MCP server config for this project
├── .env.example       # Copy → .env, fill in secrets (gitignored)
├── theme/             # Live theme pulled from purogy.co
└── scripts/           # Small admin scripts (audits, bulk edits, etc.)
```

## Daily commands

```bash
# Pull the live theme into ./theme
npx shopify theme pull --store purogy.co --path theme

# Run a local theme preview against the live store data
npx shopify theme dev --store purogy.co --path theme

# Push theme changes back (use --unpublished first if testing!)
npx shopify theme push --store purogy.co --path theme --unpublished
```
