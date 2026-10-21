#!/usr/bin/env node
/**
 * VELORA storefront-management end-to-end smoke test.
 *
 * Verifies the whole admin-managed storefront loop against a LIVE deploy:
 *   1. settings persist and drive pricing (shipping price edit shows up in
 *      the public checkout shipping methods immediately),
 *   2. payment methods are configurable (bank + COD appear in the public
 *      checkout payment-methods exactly as configured),
 *   3. a COD order places with the configured fee and can move straight to
 *      PROCESSING (no online payment step),
 *   4. a bank order places as AWAITING_VERIFICATION, accepts a proof
 *      upload (which does NOT pay it), and only an admin approval marks
 *      it PAID,
 *   5. CMS pages + homepage sections round-trip through the public API,
 *   6. public settings never leak payment/email internals.
 * All changes are reverted at the end; test orders are cancelled.
 *
 * Usage:
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run smoke:storefront
 * Optional: CUSTOMER_EMAIL / CUSTOMER_PASSWORD (seeded demo customer),
 * VELORA_API_URL, VELORA_WEB_URL.
 */

const API = (process.env.VELORA_API_URL ?? "https://api.velora.fabwaseem.com/api/v1").replace(/\/$/, "");
const WEB = (process.env.VELORA_WEB_URL ?? "https://velora.fabwaseem.com").replace(/\/$/, "");
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const CUSTOMER_EMAIL = process.env.CUSTOMER_EMAIL ?? "amara.shah@example.com";
const CUSTOMER_PASSWORD = process.env.CUSTOMER_PASSWORD ?? "Velora-Demo-Dev-1";

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("ADMIN_EMAIL and ADMIN_PASSWORD env vars are required.");
  process.exit(2);
}

let failures = 0;
function check(label, condition, extra = "") {
  if (condition) {
    console.log(`  PASS  ${label}`);
  } else {
    failures++;
    console.error(`  FAIL  ${label} ${extra}`);
  }
}

function makeClient() {
  let cookie = "";
  async function call(path, { method = "GET", body, headers = {}, raw = false } = {}) {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Origin: WEB,
        ...(raw ? {} : { "Content-Type": "application/json" }),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: res.status, json, text, headers: res.headers };
  }
  async function signIn(email, password) {
    const res = await call("/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
    return res;
  }
  return { call, signIn };
}

const admin = makeClient();
const customer = makeClient();

console.log(`Storefront smoke against ${API}`);

/* 1 ── sessions */
{
  const a = await admin.signIn(ADMIN_EMAIL, ADMIN_PASSWORD);
  check("admin sign-in", a.status === 200 && a.json?.user?.role === "ADMIN", `got ${a.status}`);
  const c = await customer.signIn(CUSTOMER_EMAIL, CUSTOMER_PASSWORD);
  check("customer sign-in", c.status === 200, `got ${c.status}`);
}

/* 2 ── settings read + public hygiene */
let originalSettings;
{
  const res = await admin.call("/admin/settings");
  check("GET /admin/settings 200", res.status === 200, `got ${res.status}`);
  originalSettings = res.json;
  check("settings include payments config", Boolean(res.json?.payments?.bank && res.json?.payments?.cod));
  const pub = await fetch(`${API}/storefront/settings`, { headers: { Origin: WEB } }).then((r) => r.json());
  check("public settings hide payments", !("payments" in pub));
  check("public settings hide email config", !("email" in pub));
  check("public settings expose announcements", Array.isArray(pub.announcements));
}

/* 3 ── shipping price edit drives checkout */
let standardMethod;
{
  const list = await admin.call("/admin/shipping-methods");
  check("admin shipping methods list", list.status === 200 && Array.isArray(list.json));
  standardMethod = list.json.find((m) => m.code === "standard");
  check("standard method exists", Boolean(standardMethod));
  const bumped = standardMethod.priceCents + 111;
  const upd = await admin.call(`/admin/shipping-methods/${standardMethod.id}`, {
    method: "PATCH",
    body: { ...standardMethod, priceCents: bumped },
  });
  check("shipping price update", upd.status === 200 && upd.json.priceCents === bumped);
  const pub = await fetch(`${API}/checkout/shipping-methods`).then((r) => r.json());
  const pubStandard = pub.find((m) => m.code === "standard");
  check("public shipping reflects new price", pubStandard?.priceCents === bumped, `got ${pubStandard?.priceCents}`);
}

