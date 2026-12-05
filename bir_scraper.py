#!/usr/bin/env python3
"""
Budget Office of the Federation — Quarterly Budget Implementation Report (BIR) Scraper

Crawls:
    https://budgetoffice.gov.ng/index.php/resources/internal-resources/reports/quarterly-budget-implementation
and downloads all yearly BIR PDFs into:
    bir_pdfs/<year>/<slug>.pdf
    bir_pdfs/manifest.json

Safe to re-run: existing valid PDFs (%PDF-) are skipped automatically.
"""

import argparse
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urljoin, urlparse

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE = "https://budgetoffice.gov.ng"
INDEX_URL = (
    "https://budgetoffice.gov.ng/index.php/resources/internal-resources/"
    "reports/quarterly-budget-implementation"
)
POLICY_URL = (
    "https://budgetoffice.gov.ng/index.php/resources/internal-resources/"
    "policy-documents"
)

YEAR_PAGE_RE = re.compile(r"/((?:1999|20\d{2}))-budget-implementation-reports?/?$", re.I)
POLICY_CAT_RE = re.compile(r"/policy-documents/([a-z0-9_-]+)/?$", re.I)


def make_session(insecure: bool = False) -> requests.Session:
    s = requests.Session()
    s.headers.update(
        {
            "User-Agent": "CitizenWatch-BIR-Fetcher/1.0 (public budget execution data)",
            "Accept": "text/html,application/pdf,*/*",
        }
    )
    retry = Retry(
        total=5,
        backoff_factor=1.5,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET", "HEAD"),
    )
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.mount("http://", HTTPAdapter(max_retries=retry))
    if insecure:
        s.verify = False
        requests.packages.urllib3.disable_warnings()
    return s


def discover_year_pages(session: requests.Session, timeout: int) -> list[tuple[int, str]]:
    r = session.get(INDEX_URL, timeout=timeout)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    found: dict[int, str] = {}
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        m = YEAR_PAGE_RE.search(href)
        if m:
            yr = int(m.group(1))
            found[yr] = urljoin(BASE, href)
    return sorted(found.items(), reverse=True)


def _extract_download_docs(
    soup: BeautifulSoup,
    page_url: str,
    year: int,
    seen_urls: set[str],
    path_prefix: str | None = None,
) -> list[dict[str, str | int]]:
    docs: list[dict[str, str | int]] = []
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if not href.lower().rstrip("/").endswith("/download"):
            continue
        full_url = urljoin(BASE, href)
        if path_prefix and not urlparse(full_url).path.rstrip("/").startswith(path_prefix + "/"):
            continue
        if full_url in seen_urls:
            continue
        seen_urls.add(full_url)
        parts = [p for p in urlparse(full_url).path.split("/") if p and p != "index.php" and p != "download"]
        slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", parts[-1] if parts else f"bir-{year}").strip("-")
        title = a.get_text(" ", strip=True)
        if not title or title.lower() == "download":
            title = slug.replace("-", " ").title()
        docs.append(
            {
                "financialYear": year,
                "title": title,
                "slug": slug,
                "downloadUrl": full_url,
                "sourcePage": page_url,
            }
        )
    return docs


def discover_downloads_for_year(
    session: requests.Session, year: int, year_url: str, timeout: int
) -> list[dict[str, str | int]]:
    r = session.get(year_url, timeout=timeout)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    return _extract_download_docs(soup, year_url, year, set())


