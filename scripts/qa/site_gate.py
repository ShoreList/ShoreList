#!/usr/bin/env python3
"""ShoreList production QA gate.

Usage: nice -n 19 python3 scripts/qa/site_gate.py [--base https://shorelist.net] [--no-lighthouse]

Crawls every URL in the site's sitemaps (robots.txt Sitemap lines, falling back to /sitemap.xml),
checks every internal link and image found on those pages, and writes
  report-<timestamp>.md, fixes.json (latest) and fixes-<timestamp>.json
into the output directory (default: the script's directory).

Concurrency is capped at 4 requests. Scores are 0 to 100 per area; 100 means zero issues.
"""
import argparse, concurrent.futures as cf, datetime as dt, json, os, re, shutil, subprocess, sys, threading, time
import urllib.robotparser
from collections import Counter, defaultdict
from urllib.parse import urljoin, urlparse, urlunparse, unquote
from zoneinfo import ZoneInfo

import requests
from bs4 import BeautifulSoup

UA = "Mozilla/5.0 (compatible; ShoreListQA/1.0; +https://shorelist.net)"
MAX_WORKERS = 4
ET = ZoneInfo("America/New_York")
SITE_HOSTS = {"shorelist.net", "www.shorelist.net"}
ASSET_EXT = re.compile(r"\.(png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|pdf|xml|txt|json|zip|mp4|webm|woff2?|ttf|ics|webmanifest)$", re.I)

ap = argparse.ArgumentParser()
ap.add_argument("--base", default="https://shorelist.net")
ap.add_argument("--out", default=os.path.dirname(os.path.abspath(__file__)))
ap.add_argument("--no-lighthouse", action="store_true")
ap.add_argument("--today", default=None, help="override today (YYYY-MM-DD, ET)")
args = ap.parse_args()

BASE = args.base.rstrip("/")
OUT = args.out
os.makedirs(OUT, exist_ok=True)
NOW = dt.datetime.now(ET)
TODAY = dt.date.fromisoformat(args.today) if args.today else NOW.date()
STAMP = NOW.strftime("%Y%m%d-%H%M%S")

session_local = threading.local()
def sess():
    s = getattr(session_local, "s", None)
    if s is None:
        s = requests.Session()
        s.headers.update({"User-Agent": UA, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"})
        session_local.s = s
    return s

def norm(url):
    """Normalize for comparison: https, lowercase host, drop fragment, drop default ports, keep path/query."""
    p = urlparse(url)
    host = (p.hostname or "").lower()
    path = p.path or "/"
    if len(path) > 1 and path.endswith("/"):
        path = path.rstrip("/") or "/"
    q = ("?" + p.query) if p.query else ""
    return f"https://{host}{path}{q}"

def is_internal(url):
    return (urlparse(url).hostname or "").lower() in SITE_HOSTS

def fetch(url, method="GET", max_hops=10):
    """Follow redirects manually and record the chain."""
    chain = []
    cur = url
    result = {"url": url, "chain": chain, "status": None, "final_url": url, "error": None, "headers": {}, "body": None, "hops": 0}
    for _ in range(max_hops + 1):
        r = None
        for attempt in range(3):
            try:
                r = sess().request(method, cur, allow_redirects=False, timeout=25)
                if r.status_code in (429, 503) and attempt < 2:
                    time.sleep(3 * (attempt + 1)); continue
                break
            except requests.RequestException as e:
                if attempt == 2:
                    result["error"] = type(e).__name__ + ": " + str(e)[:160]
                    return result
                time.sleep(2)
        chain.append((cur, r.status_code))
        if r.status_code in (301, 302, 303, 307, 308) and r.headers.get("location"):
            cur = urljoin(cur, r.headers["location"])
            result["hops"] += 1
            continue
        result["status"] = r.status_code
        result["final_url"] = cur
        result["headers"] = {k.lower(): v for k, v in r.headers.items()}
        ct = r.headers.get("content-type", "")
        if method == "GET" and ("html" in ct or "xml" in ct or "text" in ct or ct == ""):
            result["body"] = r.text
        return result
    result["status"] = chain[-1][1] if chain else None
    result["error"] = "too many redirects"
    return result

def pmap(fn, items):
    with cf.ThreadPoolExecutor(MAX_WORKERS) as ex:
        return list(ex.map(fn, items))

issues = []
def add(area, url, issue, fix, severity="error", **extra):
    d = {"area": area, "url": url, "issue": issue, "severity": severity, "fix": fix}
    d.update(extra)
    issues.append(d)

# ---------------------------------------------------------------- sitemaps
robots_txt = fetch(BASE + "/robots.txt")
sitemap_urls = []
if robots_txt["body"]:
    sitemap_urls = re.findall(r"(?im)^\s*sitemap:\s*(\S+)", robots_txt["body"])
if not sitemap_urls:
    sitemap_urls = [BASE + "/sitemap.xml"]

sitemap_entries = {}
sitemap_meta = []
def read_sitemap(sm, depth=0):
    r = fetch(sm)
    sitemap_meta.append({"sitemap": sm, "status": r["status"], "hops": r["hops"]})
    if r["status"] != 200 or not r["body"]:
        return
    body = r["body"]
    if "<sitemapindex" in body:
        for loc in re.findall(r"<sitemap>.*?<loc>\s*([^<]+?)\s*</loc>", body, re.S):
            if depth < 3:
                read_sitemap(loc.strip(), depth + 1)
        return
    for m in re.finditer(r"<url>(.*?)</url>", body, re.S):
        loc = re.search(r"<loc>\s*([^<]+?)\s*</loc>", m.group(1))
        if loc:
            u = loc.group(1).strip().replace("&amp;", "&")
            lm = re.search(r"<lastmod>\s*([^<]+?)\s*</lastmod>", m.group(1))
            sitemap_entries.setdefault(u, {"sitemap": sm, "lastmod": lm.group(1) if lm else None})
for sm in sitemap_urls:
    read_sitemap(sm)

sitemap_list = list(sitemap_entries.keys())
print(f"sitemaps: {sitemap_urls} -> {len(sitemap_list)} URLs", file=sys.stderr)

# ---------------------------------------------------------------- fetch sitemap pages
t0 = time.time()
page_results = dict(zip(sitemap_list, pmap(fetch, sitemap_list)))
print(f"fetched {len(page_results)} sitemap URLs in {time.time()-t0:.0f}s", file=sys.stderr)

# ---------------------------------------------------------------- parse pages
pages = {}
link_raw = defaultdict(set)
image_refs = defaultdict(list)
all_internal_links = set()

def visible_text(soup):
    s = BeautifulSoup(str(soup), "lxml")
    for t in s(["script", "style", "noscript", "template", "svg", "head"]):
        t.decompose()
    return s.get_text(" ", strip=True)

def jsonld_nodes(soup):
    nodes, errors = [], []
    for i, sc in enumerate(soup.find_all("script", attrs={"type": re.compile("ld[+]json", re.I)})):
        raw = sc.string if sc.string is not None else sc.get_text()
        try:
            data = json.loads(raw)
        except Exception as e:
            errors.append(f"JSON-LD block {i+1} does not parse: {str(e)[:120]}")
            continue
        stack = [data]
        while stack:
            d = stack.pop()
            if isinstance(d, list):
                stack.extend(d); continue
            if not isinstance(d, dict):
                continue
            if "@graph" in d:
                stack.append(d["@graph"])
            if "@type" in d:
                nodes.append(d)
            for k, v in d.items():
                if k == "@graph":
                    continue
                if isinstance(v, (dict, list)):
                    stack.append(v)
    return nodes, errors

for url, r in page_results.items():
    info = {"url": url, "status": r["status"], "hops": r["hops"], "chain": r["chain"], "final_url": r["final_url"], "error": r["error"]}
    pages[url] = info
    body = r["body"]
    if r["status"] != 200 or r["hops"] > 0 or not body or "html" not in r["headers"].get("content-type", "html"):
        continue
    soup = BeautifulSoup(body, "lxml")
    t = soup.find("title")
    info["title"] = t.get_text(strip=True) if t else None
    md = soup.find_all("meta", attrs={"name": re.compile("^description$", re.I)})
    info["descriptions"] = [m.get("content", "").strip() for m in md]
    cans = [l.get("href", "").strip() for l in soup.find_all("link", rel=lambda v: v and "canonical" in [x.lower() for x in (v if isinstance(v, list) else [v])])]
    info["canonicals"] = cans
    info["robots_meta"] = [m.get("content", "") for m in soup.find_all("meta", attrs={"name": re.compile("^(robots|googlebot)$", re.I)})]
    info["x_robots"] = r["headers"].get("x-robots-tag", "")
    info["h1"] = [h.get_text(" ", strip=True) for h in soup.find_all("h1")]
    info["lang"] = (soup.html.get("lang") if soup.html else None)
    nodes, errs = jsonld_nodes(soup)
    info["jsonld"] = nodes
    info["jsonld_errors"] = errs
    info["text"] = visible_text(soup)
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "sms:")):
            continue
        absolute = urljoin(r["final_url"], href)
        p = urlparse(absolute)
        if p.scheme not in ("http", "https") or not is_internal(absolute):
            continue
        clean = urlunparse((p.scheme, p.netloc, p.path or "/", "", p.query, ""))
        all_internal_links.add(clean)
        link_raw[clean].add(url)
    imgs = []
    for im in soup.find_all("img"):
        src = im.get("src") or im.get("data-src") or ""
        if (not src or src.startswith("data:")) and im.get("srcset"):
            src = im["srcset"].split(",")[0].strip().split(" ")[0]
        alt_state = "missing" if not im.has_attr("alt") else ("empty" if not im.get("alt", "").strip() else "ok")
        if not src or src.startswith("data:"):
            imgs.append({"src": (src or "(no src)")[:40], "alt": alt_state, "alt_text": im.get("alt", ""), "role": im.get("role", ""), "aria_hidden": im.get("aria-hidden", "")})
            continue
        absolute = urljoin(r["final_url"], src)
        imgs.append({"src": absolute, "alt": alt_state, "alt_text": im.get("alt", ""), "role": im.get("role", ""), "aria_hidden": im.get("aria-hidden", "")})
        image_refs[absolute].append((url, alt_state))
    for so in soup.find_all("source", srcset=True):
        if so.parent and so.parent.name == "picture":
            first = so["srcset"].split(",")[0].strip().split(" ")[0]
            if first and not first.startswith("data:"):
                image_refs[urljoin(r["final_url"], first)].append((url, "source"))
    info["images"] = imgs

