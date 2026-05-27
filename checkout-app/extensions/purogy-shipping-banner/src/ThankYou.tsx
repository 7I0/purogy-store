import {
  reactExtension,
  Banner,
  Button,
  BlockStack,
  Text,
  Heading,
  useApi,
  useOrder,
} from '@shopify/ui-extensions-react/checkout';

export default reactExtension('purchase.thank-you.block.render', () => <PurogyThankYou />);

function PurogyThankYou() {
  const { extension } = useApi();
  const order = useOrder();
  const orderHasDishwasher = (order?.lineItems ?? []).some((l) =>
    l.merchandise.product.handle.includes('dishwasher')
  );

  if (orderHasDishwasher) {
    return (
      <Banner status="success" title="Thanks for trying both!">
        <Text>Keep an eye on your inbox for laundry hacks and the occasional restock alert.</Text>
      </Banner>
    );
  }

  return (
    <Banner status="info" title="One more thing">
      <BlockStack spacing="base">
        <Heading level={3}>Dishwasher tabs for 30% off</Heading>
        <Text>Your kitchen deserves the same treatment. Add Purogy Dishwasher Tabs to your next order at launch-week pricing.</Text>
        <Button kind="primary" to="https://purogy.co/products/purogy-dishwasher-tabs?utm_source=postpurchase">
          Add for $20.99 CAD
        </Button>
      </BlockStack>
    </Banner>
  );
}
