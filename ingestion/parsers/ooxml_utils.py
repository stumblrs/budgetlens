"""Shared OOXML spreadsheet/document readers and selective PDF OCR helpers."""

from __future__ import annotations

import hashlib
import re
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

from ingestion.parsers.ocr_engine import ocr_pdf_pages

_CELL_COL_RE = re.compile(r"^([A-Z]+)")
_XL_MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
_XL_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
_WORD_MAIN_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def col_letters_to_index(cell_ref: str) -> int:
    """Convert an Excel cell reference (e.g. 'AA12') into a 0-based column index."""
    m = _CELL_COL_RE.match((cell_ref or "").strip().upper())
    if not m:
        return 0
    idx = 0
    for ch in m.group(1):
        idx = idx * 26 + (ord(ch) - 64)
    return max(0, idx - 1)


def parse_number(raw: Any) -> float | None:
    """Parse formatted/scientific numbers cleanly; return None for blank/non-numeric strings."""
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    s = str(raw).strip()
    if not s or s in {"-", "--", "N/A", "NA", "NIL", "NONE"}:
        return None
    negative = False
    if s.startswith("(") and s.endswith(")"):
        negative = True
        s = s[1:-1].strip()
    s = (
        s.replace("\u20a6", "")
        .replace("NGN", "")
        .replace("USD", "")
        .replace("$", "")
        .replace(",", "")
        .replace("=N=", "")
        .strip()
    )
    if s.startswith(("N ", "N.")):
        s = s[2:].strip()
    if not s:
        return None
    try:
        val = float(s)
        return -val if negative else val
    except ValueError:
        return None