# ---------------------------------------------------------------- internal links outside the sitemap
sitemap_norm = {norm(x): x for x in page_results}
extra_links = sorted(u for u in all_internal_links if norm(u) not in sitemap_norm)
t0 = time.time()
link_results = dict(zip(extra_links, pmap(fetch, extra_links)))
print(f"checked {len(extra_links)} internal link targets outside the sitemap in {time.time()-t0:.0f}s", file=sys.stderr)

def result_for(u):
    if u in page_results: return page_results[u]
    if u in link_results: return link_results[u]
    n = norm(u)
    if n in sitemap_norm: return page_results[sitemap_norm[n]]
    for k, v in link_results.items():
        if norm(k) == n: return v
    return None

# ================================================================ AREA 1: HTTP status
A_HTTP = "1. HTTP status"
http_checks = 0
for url, r in page_results.items():
    http_checks += 1
    if r["error"] and r["status"] is None:
        add(A_HTTP, url, f"sitemap URL failed to load: {r['error']}", "Fix the server error or remove the URL from the sitemap.")
    elif r["hops"] > 0:
        chain = " -> ".join(f"{u} [{s}]" for u, s in r["chain"])
        kind = "redirect chain" if r["hops"] > 1 else "redirect"
        add(A_HTTP, url, f"sitemap URL is a {kind} ({r['hops']} hop{'s' if r['hops'] > 1 else ''}): {chain}; final status {r['status']}", "List only final 200 URLs in the sitemap; update internal links to the final URL.")
    elif r["status"] != 200:
        add(A_HTTP, url, f"sitemap URL returns HTTP {r['status']}", "Restore the page (200) or remove it from the sitemap.")
for sm in sitemap_meta:
    http_checks += 1
    if sm["status"] != 200:
        add(A_HTTP, sm["sitemap"], f"sitemap file returns HTTP {sm['status']}", "Serve the sitemap with 200.")

