// Name the bundle tiers after the offer rather than the bottle count, e.g.
// "Buy 2 Get 1 Free Gift" instead of "3 Bottles".
//   node scripts/08-bundle-offer-names.mjs
import { gql } from './lib/shopify.mjs';

const PRODUCT_ID = 'gid://shopify/Product/9036654477366';
const OPTION_ID = 'gid://shopify/ProductOption/11446405660726';

const optionValues = [
  { id: 'gid://shopify/ProductOptionValue/6461941612598', name: 'Buy One' },
  { id: 'gid://shopify/ProductOptionValue/6461941645366', name: 'Buy 2 Get 1 Free Gift' },
  { id: 'gid://shopify/ProductOptionValue/6461941678134', name: 'Buy 3 Get 2 Free Gifts' },
];

const OPTION_UPDATE = `
  mutation OptionUpdate($productId: ID!, $option: OptionUpdateInput!, $values: [OptionValueUpdateInput!]) {
    productOptionUpdate(productId: $productId, option: $option, optionValuesToUpdate: $values) {
      product { options { name optionValues { id name } } }
      userErrors { field message }
    }
  }
`;

const res = await gql(OPTION_UPDATE, {
  productId: PRODUCT_ID,
  option: { id: OPTION_ID },
  values: optionValues,
});
const errors = res.productOptionUpdate.userErrors;
if (errors.length) {
  console.error('productOptionUpdate failed:', JSON.stringify(errors, null, 1));
  process.exit(1);
}
console.log(JSON.stringify(res.productOptionUpdate.product.options[0].optionValues, null, 1));
