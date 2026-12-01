"""Extract factual standard identifiers and titles from CATARC's public 2026 directory.

This indexes catalogue entries only. It does not redistribute standard texts.
Requires pdfplumber; pass a local PDF path or let the script fetch the official PDF.
"""

import hashlib
import json
import re
import sys
import tempfile
import urllib.request
from pathlib import Path

import pdfplumber

SOURCE = "https://www.catarc.org.cn/resources/file/2026/03/18/785148138086469.pdf"
RANGES = {
    "cn": (6, 96, "中国"),
    "iso": (97, 125, "国际标准"),
    "iec": (126, 127, "国际标准"),
    "eu": (128, 135, "欧盟"),
    "un": (136, 142, "联合国法规"),
    "sae": (150, 201, "美国"),
    "jis": (202, 209, "日本"),
}
PATTERNS = {
    "cn": re.compile(r"^((?:GB(?:/T|/Z)?|QC(?:/T)?|JT(?:/T)?|JB(?:/T)?|HJ(?:/T)?|HG(?:/T)?|SH(?:/T)?|YD(?:/T)?)\s*\d+(?:\.\d+)*[－—–-]\d{4})\s+(.+)$"),
    "iso": re.compile(r"^((?:ISO(?:/TS|/TR|/PAS)?|ISO/SAE)\s*\d+(?:-\d+)*(?::\d{4})(?:/COR\d+:\d{4})?)\s+(.+)$", re.I),
    "iec": re.compile(r"^((?:IEC(?:/TS|/TR)?|ISO/IEC)\s*\d+(?:-\d+)*(?::\d{4})(?:/COR\d+:\d{4})?)\s+(.+)$", re.I),
    "eu": re.compile(r"^((?:\((?:EU|EC|EEC)\)\s*\d{4}/\d+|\d{2,4}/\d+/(?:EU|EC|EEC)))\s+(.+)$", re.I),
    "un": re.compile(r"^((?:UN\s*Regulation\s*No\.?\s*\d+(?:&\d+)?|UN\s*GTR\s*No\.?\s*\d+))\s+(.+)$", re.I),
    "sae": re.compile(r"^((?:SAEJ|SAEUSCAR-?)\S+)\s+(.+)$", re.I),
    "jis": re.compile(r"^((?:JIS[A-Z]\d+(?:-\d+)*-\d{4}))\s+(.+)$", re.I),
}


def normalize_code(code):
    code = re.sub(r"[－—–]", "-", code).replace("：", ":")
    code = re.sub(r"^(GB|QC|JT|JB|HJ|HG|SH|YD)(/T|/Z)?\s*", lambda m: (m[1] + (m[2] or "") + " "), code)
    return re.sub(r"\s+", " ", code).strip()


def classify(title):
    if re.search(r"油耗|燃料消耗|能耗|能源消耗|CO2|二氧化碳|节能", title, re.I):
        return "经济性"
    if re.search(r"排放|污染|尾气|噪声|环境", title):
        return "排放"
    if re.search(r"电池|充电|换电|燃料电池|电动", title):
        return "新能源汽车"
    if re.search(r"碰撞|制动|安全|防护|灯|轮胎|座椅|安全带", title):
        return "安全"
    return "汽车行业标准"


def vehicles_for(title):
    if re.search(r"摩托车|轻便摩托", title):
        return ["摩托车"]
    if re.search(r"商用车|货车|客车|挂车|重型车|卡车", title):
        return ["商用车"]
    if re.search(r"乘用车|轿车", title):
        return ["乘用车"]
    return ["乘用车", "商用车", "摩托车"]


def main():
    pdf_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.gettempdir()) / "automotive-standards-2026.pdf"
    if not pdf_path.exists():
        urllib.request.urlretrieve(SOURCE, pdf_path)
    buckets = {key: {} for key in RANGES}
    with pdfplumber.open(pdf_path) as document:
        if len(document.pages) < 209:
            raise RuntimeError("Official directory has fewer pages than expected")
        for key, (first, last, country) in RANGES.items():
            pattern = PATTERNS[key]
            for page_no in range(first, last + 1):
                lines = (document.pages[page_no - 1].extract_text() or "").splitlines()
                for line in lines:
                    match = pattern.match(line.strip())
                    if not match:
                        continue
                    code = normalize_code(match[1])
                    title = match[2].strip()
                    if key == "cn":
                        title = re.split(r"\s+(?=(?:GB|QC|JT|JB|HJ|HG|SH|YD)(?:/T|/Z)?\s*\d+(?:\.\d+)*[－—–-]\d{4})", title, maxsplit=1)[0].strip()
                    if not title or len(title) < 3:
                        continue
                    identity = hashlib.sha1(f"{key}|{code}".encode()).hexdigest()[:14]
                    buckets[key][code] = {
                        "id": f"catarc-{key}-{identity}",
                        "country": country,
                        "topic": classify(title),
                        "code": code,
                        "title": title,
                        "url": f"{SOURCE}#page={page_no}",
                        "source": "全国汽车标准化技术委员会《汽车标准法规目录（2026）》",
                        "kind": "catalog",
                        "recordType": "标准题录",
                        "vehicles": vehicles_for(title),
                        "note": "这是公开目录中的题录，不包含标准全文；正文需从发布机构或授权渠道获取。",
                    }
    groups = {
        "cn": list(buckets["cn"].values()),
        "iso": list(buckets["iso"].values()),
        "sae": list(buckets["sae"].values()),
        "other": [entry for key in ("iec", "eu", "un", "jis") for entry in buckets[key].values()],
    }
    for old in Path.cwd().glob("catalog-catarc-*.json"):
        old.unlink()
    manifest = []
    for group, entries in groups.items():
        chunks = []
        current = []
        for entry in entries:
            trial = current + [entry]
            if current and len(json.dumps(trial, ensure_ascii=False).encode("utf-8")) > 650_000:
                chunks.append(current)
                current = [entry]
            else:
                current = trial
        if current:
            chunks.append(current)
        for number, chunk in enumerate(chunks, 1):
            output = Path(f"catalog-catarc-{group}-{number}.json")
            output.write_text(json.dumps(chunk, ensure_ascii=False) + "\n", encoding="utf-8")
            manifest.append({"path": output.name, "count": len(chunk), "bytes": output.stat().st_size})
        print(f"{group}: {len(entries)} entries in {len(chunks)} shard(s)")
    Path("catalog-catarc-manifest.json").write_text(json.dumps({"source": SOURCE, "shards": manifest}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"total: {sum(item['count'] for item in manifest)} entries")


if __name__ == "__main__":
    main()