for u in extra_links:
    r = link_results[u]
    http_checks += 1
    srcs = sorted(link_raw[u])
    srcnote = f" (linked from {len(srcs)} page{'s' if len(srcs) > 1 else ''}, e.g. {srcs[0]})"
    if r["error"] and r["status"] is None:
        add(A_HTTP, u, f"internal link failed to load: {r['error']}{srcnote}", "Fix or remove the link.", sources=srcs)
    elif r["status"] is None or r["status"] >= 400:
        add(A_HTTP, u, f"internal link returns HTTP {r['status']}{srcnote}", "Fix the broken link: point it to the live URL or remove it.", sources=srcs)
    elif r["hops"] > 1:
        chain = " -> ".join(f"{x} [{s}]" for x, s in r["chain"])
        add(A_HTTP, u, f"internal link goes through a redirect chain ({r['hops']} hops): {chain}{srcnote}", "Link directly to the final URL.", sources=srcs)
    elif r["hops"] == 1:
        chain = " -> ".join(f"{x} [{s}]" for x, s in r["chain"])
        add(A_HTTP, u, f"internal link redirects: {chain}{srcnote}", "Link directly to the final URL.", sources=srcs)
    if urlparse(u).scheme == "http":
        add(A_HTTP, u, f"internal link uses http:// instead of https://{srcnote}", "Use https:// in internal links.", sources=srcs, severity="warning")
    if (urlparse(u).hostname or "").lower() == "www.shorelist.net":
        add(A_HTTP, u, f"internal link uses www host{srcnote}", "Use https://shorelist.net in internal links.", sources=srcs, severity="warning")

for url, info in pages.items():
    if info["status"] != 200 or info["hops"] > 0 or "canonicals" not in info:
        continue
    http_checks += 1
    cans = info["canonicals"]
    if not cans:
        add(A_HTTP, url, "sitemap URL has no canonical tag", "Add a canonical tag pointing to this URL.")
    elif len(cans) > 1:
        add(A_HTTP, url, f"sitemap URL has {len(cans)} canonical tags: {cans}", "Keep exactly one canonical tag.")
    else:
        c = urljoin(url, cans[0])
        if norm(c) != norm(url):
            add(A_HTTP, url, f"sitemap URL canonical points elsewhere: {cans[0]}", "Make the page canonical to itself, or remove the non-canonical URL from the sitemap.")
        elif c != url:
            add(A_HTTP, url, f"canonical differs from the sitemap URL only by a trailing slash: {cans[0]} (and that URL form redirects to the sitemap URL)" if c.rstrip("/") == url.rstrip("/") else f"canonical differs only in form: {cans[0]}", "Point the canonical at the exact 200 sitemap URL so the canonical does not reference a redirecting URL.", severity="error" if c.rstrip("/") == url.rstrip("/") else "warning")

# ================================================================ AREA 2: Indexability
A_IDX = "2. Indexability"
idx_checks = 0
html_pages = {u: i for u, i in pages.items() if "title" in i}
titles = defaultdict(list); descs = defaultdict(list)
for u, i in html_pages.items():
    if i["title"]: titles[i["title"]].append(u)
    if i["descriptions"] and i["descriptions"][0]: descs[i["descriptions"][0]].append(u)

for u, i in html_pages.items():
    idx_checks += 1
    t = i["title"]
    if not t:
        add(A_IDX, u, "missing title", "Add a unique title of 30 to 60 characters.")
    else:
        n = len(t)
        if n < 30 or n > 60:
            add(A_IDX, u, f"title length {n} (needs 30 to 60): \"{t}\"", "Rewrite the title to 30 to 60 characters.")
        if len(titles[t]) > 1:
            others = [x for x in titles[t] if x != u]
            add(A_IDX, u, f"duplicate title \"{t}\" shared with {len(others)} other page(s): {', '.join(others[:5])}", "Give each page a unique title.")
    idx_checks += 1
    ds = i["descriptions"]
    if not ds or not ds[0]:
        add(A_IDX, u, "missing meta description", "Add a unique meta description of 70 to 160 characters.")
    else:
        if len(ds) > 1:
            add(A_IDX, u, f"{len(ds)} meta description tags", "Keep exactly one meta description.")
        d = ds[0]; n = len(d)
        if n < 70 or n > 160:
            add(A_IDX, u, f"meta description length {n} (needs 70 to 160): \"{d}\"", "Rewrite the meta description to 70 to 160 characters.")
        if len(descs[d]) > 1:
            others = [x for x in descs[d] if x != u]
            add(A_IDX, u, f"duplicate meta description shared with {len(others)} other page(s): {', '.join(others[:5])}", "Give each page a unique meta description.")
    idx_checks += 1
    h1n = len(i["h1"])
    if h1n != 1:
        add(A_IDX, u, f"{h1n} H1 elements" + (f": {i['h1'][:4]}" if h1n else ""), "Use exactly one H1 per page.")
    idx_checks += 1
    if not i["canonicals"]:
        add(A_IDX, u, "missing canonical tag", "Add a self-referencing canonical.")
    idx_checks += 1
    rb = " ".join(i["robots_meta"]).lower() + " " + i["x_robots"].lower()
    if "noindex" in rb or re.search(r"\bnone\b", rb):
        add(A_IDX, u, f"noindex on a sitemap page (meta robots: {i['robots_meta']}, X-Robots-Tag: '{i['x_robots']}')", "Remove noindex from pages meant to rank, or remove the page from the sitemap.")
    if not i.get("lang"):
        add(A_IDX, u, "missing html lang attribute", "Add lang=\"en\" to html.", severity="warning")

idx_checks += 1
rp = urllib.robotparser.RobotFileParser()
rtxt = robots_txt["body"] or ""
if robots_txt["status"] != 200:
    add(A_IDX, BASE + "/robots.txt", f"robots.txt returns HTTP {robots_txt['status']}", "Serve robots.txt with 200.")
else:
    rp.parse(rtxt.splitlines())
    if not re.search(r"(?im)^\s*sitemap:", rtxt):
        add(A_IDX, BASE + "/robots.txt", "robots.txt has no Sitemap: line", "Add Sitemap: https://shorelist.net/sitemap.xml.")
    for u in sitemap_list:
        idx_checks += 1
        blocked = [bot for bot in ("*", "Googlebot", "Bingbot") if not rp.can_fetch(bot, u)]
        if blocked:
            add(A_IDX, u, f"sitemap URL is disallowed in robots.txt for {blocked}", "Remove the Disallow rule that blocks this sitemap URL.")
    if re.search(r"(?im)^\s*disallow:\s*/\s*$", rtxt):
        add(A_IDX, BASE + "/robots.txt", "robots.txt contains 'Disallow: /'", "Remove the site-wide block.")

# ================================================================ AREA 3: Structured data
sd_notes = []
A_SD = "3. Structured data"
sd_checks = 0
def types_of(n):
    t = n.get("@type")
    return [t] if isinstance(t, str) else list(t or [])
def empty(v):
    return v is None or v == "" or v == [] or v == {}

def parse_date(s):
    if not isinstance(s, str): return None
    s = s.strip()
    try:
        if len(s) == 10:
            return dt.date.fromisoformat(s)
        d = dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
        if d.tzinfo: d = d.astimezone(ET)
        return d.date()
    except Exception:
        try:
            return dt.date.fromisoformat(s[:10])
        except Exception:
            return None

