import {
  reactExtension,
  Banner,
  BlockStack,
  Text,
  useApi,
  useCartLines,
  useTotalAmount,
} from '@shopify/ui-extensions-react/checkout';

const THRESHOLD = 50_00; // $50 CAD in cents
const CURRENCY = 'CAD';

export default reactExtension('purchase.checkout.block.render', () => <PurogyCheckoutBanner />);

function PurogyCheckoutBanner() {
  const { i18n } = useApi();
  const total = useTotalAmount();
  const lines = useCartLines();

  if (!total || lines.length === 0) return null;

  const subtotalCents = Math.round((total.amount ?? 0) * 100);
  const remaining = Math.max(0, THRESHOLD - subtotalCents);

  if (remaining === 0) {
    return (
      <Banner status="success" title="Free shipping unlocked">
        <Text>Your order qualifies for free Canadian shipping. Sit back, we ship in 1–3 business days.</Text>
      </Banner>
    );
  }

  return (
    <Banner status="info" title={`You're ${i18n.formatCurrency(remaining / 100, { currency: CURRENCY })} away from free shipping`}>
      <BlockStack spacing="tight">
        <Text>Add another Purogy pack to your cart and shipping is on us.</Text>
      </BlockStack>
    </Banner>
  );
}