/* 4 ── configure payments: bank on, COD fee $5 */
{
  const payments = {
    ...originalSettings.payments,
    bank: {
      enabled: true,
      bankName: "Smoke Test Bank",
      accountTitle: "VELORA Smoke",
      accountNumber: "SMK-123456",
      iban: "PK00SMOK123456",
      instructions: "Transfer then upload proof.",
      referenceHint: "Use your order number.",
      requireProof: true,
    },
    cod: { ...originalSettings.payments.cod, enabled: true, feeCents: 500 },
  };
  const res = await admin.call("/admin/settings", { method: "PUT", body: { payments } });
  check("payments settings save", res.status === 200, `got ${res.status}`);
  const methods = await fetch(`${API}/checkout/payment-methods`).then((r) => r.json());
  const kinds = methods.methods.map((m) => m.kind);
  check("checkout lists bank", kinds.includes("bank"));
  check("checkout lists cod with $5 fee", methods.methods.find((m) => m.kind === "cod")?.cod?.feeCents === 500);
  check(
    "checkout exposes bank account for transfer",
    methods.methods.find((m) => m.kind === "bank")?.bank?.accountNumber === "SMK-123456",
  );
}

/* helpers to place an order as the customer */
async function freshCartItem() {
  const products = await fetch(`${API}/catalog/products?limit=1`).then((r) => r.json());
  const slug = products.items[0].slug;
  const detail = await fetch(`${API}/catalog/products/${slug}`).then((r) => r.json());
  const variant = detail.variants.find((v) => v.stock > 3) ?? detail.variants[0];
  // empty the cart first for a clean totals check
  const cart = await customer.call("/cart");
  for (const item of cart.json?.items ?? []) {
    await customer.call(`/cart/items/${item.id}`, { method: "DELETE" });
  }
  const added = await customer.call("/cart/items", {
    method: "POST",
    body: { variantId: variant.id, qty: 1 },
  });
  return { added, unitPrice: variant.priceCents ?? detail.priceCents };
}

const address = {
  fullName: "Smoke Tester",
  line1: "1 Test Street",
  city: "Lahore",
  state: "Punjab",
  zip: "54000",
  country: "Pakistan",
  phone: "+920000000000",
};