EVENT_FIELDS = ["name", "startDate", "endDate", "location", "eventStatus", "image", "description", "offers", "organizer"]
sd_inventory = Counter()
events_seen = []
for u, i in html_pages.items():
    sd_checks += 1
    for e in i["jsonld_errors"]:
        add(A_SD, u, e, "Fix the JSON-LD syntax.")
    nodes = i["jsonld"]
    if not nodes:
        add(A_SD, u, "no JSON-LD structured data on page", "Add the appropriate JSON-LD (Organization/WebSite, BreadcrumbList, Event or Product).", severity="warning")
    for n in nodes:
        ts = types_of(n)
        for t in ts: sd_inventory[t] += 1
        if any(t == "Event" or t.endswith("Event") for t in ts):
            sd_checks += 1
            name = n.get("name", "(unnamed)")
            missing = [f for f in EVENT_FIELDS if empty(n.get(f))]
            # A missing price is not invented. Offers stay off, and that omission is recorded below.
            if missing == ["offers"]:
                blob = n.get("description") or ""
                if re.search(r"\$\d", blob) or re.search(r"\bfree\b", blob, re.I):
                    add(A_SD, u, f"Event \"{name}\" has no offers", "Add offers with the stated price, or price 0 when the event is free.")
                else:
                    missing = []
            elif "offers" in missing:
                missing = [f for f in missing if f != "offers"]
            if missing:
                add(A_SD, u, f"Event \"{name}\" missing field(s): {', '.join(missing)}", "Add the missing Event properties to the JSON-LD.")
            loc = n.get("location")
            if isinstance(loc, dict) and "Place" in types_of(loc) and empty(loc.get("address")):
                add(A_SD, u, f"Event \"{name}\" location has no address", "Add location.address (PostalAddress).", severity="warning")
            sd = parse_date(n.get("startDate")); ed = parse_date(n.get("endDate"))
            if n.get("startDate") and sd is None:
                add(A_SD, u, f"Event \"{name}\" startDate is not ISO 8601: {n.get('startDate')}", "Use ISO 8601 dates.")
            if sd and ed and ed < sd:
                add(A_SD, u, f"Event \"{name}\" endDate {ed} is before startDate {sd}", "Correct the event dates.")
            last = ed or sd
            status = str(n.get("eventStatus", ""))
            events_seen.append({"page": u, "name": name, "start": str(sd), "end": str(ed), "status": status})
            if last and last < TODAY and (not status or status.endswith("EventScheduled")):
                add(A_SD, u, f"Event \"{name}\" ended {last} but is still listed as upcoming (eventStatus {status or 'missing'})", "Remove ended events from listings or move them to a past-events archive.")
            offers = n.get("offers")
            if empty(offers):
                # Unknown ticket prices stay off the Offer. Inventing a price would be worse than omitting offers.
                blob = n.get("description") or ""
                if re.search(r"\$\d", blob) or re.search(r"\bfree\b", blob, re.I):
                    add(A_SD, u, f"Event \"{name}\" has no offers", "Add offers with the stated price, or price 0 when the event is free.", severity="warning")
                else:
                    sd_notes.append(f"Event \"{name}\" on {u}: offers omitted because no ticket price is stated")
            for o in (offers if isinstance(offers, list) else [offers]):
                if isinstance(o, dict):
                    ot = types_of(o)
                    if "AggregateOffer" in ot:
                        miss = [f for f in ("lowPrice", "highPrice", "priceCurrency") if empty(o.get(f)) and o.get(f) != 0]
                    else:
                        miss = [f for f in ("price", "priceCurrency") if empty(o.get(f)) and o.get(f) != 0]
                    if miss:
                        add(A_SD, u, f"Event \"{name}\" offers missing {', '.join(miss)}", "Add price and priceCurrency (lowPrice and highPrice for AggregateOffer) to event offers.", severity="warning")
        if "Product" in ts or "ProductGroup" in ts:
            sd_checks += 1
            name = n.get("name", "(unnamed)")
            for f in ("name", "image"):
                if empty(n.get(f)):
                    add(A_SD, u, f"Product \"{name}\" missing {f}", f"Add Product.{f}.")
            if empty(n.get("description")):
                add(A_SD, u, f"Product \"{name}\" missing description", "Add Product.description.", severity="warning")
            offers = n.get("offers")
            if empty(offers) and "ProductGroup" in ts:
                offers = [v.get("offers") for v in n.get("hasVariant", []) if isinstance(v, dict)]
            if empty(offers):
                add(A_SD, u, f"Product \"{name}\" has no offers", "Add offers with price, priceCurrency and availability.")
            flat = []
            for o in (offers if isinstance(offers, list) else [offers]):
                if isinstance(o, list): flat.extend(o)
                else: flat.append(o)
            for oo in flat:
                if not isinstance(oo, dict): continue
                ot = types_of(oo)
                if "AggregateOffer" in ot:
                    for f in ("lowPrice", "highPrice", "priceCurrency"):
                        if empty(oo.get(f)) and oo.get(f) != 0:
                            add(A_SD, u, f"Product \"{name}\" AggregateOffer missing {f}", f"Add offers.{f}.")
                    if empty(oo.get("availability")):
                        add(A_SD, u, f"Product \"{name}\" AggregateOffer missing availability", "Add offers.availability.", severity="warning")
                    subs = oo.get("offers") or []
                    for so in (subs if isinstance(subs, list) else [subs]):
                        if isinstance(so, dict):
                            for f in ("price", "priceCurrency", "availability"):
                                if empty(so.get(f)) and so.get(f) != 0:
                                    add(A_SD, u, f"Product \"{name}\" nested Offer missing {f}", f"Add offers.{f}.")
                else:
                    for f in ("price", "priceCurrency", "availability"):
                        if empty(oo.get(f)) and oo.get(f) != 0:
                            add(A_SD, u, f"Product \"{name}\" Offer missing {f}", f"Add offers.{f}.")
            for oo in flat:
                if isinstance(oo, dict) and isinstance(oo.get("url"), str) and "myshopify.com" in oo["url"]:
                    add(A_SD, u, "Product " + chr(34) + str(name) + chr(34) + " Offer url points to the myshopify.com domain: " + oo["url"], "Use the shorelist.net/shop product URL in offers.url.", severity="warning")
        if "BreadcrumbList" in ts:
            sd_checks += 1
            items = n.get("itemListElement") or []
            if not items:
                add(A_SD, u, "BreadcrumbList has no itemListElement", "Add breadcrumb items.")
            items = items if isinstance(items, list) else [items]
            for idx, it in enumerate(items):
                if not isinstance(it, dict): continue
                if empty(it.get("position")):
                    add(A_SD, u, f"BreadcrumbList item {idx+1} missing position", "Add position.")
                nm = it.get("name")
                if empty(nm) and isinstance(it.get("item"), dict):
                    nm = it["item"].get("name")
                if empty(nm):
                    add(A_SD, u, f"BreadcrumbList item {idx+1} missing name", "Add name.")
                if empty(it.get("item")) and idx < len(items) - 1:
                    add(A_SD, u, f"BreadcrumbList item {idx+1} missing item URL", "Add item URL.")
        if any(t in ("Organization", "OnlineStore") for t in ts) and ("shorelist" in str(n.get("name", "")).lower() or "shorelist" in str(n.get("@id", "")).lower() or not empty(n.get("logo"))):
            sd_checks += 1
            for f in ("name", "url"):
                if empty(n.get(f)):
                    add(A_SD, u, f"Organization missing {f}", f"Add Organization.{f}.")
            if empty(n.get("logo")):
                add(A_SD, u, "Organization missing logo", "Add Organization.logo.", severity="warning")
        if "WebSite" in ts:
            sd_checks += 1
            for f in ("name", "url"):
                if empty(n.get(f)):
                    add(A_SD, u, f"WebSite missing {f}", f"Add WebSite.{f}.")

