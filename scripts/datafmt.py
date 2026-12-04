"""Ghi site/data.json mỗi phần tử một dòng (thay vì một dòng khổng lồ) để nhiều robot cùng sửa
không bị xung đột khi gộp PR. Chỉ khác định dạng, nội dung JSON giữ nguyên."""
import json

def dumps(d):
    J = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    rows = []
    for k, v in d.items():
        if isinstance(v, list) and v:
            rows.append(J(k) + ":[\n" + ",\n".join(J(x) for x in v) + "\n]")
        else:
            rows.append(J(k) + ":" + J(v))
    return "{\n" + ",\n".join(rows) + "\n}\n"

def dump(d, path):
    with open(path, "w", encoding="utf-8") as f:
        f.write(dumps(d))
