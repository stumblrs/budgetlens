"""Parser for 2022 and 2023 Zonal Intervention Project (ZIP) Excel schedules."""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path
from typing import Any

from ingestion.parsers.ooxml_utils import col_letters_to_index, parse_number, read_xlsx_sheets
from ingestion.parsers.pdf_parser import infer_sector

_ZIP_CODE_RE = re.compile(r"^ZIP\s*20\d{2}\s*\d+$", re.IGNORECASE)
_SENATORIAL_RE = re.compile(r"\bSENATORIAL(?:\s+DIST(?:RICT)?)?\b", re.IGNORECASE)
_FED_CONS_RE = re.compile(r"\bFED(?:ERAL)?\.?\s+CON(?:ST(?:ITUENCY)?|T)\b", re.IGNORECASE)
_XL_MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_XL_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"


def _normalize_zip_code(raw: str) -> str:
    return re.sub(r"\s+", "", (raw or "").strip().upper())


def _infer_constituency_scope(title: str, explicit_scope: str | None = None) -> str:
    if explicit_scope:
        return explicit_scope
    if _SENATORIAL_RE.search(title):
        return "SENATORIAL"
    if _FED_CONS_RE.search(title):
        return "FEDERAL_CONSTITUENCY"
    return "UNCATEGORISED"


def _read_visible_zip_codes_by_sheet(path: Path) -> dict[str, set[str]]:
    """Return ZIP codes on unhidden rows for Excel AutoFilter-filtered worksheets."""
    visible_by_sheet: dict[str, set[str]] = {}
    with zipfile.ZipFile(path, "r") as z:
        names = set(z.namelist())
        ns = {"s": _XL_MAIN_NS}
        shared: list[str] = []
        if "xl/sharedStrings.xml" in names:
            ss_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("s:si", ns):
                shared.append("".join(t.text or "" for t in si.findall(".//s:t", ns)))
        wb_root = ET.fromstring(z.read("xl/workbook.xml"))
        rel_root = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rmap = {
            el.attrib["Id"]: ("xl/" + el.attrib["Target"].lstrip("/") if not el.attrib["Target"].lstrip("/").startswith("xl/") else el.attrib["Target"].lstrip("/"))
            for el in rel_root
            if el.attrib.get("Id") and el.attrib.get("Target")
        }
        for sh_el in wb_root.findall(".//s:sheet", ns):
            sname = sh_el.attrib.get("name", "")
            if sname not in {"Senatorial", "Fed Cons", "Copy of Non Classified ZIPs"}:
                continue
            rid = sh_el.attrib.get(f"{{{_XL_REL_NS}}}id", "")
            target = rmap.get(rid, "")
            if not target or target not in names:
                continue
            sh_root = ET.fromstring(z.read(target))
            codes: set[str] = set()
            for r_el in sh_root.findall(".//s:sheetData/s:row", ns):
                if r_el.attrib.get("hidden") in {"1", "true"}:
                    continue
                for c_el in r_el.findall("s:c", ns):
                    ci = col_letters_to_index(c_el.attrib.get("r", ""))
                    if ci > 2:
                        continue
                    v_el = c_el.find("s:v", ns)
                    if v_el is None or v_el.text is None:
                        continue
                    val = (
                        shared[int(v_el.text)]
                        if c_el.attrib.get("t") == "s" and v_el.text.isdigit() and int(v_el.text) < len(shared)
                        else v_el.text
                    )
                    norm = _normalize_zip_code(val)
                    if _ZIP_CODE_RE.match(norm):
                        codes.add(norm)
            visible_by_sheet[sname] = codes
    return visible_by_sheet


def parse_2022_zip(path: Path) -> dict[str, Any]:
    """Parse 2022-ZIP-9.xlsx into normalized ZIP records plus ministry summary rows."""
    sheets = read_xlsx_sheets(path)
    rows = sheets.get("Table 1") or next(iter(sheets.values()), [])

    ministry_summary: list[dict[str, Any]] = []
    records: list[dict[str, Any]] = []
    seen_codes: set[str] = set()

    for row in rows:
        c0 = row[0] if len(row) > 0 else ""
        norm_code = _normalize_zip_code(c0)
        if c0.isdigit() and len(row) >= 8:
            amt = parse_number(row[7])
            if row[1] and amt is not None:
                ministry_summary.append({"sn": int(c0), "ministry": row[1], "amountNaira": int(round(amt))})
            continue

        if not _ZIP_CODE_RE.match(norm_code):
            continue

        title = row[2] if len(row) > 2 else ""
        proj_type = (row[3] if len(row) > 3 else "NEW").upper()
        amt_f = parse_number(row[4] if len(row) > 4 else "")
        agency = row[5] if len(row) > 5 else ""
        ministry = row[8] if len(row) > 8 else (row[-1] if row else "")
        if not title or amt_f is None or amt_f <= 0:
            continue
        if norm_code in seen_codes:
            continue
        seen_codes.add(norm_code)
        scope = _infer_constituency_scope(title)
        records.append(
            {
                "id": f"ZIP-2022-{norm_code}",
                "projectCode": norm_code,
                "projectName": title,
                "projectType": "NEW" if "NEW" in proj_type else "ONGOING",
                "amountNaira": int(round(amt_f)),
                "agency": agency or ministry,
                "ministry": ministry,
                "sector": infer_sector(ministry or agency, title),
                "financialYear": 2022,
                "isZip": True,
                "constituencyScope": scope,
                "sourceFilename": path.name,
            }
        )

    return {
        "financialYear": 2022,
        "sourceFilename": path.name,
        "recordCount": len(records),
        "totalAmountNaira": sum(r["amountNaira"] for r in records),
        "ministrySummaryCount": len(ministry_summary),
        "ministrySummaryTotalNaira": sum(m["amountNaira"] for m in ministry_summary),
        "ministrySummary": ministry_summary,
        "records": records,
    }