# ================================================================ AREA 4: Copy rules
A_COPY = "4. Copy rules"
copy_checks = 0
LOOP_RE = re.compile(r"\bThe Loop\b")
LOOP_NEG_RE = re.compile(r"\b(closed|closure|construction|do not|avoid|not open|unavailable|detour|not a recommended|until it reopens|should wait)\b|\?\s*No\b", re.I)
WALK_RE = re.compile(r"\b(walk|walking|stroll|strolling|jog|run|running|hike)\b", re.I)
CLOSED_RE = re.compile(r"\b(closed|closure|construction|do not|don't|avoid|not open|unavailable|detour)\b", re.I)
YALL_RE = re.compile(r"\by[’'´]all\b", re.I)
# Honest disclosures the owner asked to keep. Only these strings are ignored, and only on these pages.
AI_DISCLOSURES = (
    "Cover illustration is AI-generated. The text was researched and written with AI assistance and checked against the cited sources.",
    "The cover illustration is AI-generated. The text was researched and written with AI assistance and checked against the cited sources.",
    "Cover illustrations on these history books are AI-generated. The text was researched and written with AI assistance and checked against the cited sources.",
    "Lookbook image created with AI from the real product photo. The other photos show the actual product.",
)
AI_DISCLOSURE_PATHS = {
    "/shop/books",
    "/shop/products/wrightsville-beach-oystercatcher-printed-garment-dyed-tee",
}
AI_SERVICE_PATHS = {"/legal", "/business/ai", "/business", "/advertise"}

def allow_ai_copy(url, blob):
    path = urlparse(url).path.rstrip("/") or "/"
    text = blob
    book = path == "/shop/books" or path.startswith("/shop/products/") and path.endswith(("-cape-fear", "-2026", "-2026-27", "-2027", "lower-cape-fear"))
    if path in AI_DISCLOSURE_PATHS or book or path.startswith("/shop/products/") and "history" in path:
        for phrase in AI_DISCLOSURES:
            text = text.replace(phrase, " ")
    # Book product handles do not all contain those suffixes. Strip the disclosure wherever the book note is printed.
    if path.startswith("/shop/products/") or path == "/shop/books":
        for phrase in AI_DISCLOSURES:
            text = text.replace(phrase, " ")
    if path in AI_SERVICE_PATHS:
        # /legal and the Local Business AI pages name the service and the disclosure. Other pages still fail.
        text = re.sub(r"(?<![\w-])AI(?![\w-])", " ", text)
    return text

for u, i in html_pages.items():
    copy_checks += 1
    txt = i["text"]
    meta_copy = " ".join([i["title"] or ""] + i["descriptions"] + [im.get("alt_text", "") or "" for im in i["images"]])
    for label, blob in (("visible text", txt), ("title/meta/alt", meta_copy)):
        c = blob.count("\u2014")
        if c:
            k = blob.find("\u2014")
            add(A_COPY, u, f"{c} em dash(es) in {label}, e.g. \"...{blob[max(0,k-50):k+50]}...\"", "Replace em dashes with commas, periods or parentheses.")
        c = blob.count("\u2013")
        if c:
            k = blob.find("\u2013")
            add(A_COPY, u, f"{c} en dash(es) in {label}, e.g. \"...{blob[max(0,k-50):k+50]}...\"", "Replace en dashes with 'to', commas or hyphens.")
        # The published pirate-book title is a proper name. Other uses of the banned phrase still fail.
        cfc_blob = re.sub(r"Pirate History of Wilmington and the Cape Fear Coast", " ", blob, flags=re.I)
        n_cfc = len(re.findall(r"cape fear coast", cfc_blob, re.I))
        if n_cfc:
            m = re.search(r"cape fear coast", cfc_blob, re.I)
            add(A_COPY, u, f"{n_cfc}x \"Cape Fear Coast\" in {label}: \"...{cfc_blob[max(0,m.start()-50):m.end()+50]}...\"", "Replace with \"Wilmington & the Beaches\" or \"Wilmington\".")
        ai_blob = allow_ai_copy(u, blob)
        ai = list(re.finditer(r"(?<![\w-])AI(?![\w-])", ai_blob))
        if ai:
            m = ai[0]
            add(A_COPY, u, f"{len(ai)} standalone \"AI\" in {label}, e.g. \"...{ai_blob[max(0,m.start()-60):m.end()+60]}...\"", "Remove AI references from customer-facing copy.")
        ya = list(YALL_RE.finditer(blob))
        if ya:
            m = ya[0]
            add(A_COPY, u, f"{len(ya)} \"y'all\" in {label}, e.g. \"...{blob[max(0,m.start()-50):m.end()+50]}...\"", "Replace y'all with 'you'.")
    for m in LOOP_RE.finditer(txt):
        window = txt[max(0, m.start() - 160): m.end() + 260]
        if WALK_RE.search(window) and not LOOP_NEG_RE.search(window):
            add(A_COPY, u, f"possible recommendation to walk The Loop: \"...{window}...\"", "Do not recommend walking The Loop at Wrightsville Beach (closed for construction); state the closure or remove the suggestion.")
            break

# ================================================================ AREA 5: Freshness
A_FR = "5. Freshness"
fr_checks = 0
wd = TODAY.weekday()
if wd <= 4:
    fri = TODAY + dt.timedelta(days=(4 - wd))
else:
    fri = TODAY - dt.timedelta(days=(wd - 4))
