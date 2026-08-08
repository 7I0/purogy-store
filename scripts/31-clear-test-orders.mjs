/**
 * Cleans up after the store's pre-launch test orders.
 *
 * The orders themselves cannot be removed. #1002 and the four ORD-5100x gift
 * card orders all went through Shopify Checkout, and `orderDelete` answers
 * "Cannot delete orders brokered by Shopify" for every one of them; the admin's
 * own action menu offers no Delete either. So the reporting artefact they leave
 * behind — a refund booked on the day it was issued against a sale booked
 * months earlier, which reads as negative total sales on that single day — is
 * permanent and cannot be re-dated. Over any range that contains both the sale
 * and the refund it nets out (all of 2026: gross 241.54, returns -221.34,
 * total 0.48).
 *
 * What can be cleaned up is the store credit. The June 5 partial refund on
 * #1002 was issued to Shopify Store Credit rather than back to the payment
 * method, which left $10 spendable at checkout by a test customer. That is a
 * real liability, not a reporting quirk.
 *
 * Run once, 2026-07-28. Safe to re-run: it no-ops on a zero balance.
 */
import { gql } from './lib/shopify.mjs';

const CREDIT_ACCOUNT = 'gid://shopify/StoreCreditAccount/1435500598';

const BALANCE = `
  query Balance($id: ID!) {
    storeCreditAccount(id: $id) { balance { amount currencyCode } }
  }`;

const DEBIT = `
  mutation Debit($id: ID!, $debitInput: StoreCreditAccountDebitInput!) {
    storeCreditAccountDebit(id: $id, debitInput: $debitInput) {
      storeCreditAccountTransaction {
        account { balance { amount currencyCode } }
      }
      userErrors { field message }
    }
  }`;

const { storeCreditAccount } = await gql(BALANCE, { id: CREDIT_ACCOUNT });
const balance = storeCreditAccount && storeCreditAccount.balance;

if (!balance || Number(balance.amount) <= 0) {
  console.log('store credit: nothing to revoke');
} else {
  const res = await gql(DEBIT, {
    id: CREDIT_ACCOUNT,
    debitInput: {
      debitAmount: { amount: balance.amount, currencyCode: balance.currencyCode },
    },
  });
  const after = res.storeCreditAccountDebit.storeCreditAccountTransaction.account.balance;
  console.log(
    `store credit: revoked ${balance.amount} ${balance.currencyCode}, now ${after.amount} ${after.currencyCode}`
  );
}
