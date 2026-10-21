#!/usr/bin/env node
/**
 * VELORA admin end-to-end smoke test.
 *
 * Exercises the full admin product lifecycle against a LIVE deployment and
 * asserts the behaviours that once regressed:
 *   1. an admin edit is visible in the public catalog API immediately,
 *   2. the storefront product page is NOT statically stale (regression:
 *      pages were baked at build time, so edits never showed),
 *   3. a deleted product vanishes from the default admin list + storefront,
 *      remains restorable under status=inactive, and can be destroyed with
 *      ?permanent=true.
 * Also sanity-checks stats/orders/customers/reviews/audit + a coupon cycle.
 *
 * Usage:
 *   ADMIN_EMAIL=admin@velora.test ADMIN_PASSWORD=... npm run smoke:admin
 * Optional: VELORA_API_URL, VELORA_WEB_URL override the targets.
 */

const API = (process.env.VELORA_API_URL ?? "https://api.velora.fabwaseem.com/api/v1").replace(/\/$/, "");
const WEB = (process.env.VELORA_WEB_URL ?? "https://velora.fabwaseem.com").replace(/\/$/, "");
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error("ADMIN_EMAIL and ADMIN_PASSWORD env vars are required.");
  process.exit(2);
}

let cookie = "";
let failures = 0;

function check(label, condition, extra = "") {
  if (condition) {
    console.log(`  PASS  ${label}`);
  } else {
    failures++;
    console.error(`  FAIL  ${label} ${extra}`);
  }
}

async function call(base, path, { method = "GET", body, auth = true } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      // Node fetch sends `Origin: null`, which the auth origin check
      // rejects — present the storefront origin like a real browser.
      ...(base === API ? { Origin: WEB } : {}),
      ...(auth && cookie ? { Cookie: cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* HTML pages */
  }
  return { status: res.status, json, text, headers: res.headers };
}

const slug = `smoke-probe-${Date.now().toString(36)}`;

console.log(`Admin smoke against ${API} / ${WEB}`);

/* 1 ── sign in */
{
  const res = await call(API, "/auth/sign-in/email", {
    method: "POST",
    body: { email: EMAIL, password: PASSWORD },
    auth: false,
  });
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  check("sign-in returns 200", res.status === 200, `got ${res.status}`);
  check("session user is ADMIN", res.json?.user?.role === "ADMIN");
  check("session cookie issued", cookie.length > 0);
}

/* 2 ── stats + read surfaces */
for (const path of [
  "/admin/stats",
  "/admin/orders?limit=1",
  "/admin/customers?limit=1",
  "/admin/reviews?limit=1",
  "/admin/audit-log?limit=1",
  "/admin/inventory/low-stock",
]) {
  const res = await call(API, path);
  check(`GET ${path} → 200`, res.status === 200, `got ${res.status}`);
}

/* 3 ── product lifecycle */
let productId = null;
{
  const created = await call(API, "/admin/products", {
    method: "POST",
    body: {
      slug,
      name: "Smoke Probe v1",
      brandLine: "SMOKE",
      description: "throwaway smoke product",
      categorySlug: "women",
      priceCents: 11111,
      variants: [
        {
          size: "M",
          colorName: "Black",
          colorHex: "#111111",
          sku: `SMOKE-${slug}`,
          priceCents: 11111,
          stock: 3,
        },
      ],
    },
  });
  check("create product → 201", created.status === 201, `got ${created.status}`);
  productId = created.json?.id;

  const pub = await call(API, `/catalog/products/${slug}`, { auth: false });
  check("public catalog shows v1", pub.json?.name === "Smoke Probe v1");

  const patched = await call(API, `/admin/products/${productId}`, {
    method: "PATCH",
    body: { name: "Smoke Probe v2" },
  });
  check("PATCH → 200", patched.status === 200, `got ${patched.status}`);

  const pub2 = await call(API, `/catalog/products/${slug}`, { auth: false });
  check("public catalog reflects edit immediately", pub2.json?.name === "Smoke Probe v2");

  /* storefront page must not serve a statically baked copy */
  const page1 = await call(WEB, `/product/${slug}`, { auth: false });
  check("storefront page renders v2", page1.text.includes("Smoke Probe v2"));
  await call(API, `/admin/products/${productId}`, {
    method: "PATCH",
    body: { name: "Smoke Probe v3" },
  });
  const page2 = await call(WEB, `/product/${slug}`, { auth: false });
  check(
    "storefront page reflects second edit (no static staleness)",
    page2.text.includes("Smoke Probe v3"),
  );

  /* soft delete semantics */
  const del = await call(API, `/admin/products/${productId}`, { method: "DELETE" });
  check("DELETE → 200 soft", del.status === 200 && del.json?.active === false);

  const defaultList = await call(API, `/admin/products?q=${slug}`);
  check("default admin list excludes deleted product", defaultList.json?.total === 0);
  const inactiveList = await call(API, `/admin/products?q=${slug}&status=inactive`);
  check("inactive list shows it for restore", inactiveList.json?.total === 1);
  check(
    "inactive list item exposes active=false",
    inactiveList.json?.items?.[0]?.active === false,
  );
  const pubGone = await call(API, `/catalog/products/${slug}`, { auth: false });
  check("public catalog 404s after delete", pubGone.status === 404);
  const pageGone = await call(WEB, `/product/${slug}`, { auth: false });
  check("storefront page 404s after delete", pageGone.status === 404);

  /* permanent delete */
  const perm = await call(API, `/admin/products/${productId}?permanent=true`, {
    method: "DELETE",
  });
  check("permanent DELETE → 200", perm.status === 200 && perm.json?.deleted === true);
  const allList = await call(API, `/admin/products?q=${slug}&status=all`);
  check("product gone everywhere after permanent delete", allList.json?.total === 0);
}

/* 4 ── coupon cycle */
{
  const code = `SMOKE${Date.now().toString(36).toUpperCase()}`.slice(0, 20);
  const created = await call(API, "/admin/promotions", {
    method: "POST",
    body: { code, percentOff: 5, minSubtotalCents: 0, active: true },
  });
  check("create promotion → 201", created.status === 201, `got ${created.status}`);
  const id = created.json?.id;
  const off = await call(API, `/admin/promotions/${id}/active`, {
    method: "POST",
    body: { active: false },
  });
  check("promotion deactivates", off.json?.active === false);
  const removed = await call(API, `/admin/promotions/${id}`, { method: "DELETE" });
  check("promotion deletes", removed.status === 200 || removed.status === 204);
}

console.log(failures === 0 ? "\nSMOKE: ALL PASS" : `\nSMOKE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