def discover_downloads_paginated(
    session: requests.Session,
    start_url: str,
    year: int,
    timeout: int,
    delay: float = 0.5,
    max_pages: int = 50,
) -> list[dict[str, str | int]]:
    """Crawl a paginated Budget Office listing via ?start=<offset> links."""
    parsed_start = urlparse(start_url)
    base_path = parsed_start.path.rstrip("/")
    start_qs = parse_qs(parsed_start.query)
    initial_raw = start_qs.get("start", ["0"])[0]
    initial_offset = int(initial_raw) if initial_raw.isdigit() else 0

    pending: dict[int, str] = {initial_offset: start_url}
    visited_offsets: set[int] = set()
    seen_urls: set[str] = set()
    docs: list[dict[str, str | int]] = []

    while pending and len(visited_offsets) < max_pages:
        offset = min(pending)
        page_url = pending.pop(offset)
        visited_offsets.add(offset)

        r = session.get(page_url, timeout=timeout)
        r.raise_for_status()
        soup = BeautifulSoup(r.text, "html.parser")

        new_docs = _extract_download_docs(soup, page_url, year, seen_urls, path_prefix=base_path)
        docs.extend(new_docs)

        for a in soup.find_all("a", href=True):
            cand = urljoin(page_url, a["href"].strip())
            p = urlparse(cand)
            if p.path.rstrip("/") != base_path:
                continue
            qs = parse_qs(p.query)
            if "rCH" in qs:
                continue
            start_vals = qs.get("start")
            if start_vals and start_vals[0].isdigit():
                next_off = int(start_vals[0])
                if next_off not in visited_offsets and next_off not in pending:
                    clean_params: dict[str, str] = {}
                    if "layout" in qs and qs["layout"]:
                        clean_params["layout"] = qs["layout"][0]
                    clean_params["start"] = str(next_off)
                    clean_query = urlencode(clean_params)
                    pending[next_off] = p._replace(query=clean_query, fragment="").geturl()

        print(f"  Page offset={offset}: +{len(new_docs)} document(s) (total {len(docs)})", flush=True)
        if pending and delay:
            time.sleep(delay)

    return docs


def is_valid_pdf(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size < 1024:
        return False
    with open(path, "rb") as f:
        return f.read(5) == b"%PDF-"


def download_pdf(session: requests.Session, url: str, dest: Path, timeout: int) -> tuple[bool, str]:
    if is_valid_pdf(dest):
        return True, "skipped (already exists)"
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".pdf.part")
    try:
        with session.get(url, stream=True, timeout=timeout) as r:
            r.raise_for_status()
            with open(tmp, "wb") as f:
                for chunk in r.iter_content(chunk_size=65536):
                    if chunk:
                        f.write(chunk)
        if not is_valid_pdf(tmp):
            tmp.unlink(missing_ok=True)
            return False, "not a valid %PDF- file"
        tmp.replace(dest)
        return True, f"downloaded ({dest.stat().st_size:,} bytes)"
    except Exception as exc:
        tmp.unlink(missing_ok=True)
        return False, str(exc)


def discover_policy_categories(session: requests.Session, timeout: int) -> list[tuple[str, str]]:
    r = session.get(POLICY_URL, timeout=timeout)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "html.parser")
    found: dict[str, str] = {}
    for a in soup.find_all("a", href=True):
        href = a["href"].split("?")[0].strip()
        m = POLICY_CAT_RE.search(href)
        if m:
            cat = m.group(1).lower()
            found[cat] = urljoin(BASE, href)
    return sorted(found.items())


