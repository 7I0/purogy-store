// Ad-hoc Admin GraphQL runner: node scripts/q.mjs '<query>' '<json vars>'
import { gql } from './lib/shopify.mjs';

const query = process.argv[2];
const vars = process.argv[3] ? JSON.parse(process.argv[3]) : {};
if (!query) {
  console.error('usage: node scripts/q.mjs "<graphql>" [json-vars]');
  process.exit(1);
}
console.log(JSON.stringify(await gql(query, vars), null, 2));
