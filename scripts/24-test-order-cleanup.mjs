// Undo the funnel test: cancel and delete the gift-card test orders, restock
// their inventory, and disable the gift card so the balance cannot be spent.
//
// Cancel restores inventory and refunds the gift card; delete removes the order
// from reports so the test does not sit inside real revenue numbers. Shopify
// refuses to delete some orders (anything a payment gateway touched), so a
// failed delete is reported rather than treated as fatal — a cancelled order is
// already excluded from sales reporting.
//
// Usage: node scripts/24-test-order-cleanup.mjs <orderGid> [orderGid...] [--gift-card <gid>]

import { gql } from './lib/shopify.mjs';

const args = process.argv.slice(2);
const orderIds = [];
let giftCardId = null;

for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--gift-card') {
    giftCardId = args[i + 1];
    i += 1;
  } else {
    orderIds.push(args[i]);
  }
}

if (!orderIds.length && !giftCardId) {
  console.error('Pass at least one order gid, and optionally --gift-card <gid>');
  process.exit(1);
}

const CANCEL = `
  mutation CancelTestOrder($id: ID!) {
    orderCancel(
      orderId: $id
      reason: OTHER
      refund: true
      restock: true
      staffNote: "Meta pixel funnel test"
      notifyCustomer: false
    ) {
      job { id }
      orderCancelUserErrors { field message }
    }
  }
`;

const DELETE = `
  mutation DeleteTestOrder($id: ID!) {
    orderDelete(orderId: $id) {
      deletedId
      userErrors { field message }
    }
  }
`;

for (const id of orderIds) {
  try {
    await gql(CANCEL, { id });
    console.log('cancelled', id);
  } catch (err) {
    console.log('cancel failed', id, String(err.message).slice(0, 300));
  }

  // Cancellation runs as a job, so the order needs a moment before it will delete.
  await new Promise((r) => setTimeout(r, 4000));

  try {
    const res = await gql(DELETE, { id });
    console.log('deleted', res.orderDelete.deletedId);
  } catch (err) {
    console.log('delete refused (cancelled is enough)', String(err.message).slice(0, 300));
  }
}

if (giftCardId) {
  const DISABLE = `
    mutation DisableTestCard($id: ID!) {
      giftCardDeactivate(id: $id) {
        giftCard { id enabled balance { amount currencyCode } }
        userErrors { field message }
      }
    }
  `;
  const res = await gql(DISABLE, { id: giftCardId });
  const card = res.giftCardDeactivate.giftCard;
  console.log('gift card disabled:', card.id, 'enabled =', card.enabled, 'balance', card.balance.amount);
}