def main() -> None:
    ap = argparse.ArgumentParser(description="Download Budget Office Quarterly BIR, Policy, or Paginated Sector PDFs.")
    ap.add_argument("--source", choices=("bir", "policy", "url"), default="policy", help="Which Budget Office archive to scrape (default: policy)")
    ap.add_argument("--url", default=None, help="Starting listing URL when --source=url")
    ap.add_argument("--out", default=None, help="Output directory (defaults to bir_pdfs, policy_pdfs, or downloaded_pdfs)")
    ap.add_argument("--year", type=int, help="Only fetch a single fiscal year (bir mode) or tag URL mode")
    ap.add_argument("--delay", type=float, default=0.5, help="Pause between requests in seconds")
    ap.add_argument("--timeout", type=int, default=90)
    ap.add_argument("--list-only", action="store_true", help="Discover and write manifest.json without downloading")
    ap.add_argument("--insecure", action="store_true", help="Disable TLS verification if needed")
    args = ap.parse_args()

    if args.source == "url" and not args.url:
        ap.error("--url is required when --source=url")

    default_out = {"policy": "policy_pdfs", "bir": "bir_pdfs", "url": "downloaded_pdfs"}[args.source]
    out = Path(args.out or default_out)
    out.mkdir(parents=True, exist_ok=True)
    session = make_session(insecure=args.insecure)

    manifest_docs: list[dict[str, str | int]] = []
    if args.source == "url":
        year_match = re.search(r"\b(1999|20\d{2})\b", args.url)
        year = args.year if args.year is not None else (int(year_match.group(1)) if year_match else 0)
        print(f"Discovering paginated documents from {args.url} ...", flush=True)
        docs = discover_downloads_paginated(session, args.url, year, args.timeout, delay=args.delay)
        total = len(docs)
        print(f"Found {total} document(s).", flush=True)
        for idx, doc in enumerate(docs, 1):
            dest = out / f"{doc['slug']}.pdf"
            doc["localPath"] = str(dest)
            if not args.list_only:
                ok, status = download_pdf(session, str(doc["downloadUrl"]), dest, args.timeout)
                doc["status"] = "ok" if ok else f"error: {status}"
                print(f"  [{idx}/{total}] {dest.name}: {status}", flush=True)
                if args.delay and not status.startswith("skipped"):
                    time.sleep(args.delay)
            else:
                doc["status"] = "listed"
            manifest_docs.append(doc)
        source_url = args.url
    elif args.source == "policy":
        print(f"Discovering Policy Document categories from {POLICY_URL} ...")
        cats = discover_policy_categories(session, args.timeout)
        print(f"Found {len(cats)} category page(s): {[c for c, _ in cats]}")
        for cat, curl in cats:
            docs = discover_downloads_for_year(session, 0, curl, args.timeout)
            print(f"  Category [{cat.upper()}]: {len(docs)} document(s)")
            for doc in docs:
                doc["category"] = cat
                dest = out / cat / f"{doc['slug']}.pdf"
                doc["localPath"] = str(dest)
                if not args.list_only:
                    ok, status = download_pdf(session, str(doc["downloadUrl"]), dest, args.timeout)
                    doc["status"] = "ok" if ok else f"error: {status}"
                    print(f"    -> {dest.name}: {status}")
                    if args.delay:
                        time.sleep(args.delay)
                else:
                    doc["status"] = "listed"
                manifest_docs.append(doc)
            if args.delay:
                time.sleep(args.delay)
        source_url = POLICY_URL
    else:
        print(f"Discovering BIR year pages from {INDEX_URL} ...")
        year_pages = discover_year_pages(session, args.timeout)
        if args.year:
            year_pages = [(y, u) for y, u in year_pages if y == args.year]
        print(f"Found {len(year_pages)} year page(s): {[y for y, _ in year_pages]}")

        for yr, yurl in year_pages:
            docs = discover_downloads_for_year(session, yr, yurl, args.timeout)
            print(f"  FY {yr}: {len(docs)} document(s)")
            for doc in docs:
                dest = out / str(yr) / f"{doc['slug']}.pdf"
                doc["localPath"] = str(dest)
                if not args.list_only:
                    ok, status = download_pdf(session, str(doc["downloadUrl"]), dest, args.timeout)
                    doc["status"] = "ok" if ok else f"error: {status}"
                    print(f"    -> {dest.name}: {status}")
                    if args.delay:
                        time.sleep(args.delay)
                else:
                    doc["status"] = "listed"
                manifest_docs.append(doc)
            if args.delay:
                time.sleep(args.delay)
        source_url = INDEX_URL

    manifest = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": source_url,
        "totalDocuments": len(manifest_docs),
        "documents": manifest_docs,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"\nDone. Manifest saved to {out / 'manifest.json'} ({len(manifest_docs)} documents).")


if __name__ == "__main__":
    main()