def excel_serial_to_iso(raw: Any) -> str | None:
    """Convert Excel serial date or date-string to ISO YYYY-MM-DD when plausible."""
    if raw is None:
        return None
    s = str(raw).strip()
    if not s:
        return None
    num = parse_number(s)
    if num is not None and 20000 <= num <= 70000:
        dt = datetime(1899, 12, 30, tzinfo=timezone.utc) + timedelta(days=int(num))
        return dt.strftime("%Y-%m-%d")
    for fmt in ("%d.%m.%Y", "%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%d/%m/%y"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return s


def read_xlsx_sheets(path: Path) -> dict[str, list[list[str]]]:
    """Read all worksheets in an .xlsx archive with positional column alignment."""
    sheets_out: dict[str, list[list[str]]] = {}
    with zipfile.ZipFile(path, "r") as z:
        names = set(z.namelist())
        ns = {"s": _XL_MAIN_NS}
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in names:
            ss_root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("s:si", ns):
                shared_strings.append("".join(t.text or "" for t in si.findall(".//s:t", ns)))

        wb_root = ET.fromstring(z.read("xl/workbook.xml"))
        rel_map: dict[str, str] = {}
        if "xl/_rels/workbook.xml.rels" in names:
            rel_root = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
            for el in rel_root:
                rid = el.attrib.get("Id")
                target = el.attrib.get("Target", "")
                if rid and target:
                    target = target.lstrip("/")
                    if not target.startswith("xl/"):
                        target = f"xl/{target}"
                    rel_map[rid] = target

        for sh_el in wb_root.findall(".//s:sheet", ns):
            sheet_name = sh_el.attrib.get("name", "Sheet")
            rid = sh_el.attrib.get(f"{{{_XL_REL_NS}}}id", "")
            target = rel_map.get(rid, "")
            if not target or target not in names:
                continue
            sh_root = ET.fromstring(z.read(target))
            rows: list[list[str]] = []
            for r_el in sh_root.findall(".//s:sheetData/s:row", ns):
                row_map: dict[int, str] = {}
                next_col = 0
                for c_el in r_el.findall("s:c", ns):
                    ref = c_el.attrib.get("r", "")
                    ci = col_letters_to_index(ref) if ref else next_col
                    next_col = ci + 1
                    ctype = c_el.attrib.get("t", "")
                    v_el = c_el.find("s:v", ns)
                    if v_el is None or v_el.text is None:
                        is_el = c_el.find("s:is", ns)
                        val = (
                            "".join(t.text or "" for t in is_el.findall(".//s:t", ns))
                            if is_el is not None
                            else ""
                        )
                    elif ctype == "s":
                        try:
                            sidx = int(v_el.text)
                            val = shared_strings[sidx] if 0 <= sidx < len(shared_strings) else v_el.text
                        except ValueError:
                            val = v_el.text
                    else:
                        val = v_el.text
                    cleaned = re.sub(r"\s+", " ", val.replace("\xa0", " ")).strip()
                    if cleaned:
                        row_map[ci] = cleaned
                if row_map:
                    max_col = max(row_map.keys())
                    rows.append([row_map.get(i, "") for i in range(max_col + 1)])
            sheets_out[sheet_name] = rows
    return sheets_out


def read_docx_content(path: Path) -> dict[str, Any]:
    """Extract ordered paragraphs and tables from word/document.xml without python-docx."""
    w_tag = f"{{{_WORD_MAIN_NS}}}"
    paragraphs: list[str] = []
    tables: list[list[list[str]]] = []

    def _text_of(el: ET.Element) -> str:
        parts = [t.text or "" for t in el.iter(f"{w_tag}t")]
        return re.sub(r"\s+", " ", "".join(parts).replace("\xa0", " ")).strip()

    with zipfile.ZipFile(path, "r") as z:
        if "word/document.xml" not in z.namelist():
            return {"paragraphs": [], "tables": []}
        root = ET.fromstring(z.read("word/document.xml"))
        body = root.find(f"{w_tag}body")
        if body is None:
            return {"paragraphs": [], "tables": []}
        for child in body:
            if child.tag == f"{w_tag}p":
                txt = _text_of(child)
                if txt:
                    paragraphs.append(txt)
            elif child.tag == f"{w_tag}tbl":
                tbl_rows: list[list[str]] = []
                for tr in child.findall(f"{w_tag}tr"):
                    cells = [_text_of(tc) for tc in tr.findall(f"{w_tag}tc")]
                    if any(cells):
                        tbl_rows.append(cells)
                if tbl_rows:
                    tables.append(tbl_rows)
    return {"paragraphs": paragraphs, "tables": tables}


def extract_pdf_pages_with_selective_ocr(
    pdf_path: Path,
    dpi: int = 180,
    min_native_chars: int = 40,
) -> tuple[list[dict[str, Any]], int]:
    """Extract PDF page text using native PyMuPDF text and WinRT OCR only on sparse image pages."""
    doc = fitz.open(str(pdf_path))
    try:
        total_pages = len(doc)
        native_texts: list[str] = []
        sparse_indices: list[int] = []
        for idx in range(total_pages):
            page = doc[idx]
            txt = page.get_text("text").strip()
            native_texts.append(txt)
            if len(txt) < min_native_chars and len(page.get_images()) > 0:
                sparse_indices.append(idx)
    finally:
        doc.close()

    ocr_map: dict[int, dict[str, Any]] = {}
    if sparse_indices:
        ocr_map = ocr_pdf_pages(
            pdf_path,
            page_indices=sparse_indices,
            dpi=dpi,
            verbose=True,
        )

    pages: list[dict[str, Any]] = []
    ocr_used_count = 0
    for idx in range(total_pages):
        pno = idx + 1
        native = native_texts[idx]
        if idx in sparse_indices and pno in ocr_map:
            ocr_txt = str(ocr_map[pno].get("text") or "").strip()
            final_text = ocr_txt if len(ocr_txt) > len(native) else native
            ocr_used = len(ocr_txt) > len(native)
            if ocr_used:
                ocr_used_count += 1
        else:
            final_text = native
            ocr_used = False
        pages.append(
            {
                "page": pno,
                "text": final_text,
                "ocrUsed": ocr_used,
                "charCount": len(final_text),
            }
        )
    return pages, ocr_used_count


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1048576), b""):
            h.update(chunk)
    return f"sha256:{h.hexdigest()}"