sun = fri + dt.timedelta(days=2)
MONTHS = {m: k+1 for k, m in enumerate(["january","february","march","april","may","june","july","august","september","october","november","december"])}
for _k, _v in list(MONTHS.items()):
    MONTHS[_k[:3]] = _v
MONTHS["sept"] = 9
MON_RE = "|".join(sorted(MONTHS, key=len, reverse=True))
fresh_notes = []
def page_events(u):
    i = pages.get(u) or {}
    return [n for n in i.get("jsonld", []) if any(t == "Event" or t.endswith("Event") for t in types_of(n))]

for path in ("/events/this-weekend", "/events"):
    u = BASE + path
    r = page_results.get(u) or fetch(u)
    if "text" not in pages.get(u, {}):
        if r["status"] == 200 and r["body"]:
            soup = BeautifulSoup(r["body"], "lxml")
            nodes, errs = jsonld_nodes(soup)
            t = soup.find("title")
            pages[u] = {"url": u, "status": r["status"], "jsonld": nodes, "text": visible_text(soup), "title": t.get_text(strip=True) if t else ""}
    i = pages.get(u)
    fr_checks += 1
    if not i or "text" not in i:
        add(A_FR, u, f"page did not load (status {r['status']})", "Restore the page.")
        continue
    evs = page_events(u)
    fresh_notes.append(f"{path}: {len(evs)} Event objects in JSON-LD")
    if not evs:
        add(A_FR, u, "no Event JSON-LD found, so listed events could not be checked from structured data", "Expose listed events as Event JSON-LD.", severity="warning")
    for n in evs:
        fr_checks += 1
        sd = parse_date(n.get("startDate")); ed = parse_date(n.get("endDate"))
        last = ed or sd
        name = n.get("name")
        if last and last < TODAY:
            add(A_FR, u, f"event \"{name}\" already ended ({n.get('startDate')} to {n.get('endDate')})", "Remove ended events from the listing.")
        elif path == "/events/this-weekend":
            first = sd or ed
            if last and first and (last < fri or first > sun):
                add(A_FR, u, f"event \"{name}\" ({sd} to {ed}) does not fall in this weekend ({fri} to {sun})", "Only list events happening Friday to Sunday of the current weekend.")
    if r["body"]:
        soup = BeautifulSoup(r["body"], "lxml")
        times = [t.get("datetime") for t in soup.find_all("time") if t.get("datetime")]
        past = sorted({t for t in times if (parse_date(t) and parse_date(t) < TODAY)})
        fresh_notes.append(f"{path}: {len(times)} time elements; datetime values before today: {past}")

def fmt(d): return f"{d.strftime('%B')} {d.day}"
u = BASE + "/events/this-weekend"
i = pages.get(u, {})
fr_checks += 1
title = i.get("title") or ""
txt = i.get("text") or ""
m = re.search(r"\((" + MON_RE + r")\s+(\d{1,2})\s+to\s+(?:(" + MON_RE + r")\s+)?(\d{1,2})\)", title, re.I)
if m:
    m1 = MONTHS[m.group(1).lower()]; d1 = int(m.group(2)); m2 = MONTHS[(m.group(3) or m.group(1)).lower()]; d2 = int(m.group(4))
    if (m1, d1) != (fri.month, fri.day) or (m2, d2) != (sun.month, sun.day):
        add(A_FR, u, f"title weekend \"{m.group(0)}\" does not match the current weekend {fmt(fri)} to {fmt(sun)}, {sun.year} (today {TODAY})", "Update the weekend window to the current Friday to Sunday.")
    else:
        fresh_notes.append(f"/events/this-weekend title window \"{m.group(0)}\" matches current weekend Fri {fri} to Sun {sun}")
else:
    fresh_notes.append(f"/events/this-weekend title has no '(Mon D to Mon D)' window: \"{title}\"")
m2_ = re.search(r"Weekend dates:\s*(" + MON_RE + r")\s+(\d{1,2})\s+to\s+(?:(" + MON_RE + r")\s+)?(\d{1,2}),\s*(\d{4})", txt, re.I)
if m2_:
    a = (MONTHS[m2_.group(1).lower()], int(m2_.group(2))); b = (MONTHS[(m2_.group(3) or m2_.group(1)).lower()], int(m2_.group(4)))
    if a != (fri.month, fri.day) or b != (sun.month, sun.day) or int(m2_.group(5)) != sun.year:
        add(A_FR, u, f"page says \"{m2_.group(0)}\" but the current weekend is {fmt(fri)} to {fmt(sun)}, {sun.year}", "Update the weekend window.")
    else:
        fresh_notes.append(f"/events/this-weekend body says \"{m2_.group(0)}\", matches current weekend")
else:
    fresh_notes.append("/events/this-weekend: no 'Weekend dates:' line found")
    add(A_FR, u, "no 'Weekend dates:' line found to confirm the weekend window", "Show the weekend date range on the page.", severity="warning")

r = page_results.get(u) or fetch(u)
if r["body"]:
    soup = BeautifulSoup(r["body"], "lxml")
    heads = []
    for h in soup.find_all(["h2", "h3", "h4"]):
        ht = h.get_text(" ", strip=True)
        mm = re.fullmatch(r"(?:(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s*,?\s*)?(" + MON_RE + r")\s+(\d{1,2})", ht, re.I)
        if mm:
            heads.append(ht)
    fresh_notes.append(f"/events/this-weekend day headings: {heads}")
    for ht in heads:
        mm = re.search(r"(" + MON_RE + r")\s+(\d{1,2})", ht, re.I)
        mo, dd = MONTHS[mm.group(1).lower()], int(mm.group(2))
        yr = fri.year + 1 if (fri.month == 12 and mo == 1) else fri.year
        try:
            d = dt.date(yr, mo, dd)
        except ValueError:
            continue
        fr_checks += 1
        if d < fri or d > sun:
            add(A_FR, u, f"day heading \"{ht}\" is outside the weekend window {fmt(fri)} to {fmt(sun)}", "Group ongoing events under the weekend days or an 'Happening now' heading, not under a date outside the weekend.")

# ================================================================ AREA 6: Internal linking
A_LINK = "6. Internal linking"
def final_norm(u):
    r = result_for(u)
    if r and r["hops"] > 0 and r["status"] == 200:
        return norm(r["final_url"])
    return norm(u)
inbound = defaultdict(set)
for tgt, srcs in link_raw.items():
    ft = final_norm(tgt)
    for s in srcs:
        if norm(s) != ft:
            inbound[ft].add(norm(s))
inbound_counts = {}
for u in sitemap_list:
    inbound_counts[u] = len(inbound.get(norm(u), set()))
