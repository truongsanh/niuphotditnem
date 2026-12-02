#!/usr/bin/env bash
# Gắn kho KV lưu dữ liệu nghiên cứu (khảo sát, thực nghiệm, đánh giá AI) vào wrangler.toml trước khi đăng web.
# Chưa có thì tự tạo. Khóa Cloudflare thiếu quyền KV thì chỉ cảnh báo – web vẫn đăng, trang khảo sát lưu tạm trên máy người dùng.
# Cần biến CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID; CF_KV_TOKEN (khóa Workers) dùng dự phòng. Chạy từ thư mục gốc repo.
set -u
T="niuphotditnem-research"
find_id() { npx --yes wrangler@4 kv namespace list 2>/dev/null | python3 -c "
import json,sys
try: L=json.load(sys.stdin)
except Exception: L=[]
print(next((x['id'] for x in L if x.get('title','').endswith('$T')),''))"; }
MAIN="${CLOUDFLARE_API_TOKEN:-}"; id=""
for TK in "$MAIN" ${CF_KV_TOKEN:-}; do   # thử khóa đăng web, rồi khóa KV riêng (CLOUDFLARE_KV_TOKEN) và khóa Workers
  [ -z "$TK" ] && continue
  export CLOUDFLARE_API_TOKEN="$TK"
  id=$(find_id)
  if [ -z "$id" ]; then npx --yes wrangler@4 kv namespace create "$T" >/dev/null 2>&1 || true; id=$(find_id); fi
  [ -n "$id" ] && break
done
export CLOUDFLARE_API_TOKEN="$MAIN"
if [ -n "$id" ] && ! grep -q 'binding = "RESEARCH"' wrangler.toml; then
  printf '\n[[kv_namespaces]]\nbinding = "RESEARCH"\nid = "%s"\n' "$id" >> wrangler.toml
  echo "Đã gắn kho dữ liệu nghiên cứu (KV $id)"
elif [ -z "$id" ]; then
  echo "::warning::Chưa gắn được kho dữ liệu nghiên cứu (khóa Cloudflare cần thêm quyền 'Workers KV Storage: Edit'). Web vẫn đăng bình thường."
fi
exit 0