def parse_2023_zip(path: Path) -> dict[str, Any]:
    """Parse 2023-ZIP.xlsx, reconciling Senatorial/Fed Cons scopes against summary totals."""
    sheets = read_xlsx_sheets(path)
    visible = _read_visible_zip_codes_by_sheet(path)
    senatorial_codes = visible.get("Senatorial", set())
    fed_cons_codes = visible.get("Fed Cons", set())
    uncat_codes = visible.get("Copy of Non Classified ZIPs", set())

    base_rows = sheets.get("ZIP wo headers") or sheets.get("All ZIP") or []
    records: list[dict[str, Any]] = []
    seen_codes: set[str] = set()

    for row in base_rows:
        # 'ZIP wo headers' / 'All ZIP' start at col 1 (col 0 is empty or '1')
        code_raw = ""
        code_idx = -1
        for i in range(min(3, len(row))):
            cand = _normalize_zip_code(row[i])
            if _ZIP_CODE_RE.match(cand):
                code_raw = cand
                code_idx = i
                break
        if not code_raw or code_raw in seen_codes:
            continue

        title = row[code_idx + 1] if len(row) > code_idx + 1 else ""
        proj_type = (row[code_idx + 2] if len(row) > code_idx + 2 else "NEW").upper()
        amt_raw = row[code_idx + 3] if len(row) > code_idx + 3 else ""
        amt_f = parse_number(amt_raw)
        agency = row[code_idx + 4] if len(row) > code_idx + 4 else ""
        ministry = row[code_idx + 5] if len(row) > code_idx + 5 else ""

        # Handle shifted/combined cells like "53,000,000 MAIN MINISTRY"
        if amt_f is None and agency:
            mixed_m = re.match(r"^([\d,]+(?:\.\d+)?)\s+(.+)$", agency.strip())
            if mixed_m:
                amt_f = parse_number(mixed_m.group(1))
                agency = mixed_m.group(2).strip()

        if not title or amt_f is None or amt_f <= 0:
            continue
        seen_codes.add(code_raw)

        explicit_scope = None
        if code_raw in senatorial_codes and code_raw not in fed_cons_codes:
            explicit_scope = "SENATORIAL"
        elif code_raw in fed_cons_codes and code_raw not in senatorial_codes:
            explicit_scope = "FEDERAL_CONSTITUENCY"
        elif code_raw in uncat_codes:
            explicit_scope = "UNCATEGORISED"

        scope = _infer_constituency_scope(title, explicit_scope)
        records.append(
            {
                "id": f"ZIP-2023-{code_raw}",
                "projectCode": code_raw,
                "projectName": title,
                "projectType": "NEW" if "NEW" in proj_type else "ONGOING",
                "amountNaira": int(round(amt_f)),
                "agency": agency or ministry,
                "ministry": ministry,
                "sector": infer_sector(ministry or agency, title),
                "financialYear": 2023,
                "isZip": True,
                "constituencyScope": scope,
                "sourceFilename": path.name,
            }
        )

    summary_rows = []
    for r in sheets.get("2023 ZIP Summary Sheet", []):
        if len(r) >= 4 and r[1] and parse_number(r[2]) is not None:
            summary_rows.append(
                {
                    "category": r[1],
                    "amountNaira": int(round(parse_number(r[2]) or 0)),
                    "count": int(round(parse_number(r[3]) or 0)),
                }
            )

    scope_counts: dict[str, int] = {}
    scope_totals: dict[str, int] = {}
    for rec in records:
        sc = rec["constituencyScope"]
        scope_counts[sc] = scope_counts.get(sc, 0) + 1
        scope_totals[sc] = scope_totals.get(sc, 0) + rec["amountNaira"]

    return {
        "financialYear": 2023,
        "sourceFilename": path.name,
        "recordCount": len(records),
        "totalAmountNaira": sum(r["amountNaira"] for r in records),
        "scopeCounts": scope_counts,
        "scopeTotalsNaira": scope_totals,
        "officialSummaryRows": summary_rows,
        "records": records,
    }
