// Vercel function: Open Food Facts product search and barcode lookup for the app.
// Same origin as the web app, so the browser needs no cross-site permission, and
// it works whether or not the user is signed in. Only the search term or barcode
// is sent to Open Food Facts; no user data.

const UA = "DAILY15/0.1 (fitness and food diary app; https://github.com/TomCarewSuperco/Daily-15)";
const FIELDS = "code,product_name,product_name_en,brands,nutriments,serving_quantity,serving_size,quantity,product_quantity,categories_tags";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };

async function get(url, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: ctrl.signal });
    return { status: res.status, text: await res.text() };
  } finally {
    clearTimeout(t);
  }
}

// Open Food Facts' old search (search.pl) is being retired and now mostly answers 503; its newer
// Search-a-licious service renamed its fields in late 2026 (countries_tags became countries), so the
// old filter got a 400. All routes are tried at once and the best answer wins: UK products from either
// service first, then any products, then an empty list. Statuses are logged for diagnosis.
const legacyUrl = (q) =>
  `https://world.openfoodfacts.org/cgi/search.pl?${new URLSearchParams({
    search_terms: q, search_simple: "1", action: "process", json: "1", page_size: "20",
    sort_by: "unique_scans_n", tagtype_0: "countries", tag_contains_0: "contains", tag_0: "united-kingdom", fields: FIELDS,
  })}`;
const salUrl = (q) => `https://search.openfoodfacts.org/search?${new URLSearchParams({ q, page_size: "20" })}`;

async function attempt(name, url, ms, pick) {
  try {
    const r = await get(url, ms);
    if (r.status !== 200) return { name, note: `${name} ${r.status}`, products: null };
    const products = pick(JSON.parse(r.text));
    return { name, note: `${name} 200 (${Array.isArray(products) ? products.length : "?"})`, products: Array.isArray(products) ? products : null };
  } catch (e) {
    return { name, note: `${name} ${e?.name ?? "error"}`, products: null };
  }
}

async function search(q) {
  const results = await Promise.all([
    attempt("search.pl", legacyUrl(q), 8000, (j) => j.products),
    attempt("search-a-licious uk", salUrl(`${q} countries:"en:united-kingdom"`), 8000, (j) => j.hits),
    attempt("search-a-licious", salUrl(q), 8000, (j) => j.hits),
  ]);
  const attempts = results.map((r) => r.note);
  const best = results.find((r) => r.products?.length) ?? results.find((r) => r.products);
  if (!best) return { products: null, source: undefined, attempts };
  // The newer search can return products without their nutrition. Fill those in from the product
  // endpoint, which is reliable, for the first few.
  const hasKcal = (p) => p && p.nutriments && (p.nutriments["energy-kcal_100g"] != null || p.nutriments["energy_100g"] != null);
  let products = best.products ?? [];
  if (products.length && !products.slice(0, 5).some(hasKcal)) {
    const codes = products.map((p) => String(p.code ?? p._id ?? "")).filter((c) => /^\d{8,14}$/.test(c)).slice(0, 8);
    const filled = await Promise.all(
      codes.map(async (c) => {
        try {
          const r = await get(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${FIELDS}`, 6000);
          return r.status === 200 ? JSON.parse(r.text).product ?? null : null;
        } catch {
          return null;
        }
      }),
    );
    const got = filled.filter(Boolean);
    attempts.push(`filled ${got.length} of ${codes.length} from product pages`);
    if (got.length) products = got;
  }
  if (products.length) attempts.push(`first keys: ${Object.keys(products[0]).slice(0, 12).join(",")}`);
  return { products, source: best.name, attempts };
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function GET(request) {
  const url = new URL(request.url);
  const code = (url.searchParams.get("code") ?? "").replace(/\D/g, "").slice(0, 14);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
  const headers = { ...cors, "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" };
  if (code) {
    if (code.length < 8) return Response.json({ product: null }, { headers });
    try {
      const r = await get(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, 9000);
      if (r.status === 404) return Response.json({ product: null }, { headers });
      if (r.status !== 200) return Response.json({ error: `upstream ${r.status}` }, { status: 502, headers: cors });
      const json = JSON.parse(r.text);
      return Response.json({ product: json.status === 1 ? json.product : null }, { headers });
    } catch (e) {
      return Response.json({ error: e?.name ?? "error" }, { status: 504, headers: cors });
    }
  }
  if (q.length < 2) return Response.json({ products: [] }, { headers });
  const result = await search(q);
  console.log(`search "${q}": ${result.attempts.join(", ")}`);
  if (!result.products) return Response.json({ error: "upstream", attempts: result.attempts }, { status: 502, headers: cors });
  return Response.json({ products: result.products }, { headers });
}
