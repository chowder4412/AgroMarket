import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.DATABASE_URL ??= "postgresql://postgres:postgres@127.0.0.1:5432/postgres";
process.env.CLERK_PUBLISHABLE_KEY ??= "pk_test_dGVzdC5jbGVyay5hY2NvdW50cy5kZXYk";
process.env.CLERK_SECRET_KEY ??= "sk_test_integration_placeholder";
process.env.PAYSTACK_SECRET_KEY ??= "sk_test_integration_paystack_secret";
process.env.PAYSTACK_PUBLIC_KEY ??= "pk_test_integration_paystack_public";

const { default: app } = await import("../dist/handler.mjs");

let server;
let baseUrl = "";

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("sets security headers and hides x-powered-by", async () => {
  const res = await fetch(`${baseUrl}/api/payments/methods`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-powered-by"), null);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  const body = await res.json();
  assert.equal(body.paystackAvailable, true);
});

test("protects authenticated and role-gated endpoints with 401 when signed out", async () => {
  const routes = [
    ["GET", "/api/cart"],
    ["GET", "/api/orders"],
    ["GET", "/api/seller/products"],
    ["GET", "/api/admin/dashboard"],
    ["DELETE", "/api/products/1"],
    ["POST", "/api/seller/uploads/product-image"],
  ];

  for (const [method, path] of routes) {
    const res = await fetch(`${baseUrl}${path}`, { method });
    assert.equal(res.status, 401, `${method} ${path} should return 401`);
  }
});

test("rejects Paystack webhook with missing or invalid signature", async () => {
  const res = await fetch(`${baseUrl}/api/payments/paystack/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-paystack-signature": "invalid-signature",
    },
    body: JSON.stringify({ event: "charge.success", data: { id: 1, reference: "AMPS-1" } }),
  });
  assert.equal(res.status, 401);
});

test("cron expiry endpoint returns 503 without CRON_SECRET and 401 with wrong secret", async () => {
  delete process.env.CRON_SECRET;
  const unconfigured = await fetch(`${baseUrl}/api/internal/payments/expire`);
  assert.equal(unconfigured.status, 503);

  process.env.CRON_SECRET = "test-cron-secret-value";
  const unauthorized = await fetch(`${baseUrl}/api/internal/payments/expire`, {
    headers: { Authorization: "Bearer wrong-secret" },
  });
  assert.equal(unauthorized.status, 401);
  delete process.env.CRON_SECRET;
});

test("validates query params on paginated endpoints and returns 400 on invalid limit", async () => {
  const res = await fetch(`${baseUrl}/api/products?limit=999`);
  assert.equal(res.status, 400);
});