async function placeOrder(paymentMethod, extra = {}) {
  const res = await customer.call("/checkout", {
    method: "POST",
    headers: { "Idempotency-Key": `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
    body: {
      shippingAddress: address,
      shippingMethodCode: "standard",
      paymentMethod,
      ...extra,
    },
  });
  return res;
}

/* 5 ── COD order: fee applied, direct PROCESSING transition */
let codOrderNumber;
{
  await freshCartItem();
  const res = await placeOrder("cod");
  check("COD checkout 201", res.status === 201, `got ${res.status}: ${res.text.slice(0, 160)}`);
  codOrderNumber = res.json?.orderNumber;
  check("COD order pending payment", res.json?.status === "PENDING_PAYMENT");
  check("COD order method recorded", res.json?.paymentMethod === "cod");
  check("COD fee on order", res.json?.codFeeCents === 500, `got ${res.json?.codFeeCents}`);
  const move = await admin.call(`/admin/orders/${codOrderNumber}/transition`, {
    method: "POST",
    body: { status: "PROCESSING" },
  });
  check(
    "COD order moves PENDING_PAYMENT → PROCESSING",
    move.status === 200 || move.status === 201,
    `got ${move.status}: ${move.text.slice(0, 140)}`,
  );
}

/* 6 ── Bank order: proof does not pay; approval does */
let bankOrderNumber;
{
  await freshCartItem();
  const res = await placeOrder("bank", { paymentReference: "SMOKE-REF-1" });
  check("bank checkout 201", res.status === 201, `got ${res.status}: ${res.text.slice(0, 160)}`);
  bankOrderNumber = res.json?.orderNumber;
  check("bank order awaits verification", res.json?.paymentStatus === "AWAITING_VERIFICATION");
  check("bank order not paid", res.json?.status === "PENDING_PAYMENT");

  // approval must fail before proof (requireProof is on)
  const early = await admin.call(`/admin/orders/${bankOrderNumber}/payment/approve`, {
    method: "POST",
    body: {},
  });
  check("approve blocked before proof upload", early.status === 400, `got ${early.status}`);

  // upload a 1x1 PNG proof
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
    "base64",
  );
  const form = new FormData();
  form.append("file", new Blob([png], { type: "image/png" }), "proof.png");
  const upload = await customer.call(`/orders/${bankOrderNumber}/payment-proof`, {
    method: "POST",
    body: form,
    raw: true,
  });
  check("proof upload accepted", upload.status === 200 || upload.status === 201, `got ${upload.status}: ${upload.text.slice(0, 140)}`);

  const after = await admin.call(`/admin/orders/${bankOrderNumber}`);
  check("proof visible to admin", after.json?.paymentSummary?.proofUploaded === true);
  check(
    "order STILL unpaid after proof upload",
    after.json?.status === "PENDING_PAYMENT" && after.json?.paymentStatus !== "SUCCEEDED",
  );

  const approve = await admin.call(`/admin/orders/${bankOrderNumber}/payment/approve`, {
    method: "POST",
    body: { note: "Verified in Smoke Test Bank" },
  });
  check("admin approval succeeds", approve.status === 200 || approve.status === 201, `got ${approve.status}: ${approve.text.slice(0, 140)}`);
  const paid = await admin.call(`/admin/orders/${bankOrderNumber}`);
  check("order PAID after approval", paid.json?.status === "PAID", `got ${paid.json?.status}`);
  check("payment SUCCEEDED after approval", paid.json?.paymentStatus === "SUCCEEDED");
}

/* 7 ── CMS round-trip */
{
  const slug = `smoke-page-${Date.now().toString(36)}`;
  const up = await admin.call("/admin/content-pages", {
    method: "PUT",
    body: { slug, title: "Smoke Page", body: "Hello from the smoke test.", published: true },
  });
  check("CMS page upsert", up.status === 200 || up.status === 201, `got ${up.status}`);
  const pub = await fetch(`${API}/storefront/pages/${slug}`);
  check("CMS page public", pub.status === 200);
  const del = await admin.call(`/admin/content-pages/${slug}`, { method: "DELETE" });
  check("CMS page delete", del.status === 200);
  const gone = await fetch(`${API}/storefront/pages/${slug}`);
  check("CMS page 404 after delete", gone.status === 404);

  const home = await fetch(`${API}/storefront/home-sections`).then((r) => r.json());
  check("home sections seeded + public", Array.isArray(home) && home.length >= 5, `got ${home?.length}`);
  const created = await admin.call("/admin/home-sections", {
    method: "POST",
    body: { type: "custom", title: "Smoke section", config: { title: "Smoke", body: "Hi" }, enabled: true },
  });
  check("custom section create", created.status === 200 || created.status === 201, `got ${created.status}`);
  if (created.json?.id) {
    const pubHome = await fetch(`${API}/storefront/home-sections`).then((r) => r.json());
    check(
      "custom section live on homepage feed",
      pubHome.some((s) => s.id === created.json.id),
    );
    await admin.call(`/admin/home-sections/${created.json.id}`, { method: "DELETE" });
  }
}

/* 8 ── cleanup: cancel orders, restore settings + shipping price */
{
  for (const num of [codOrderNumber, bankOrderNumber]) {
    if (!num) continue;
    await admin.call(`/admin/orders/${num}/transition`, {
      method: "POST",
      body: { status: "CANCELLED" },
    });
  }
  if (standardMethod) {
    await admin.call(`/admin/shipping-methods/${standardMethod.id}`, {
      method: "PATCH",
      body: standardMethod,
    });
  }
  await admin.call("/admin/settings", {
    method: "PUT",
    body: { payments: originalSettings.payments },
  });
  const pub = await fetch(`${API}/checkout/shipping-methods`).then((r) => r.json());
  check(
    "shipping price restored",
    pub.find((m) => m.code === "standard")?.priceCents === standardMethod.priceCents,
  );
  const methods = await fetch(`${API}/checkout/payment-methods`).then((r) => r.json());
  check(
    "payment methods restored (bank off)",
    !methods.methods.some((m) => m.kind === "bank"),
  );
}

console.log(failures === 0 ? "\nSTOREFRONT SMOKE: ALL PASS" : `\nSTOREFRONT SMOKE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
