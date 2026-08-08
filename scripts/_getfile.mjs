import { gql } from './lib/shopify.mjs';
const Q = `query($id: ID!, $names: [String!]) { theme(id: $id) { files(filenames: $names, first: 5) { nodes { filename body { ... on OnlineStoreThemeFileBodyText { content } } } } } }`;
const d = await gql(Q, { id: 'gid://shopify/OnlineStoreTheme/154781646902', names: process.argv.slice(2) });
for (const n of d.theme.files.nodes) {
  const c = n.body.content || '';
  const i = c.indexOf('hol-cta-1');
  console.log(n.filename, 'len', c.length);
  if (i >= 0) console.log(c.slice(i - 10, i + 260));
}