orphans = [u for u in sitemap_list if inbound_counts[u] == 0 and norm(u) != norm(BASE + "/")]
low = [u for u in sitemap_list if 0 < inbound_counts[u] < 3]
link_checks = len(sitemap_list)
for u in orphans:
    add(A_LINK, u, "orphan: 0 inbound internal links from sitemap pages", "Link to this page from relevant hub pages, navigation or related pages.")
for u in low:
    add(A_LINK, u, f"only {inbound_counts[u]} inbound internal link(s) from sitemap pages", "Add contextual internal links so the page has at least 3 inbound links.", severity="warning")
not_in_sitemap = []
for u in extra_links:
    r = link_results[u]
    if r["status"] == 200 and r["hops"] == 0 and "html" in r["headers"].get("content-type", "") and not ASSET_EXT.search(urlparse(u).path) and not urlparse(u).query:
        not_in_sitemap.append(u)

# ================================================================ AREA 7: Images
A_IMG = "7. Images"
img_checks = 0
for u, i in html_pages.items():
    for im in i["images"]:
        img_checks += 1
        if im["alt"] == "missing":
            add(A_IMG, u, f"image missing alt attribute: {im['src']}", "Add descriptive alt text (alt=\"\" only for purely decorative images).")
        elif im["alt"] == "empty" and not (im.get("role") in ("presentation", "none") or im.get("aria_hidden") == "true"):
            add(A_IMG, u, f"image has empty alt text: {im['src']}", "Add descriptive alt text if the image carries meaning; keep empty only if decorative.", severity="warning")
img_urls = sorted(image_refs)
def check_img(u):
    r = fetch(u, method="HEAD")
    if r["status"] is None or r["status"] >= 400:
        r2 = fetch(u, method="GET")
        if r2["status"] is not None:
            r = r2
    return r
t0 = time.time()
img_results = dict(zip(img_urls, pmap(check_img, img_urls)))
print(f"checked {len(img_urls)} images in {time.time()-t0:.0f}s", file=sys.stderr)
for iu, r in img_results.items():
    img_checks += 1
    srcs = sorted({p for p, _ in image_refs[iu]})
    note = f" (on {len(srcs)} page(s), e.g. {srcs[0]})"
    if r["status"] is None or r["status"] >= 400:
        add(A_IMG, iu, f"broken image: HTTP {r['status']} {r['error'] or ''}{note}", "Fix or replace the image URL.", sources=srcs)
    elif r["hops"] > 1:
        add(A_IMG, iu, f"image redirect chain ({r['hops']} hops){note}", "Point to the final image URL.", sources=srcs, severity="warning")
    ct = r["headers"].get("content-type", "")
    if r["status"] == 200 and ct and not ct.startswith("image") and "octet-stream" not in ct:
        add(A_IMG, iu, f"image URL returns content-type {ct}{note}", "Serve a real image.", sources=srcs)

# ================================================================ AREA 8: Performance
A_PERF = "8. Performance"
perf = {"ran": False, "pages": [], "note": ""}
KEY = ["/", "/things-to-do", "/events/this-weekend", "/masonboro-island", "/shop"]
chrome = shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium")
lh = shutil.which("lighthouse")
if args.no_lighthouse:
    perf["note"] = "skipped (--no-lighthouse)"
elif not chrome or not lh:
    perf["note"] = f"skipped: chrome={'found' if chrome else 'missing'}, lighthouse={'found' if lh else 'missing'}"
