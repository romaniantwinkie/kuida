// Run: node --test tests/billing-core.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mapStripeStatus, stripeForm, subscriptionFields, validStripeSignature } from "../src/server/billing-core.ts";

test("Stripe statuses map to ours", () => {
  assert.equal(mapStripeStatus("trialing"), "trialing");
  assert.equal(mapStripeStatus("unpaid"), "past_due");
  assert.equal(mapStripeStatus("incomplete_expired"), "canceled");
  assert.equal(mapStripeStatus("incomplete"), "none");
});

test("webhook signatures", () => {
  const secret = "whsec_test", body = '{"id":"evt_1"}', t = 1_700_000_000;
  const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  assert.equal(validStripeSignature(`t=${t},v1=${v1}`, body, secret, t + 10), true);
  assert.equal(validStripeSignature(`t=${t},v1=deadbeef,v1=${v1}`, body, secret, t), true);
  assert.equal(validStripeSignature(`t=${t},v1=${v1}`, body + " ", secret, t), false);
  assert.equal(validStripeSignature(`t=${t},v1=${v1}`, body, secret, t + 301), false);
  assert.equal(validStripeSignature(null, body, secret, t), false);
});

test("form encoding nests like Stripe expects", () => {
  assert.equal(stripeForm({ mode: "subscription", line_items: [{ price: "price_1", quantity: 1 }], subscription_data: { metadata: { agency_id: "a b" }, trial_period_days: 180 } }),
    "mode=subscription&line_items%5B0%5D%5Bprice%5D=price_1&line_items%5B0%5D%5Bquantity%5D=1&subscription_data%5Bmetadata%5D%5Bagency_id%5D=a%20b&subscription_data%5Btrial_period_days%5D=180");
});

test("period end is read from the item on newer API versions", () => {
  const f = subscriptionFields({ status: "trialing", trial_end: 1_800_000_000, items: { data: [{ current_period_end: 1_800_000_000, price: { id: "price_pro" } }] }, metadata: { agency_id: "x" } });
  assert.equal(f.currentPeriodEnd?.getTime(), 1_800_000_000_000);
  assert.equal(f.priceId, "price_pro");
  assert.equal(f.agencyId, "x");
});
