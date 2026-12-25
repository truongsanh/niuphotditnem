// /api/shop — đọc trực tiếp gian hàng Shopee Affiliate (collshp.com/noron_store) để web hiện sản phẩm mới gần như tức thì.
// Kết quả được lưu đệm 2 phút để không gọi Shopee quá nhiều. Robot GitHub vẫn chạy định kỳ để lưu hẳn vào data.json và báo Telegram.
const STORE = "noron_store";
const AFF_META = { affiliateId: "17398410260", userId: "54839841" };
const API = "https://collshp.com/api/v3/gql/graphql?q=StorefrontProductListQuery";
const QUERY = `query StorefrontProductListQuery($urlSuffix: String, $keyword: String, $sortType: SortType, $groupId: Long, $linkId: Long, $page: LinktreelandingpagePaginationInput, $listType: MyCollectionListType, $affiliateMeta: AffiliateMetaInput, $buyerId: Long, $uuId: String, $deviceId: String, $cid: String, $language: String) {
  storefrontProductList(urlSuffix: $urlSuffix, keyword: $keyword, sortType: $sortType, groupId: $groupId, linkId: $linkId, page: $page, listType: $listType, affiliateMeta: $affiliateMeta, buyerId: $buyerId, uuId: $uuId, deviceId: $deviceId, cid: $cid, language: $language) {
    itemList { link linkName itemId }
    pagination { offset limit hasMore totalCount }
  }
}`;
const TTL = 120, TTL_LOI = 3600;   // bị Shopee chặn thì nghỉ 1 giờ mới hỏi lại (không để mỗi lượt khách là một lượt gọi)

async function readStore() {
  const uuId = crypto.randomUUID(), items = [], seen = new Set();
  let total = 0;
  for (let off = 0; off < 1000; off += 20) {
    const r = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json;charset=utf-8", "accept": "application/json, text/plain, */*",
        "origin": "https://collshp.com", "referer": `https://collshp.com/${STORE}?view=storefront`,
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" },
      body: JSON.stringify({ operationName: "StorefrontProductListQuery", query: QUERY, variables: {
        urlSuffix: STORE, affiliateMeta: AFF_META, cid: "vn", language: "vi", uuId, deviceId: "",
        page: { offset: String(off), limit: "20" }, sortType: "ITEM_POPULAR" } })
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    const s = j?.data?.storefrontProductList;
    if (!s) throw new Error("no data");
    const L = s.itemList || [];
    if (!total) total = parseInt(s.pagination?.totalCount || "0", 10) || 0;
    let fresh = 0;
    for (const i of L) if (i.link && !seen.has(i.link)) { seen.add(i.link); items.push({ link: i.link, name: i.linkName || "", sid: String(i.itemId || "") }); fresh++; }
    if (!L.length || !fresh || (total && off + 20 >= total)) break;
  }
  return items;
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default, key = new Request(new URL("/api/shop?v=1", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const items = await readStore();
    const res = new Response(JSON.stringify({ items, at: new Date().toISOString() }), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${TTL}` } });
    waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    const res = new Response(JSON.stringify({ items: [], error: String(e).slice(0, 120), at: new Date().toISOString() }), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${TTL_LOI}` } });
    waitUntil(cache.put(key, res.clone()));
    return res;
  }
}