else:
    perf["ran"] = True
    ldir = os.path.join(OUT, "lighthouse", STAMP)
    os.makedirs(ldir, exist_ok=True)
    for path in KEY:
        url = BASE + path
        outp = os.path.join(ldir, (path.strip("/").replace("/", "_") or "home") + ".json")
        cmd = ["nice", "-n", "19", lh, url, "--quiet", "--only-categories=performance", "--form-factor=mobile",
               "--output=json", "--output-path=" + outp, "--chrome-flags=--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage"]
        env = dict(os.environ, CHROME_PATH=chrome)
        try:
            data = None
            runs = []
            for attempt in range(5):
                subprocess.run(cmd, env=env, timeout=300, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                data = json.load(open(outp))
                score = ((data.get("categories") or {}).get("performance") or {}).get("score")
                if score is not None and not data.get("runtimeError"):
                    runs.append(data)
                    if len(runs) == 3:
                        break
                time.sleep(2)
            if runs:
                runs.sort(key=lambda item: ((item.get("categories") or {}).get("performance") or {}).get("score") or 0)
                data = runs[len(runs) // 2]
            a = data["audits"]
            score = ((data.get("categories") or {}).get("performance") or {}).get("score")
            if score is None or data.get("runtimeError"):
                err = data.get("runtimeError") or {}
                perf["pages"].append({"url": url, "score": None, "error": (err.get("code") or "NO_SCORE") + ": " + str(err.get("message") or "Lighthouse returned no performance score")[:180]})
                print(f"lighthouse {url}: failed {perf['pages'][-1]['error']}", file=sys.stderr)
                continue
            rec = {"url": url, "score": round(score * 100),
                   "fcp": a["first-contentful-paint"].get("displayValue"), "lcp": a["largest-contentful-paint"].get("displayValue"),
                   "tbt": a["total-blocking-time"].get("displayValue"), "cls": a["cumulative-layout-shift"].get("displayValue"),
                   "si": a["speed-index"].get("displayValue"),
                   "failed_audits": []}
            for aid, au in a.items():
                if au.get("score") is not None and au["score"] < 0.9 and au.get("scoreDisplayMode") in ("numeric", "binary", "metricSavings"):
                    rec["failed_audits"].append({"id": aid, "title": au["title"], "display": au.get("displayValue", ""), "score": au["score"]})
            perf["pages"].append(rec)
        except Exception as e:
            perf["pages"].append({"url": url, "score": None, "error": str(e)[:200]})
        print(f"lighthouse {url}: {perf['pages'][-1].get('score')}", file=sys.stderr)

# ================================================================ scoring
AREAS = [A_HTTP, A_IDX, A_SD, A_COPY, A_FR, A_LINK, A_IMG]
checks = {A_HTTP: http_checks, A_IDX: idx_checks, A_SD: sd_checks, A_COPY: copy_checks, A_FR: fr_checks, A_LINK: link_checks, A_IMG: img_checks}
scores = {}
area_stats = {}
for a in AREAS:
    errs = [x for x in issues if x["area"] == a and x["severity"] == "error"]
    warns = [x for x in issues if x["area"] == a and x["severity"] == "warning"]
    n = max(1, checks[a])
    penalty = len(errs) + 0.5 * len(warns)
    sc = 100 if not errs and not warns else max(0, min(99, int(100 * (1 - penalty / n))))
    scores[a] = sc
    area_stats[a] = {"checks": checks[a], "errors": len(errs), "warnings": len(warns), "urls_with_errors": len({x["url"] for x in errs})}
if perf["ran"] and perf["pages"]:
    vals = [p["score"] for p in perf["pages"] if p.get("score") is not None]
    # A failed Lighthouse run is not a zero. Leave the area unscored so the compare step fails loudly.
    scores[A_PERF] = int(sum(vals) / len(vals)) if vals and len(vals) == len(perf["pages"]) else None
else:
    scores[A_PERF] = None

# ================================================================ outputs
def sev_rank(x): return 0 if x["severity"] == "error" else 1
report_path = os.path.join(OUT, f"report-{STAMP}.md")
fixes = {
    "generated": NOW.isoformat(),
    "base": BASE,
    "today_et": str(TODAY),
    "current_weekend": {"friday": str(fri), "sunday": str(sun)},
    "sitemaps": sitemap_meta,
    "sitemap_url_count": len(sitemap_list),
    "internal_link_targets_outside_sitemap": len(extra_links),
    "images_checked": len(img_urls),
    "scores": scores,
    "score_rules": "Per area: 100 only if zero errors and zero warnings. Otherwise min(99, floor(100 * (1 - (errors + 0.5*warnings) / checks))). Performance: mean Lighthouse mobile performance score of the 5 key pages.",
    "area_stats": area_stats,
    "structured_data_types": dict(sd_inventory),
    "inbound_links": inbound_counts,
    "orphans": orphans,
    "low_inbound_under_3": low,
    "linked_pages_not_in_sitemap": not_in_sitemap,
    "freshness_notes": fresh_notes,
    "structured_data_notes": sd_notes,
    "performance": perf,
    "issues": sorted(issues, key=lambda x: (x["area"], sev_rank(x), x["url"])),
}
for fp in (os.path.join(OUT, "fixes.json"), os.path.join(OUT, "fixes-" + STAMP + ".json")):
    with open(fp, "w") as f:
        json.dump(fixes, f, indent=2, default=str)

L = []
L.append(f"# ShoreList production QA gate: {NOW.strftime('%a %b %d, %Y %I:%M %p')} ET\n")
L.append(f"Base: {BASE}. Sitemaps: {', '.join(sitemap_urls)} ({len(sitemap_list)} URLs). Internal link targets outside the sitemap checked: {len(extra_links)}. Unique images checked: {len(img_urls)}. Today (ET): {TODAY}. Current weekend: Fri {fri} to Sun {sun}.\n")
L.append("## Scores\n")
L.append("| Area | Score | Checks | Errors | Warnings |\n|---|---|---|---|---|")
for a in AREAS:
    s = area_stats[a]
    L.append(f"| {a} | {scores[a]}/100 | {s['checks']} | {s['errors']} | {s['warnings']} |")
L.append(f"| {A_PERF} | {str(scores[A_PERF]) + '/100' if scores[A_PERF] is not None else 'skipped'} | {len(perf['pages'])} | | |")
L.append("\nScore rule: 100 only when an area has zero errors and zero warnings. Otherwise score = min(99, floor(100 x (1 - (errors + 0.5 x warnings) / checks))). Performance score = mean Lighthouse mobile performance score across the key pages.\n")
L.append("Rules applied: sitemap URLs must return 200 with no redirect and be canonical to themselves; internal links must not return 4xx/5xx or redirect (single redirects and chains are both errors); titles 30 to 60 chars and unique; meta descriptions 70 to 160 chars and unique; exactly one H1; canonical present; no noindex on sitemap pages; robots.txt must not block sitemap URLs and must list the sitemap. Warnings (half weight): http or www internal links, missing lang, missing recommended fields, no JSON-LD, empty alt on images not marked decorative, inbound links under 3.\n")

for a in AREAS + [A_PERF]:
    L.append(f"\n## {a}: {scores[a] if scores[a] is not None else 'skipped'}{'' if scores[a] is None else '/100'}\n")
    if a == A_PERF:
        if perf["note"]:
            L.append(perf["note"])
        if perf["pages"]:
            L.append("| Page | Perf | FCP | LCP | TBT | CLS | Speed Index |\n|---|---|---|---|---|---|---|")
            for p in perf["pages"]:
                if p.get("score") is None:
                    L.append(f"| {p['url']} | error: {p.get('error')} | | | | | |")
                else:
                    L.append(f"| {p['url']} | {p['score']} | {p['fcp']} | {p['lcp']} | {p['tbt']} | {p['cls']} | {p['si']} |")
            for p in perf["pages"]:
                if p.get("failed_audits"):
                    L.append(f"\nFailing or weak audits on {p['url']}:")
                    for fa in p["failed_audits"]:
                        L.append(f"- {fa['title']} ({fa['id']}): {fa['display']}")
        continue
    if a == A_SD:
        L.append("JSON-LD types found: " + ", ".join(f"{k} {v}" for k, v in sd_inventory.most_common()) + "\n")
        for n in sd_notes:
            L.append(f"- {n}")
        if sd_notes:
            L.append("")
    if a == A_FR:
        for n in fresh_notes:
            L.append(f"- {n}")
        L.append("")
    if a == A_LINK:
        L.append(f"Orphans (0 inbound): {len(orphans)}. Under 3 inbound: {len(low)}. Linked internal pages not in any sitemap: {len(not_in_sitemap)}.\n")
        if not_in_sitemap:
            L.append("Linked but not in sitemap: " + ", ".join(not_in_sitemap) + "\n")
    ai = [x for x in issues if x["area"] == a]
    if not ai:
        L.append("No issues.")
    for sev in ("error", "warning"):
        grp = sorted([x for x in ai if x["severity"] == sev], key=lambda x: x["url"])
        if not grp: continue
        L.append(f"### {'Errors' if sev == 'error' else 'Warnings'} ({len(grp)})\n")
        for x in grp:
            L.append(f"- {x['url']}: {x['issue']}")
        L.append("")
    if a == A_LINK:
        L.append("### Inbound link counts (distinct linking sitemap pages)\n")
        L.append("| Page | Inbound |\n|---|---|")
        for u in sorted(sitemap_list, key=lambda u: (inbound_counts[u], u)):
            L.append(f"| {u} | {inbound_counts[u]} |")

with open(report_path, "w") as f:
    f.write("\n".join(L) + "\n")

print(json.dumps({"report": report_path, "scores": scores, "stats": area_stats, "issues": len(issues)}, indent=1))
