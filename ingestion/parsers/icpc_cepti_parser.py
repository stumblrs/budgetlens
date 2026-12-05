"""Parsers for ICPC CEPTI reports, BOLD 2023 analysis, and ICPC ongoing court docket."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

from ingestion.parsers.entity_normalizer import normalize_mda_name
from ingestion.parsers.ooxml_utils import extract_pdf_pages_with_selective_ocr, parse_number

_CASE_START_RE = re.compile(r"^(\d{1,4})\.\s*(.+)$", re.DOTALL)
_SUIT_NO_RE = re.compile(r"\b([A-Z]{1,6}(?:/[A-Z0-9]{1,8}){1,4})\b")
_MDA_HINT_RE = re.compile(
    r"(FEDERAL\s+MINISTRY\s+OF\s+[A-Z0-9\s,&/-]+|MINISTRY\s+OF\s+[A-Z0-9\s,&/-]+|"
    r"OFFICE\s+OF\s+THE\s+[A-Z0-9\s,&/-]+|NIGERIAN\s+[A-Z0-9\s,&/-]+|"
    r"INDUSTRIAL\s+TRAINING\s+FUND|NATIONAL\s+[A-Z0-9\s,&/-]+|FCT|UBEC|NDDC|NHIS|NPHCDA|POLICE)",
    re.IGNORECASE,
)


def chunk_pages_text(
    pages: list[dict[str, Any]],
    *,
    doc_id: str,
    doc_title: str,
    doc_family: str,
    audit_years: str,
    primary_year: int | None,
    source_sha256: str,
    chunk_size: int = 1200,
    overlap: int = 200,
) -> list[dict[str, Any]]:
    """Split extracted PDF pages into overlapping searchable text chunks with page provenance."""
    chunks: list[dict[str, Any]] = []
    step = max(200, chunk_size - overlap)
    for page_obj in pages:
        text = re.sub(r"\s+", " ", str(page_obj.get("text") or "")).strip()
        if len(text) < 25:
            continue
        pno = int(page_obj["page"])
        ocr_used = bool(page_obj.get("ocrUsed"))
        cidx = 0
        pos = 0
        while pos < len(text):
            snippet = text[pos : pos + chunk_size].strip()
            if len(snippet) >= 25:
                chunks.append(
                    {
                        "docId": doc_id,
                        "docTitle": doc_title,
                        "docFamily": doc_family,
                        "auditYears": audit_years,
                        "primaryYear": primary_year,
                        "pageNumber": pno,
                        "chunkIndex": cidx,
                        "ocrUsed": ocr_used,
                        "sha256": source_sha256,
                        "chunkText": snippet,
                    }
                )
                cidx += 1
            if pos + chunk_size >= len(text):
                break
            pos += step
    return chunks


def _extract_mda_from_defendant(defendant_block: str) -> str:
    m = _MDA_HINT_RE.search(defendant_block or "")
    if m:
        return re.sub(r"\s+", " ", m.group(1)).strip(" ,.;:-")
    return ""


def parse_icpc_ongoing_cases(pdf_path: Path) -> dict[str, Any]:
    """Parse 94-page ICPC Ongoing Cases List PDF via X-column + Y-band layout clustering."""
    doc = fitz.open(str(pdf_path))
    cases: list[dict[str, Any]] = []
    try:
        for page_idx in range(len(doc)):
            page = doc[page_idx]
            pno = page_idx + 1
            blocks = [
                (b[0], b[1], b[2], b[3], re.sub(r"\s+", " ", b[4]).strip())
                for b in page.get_text("blocks")
                if b[4].strip() and b[1] > 40
            ]
            left_blocks = sorted(
                [b for b in blocks if b[0] < 280],
                key=lambda x: x[1],
            )
            mid_blocks = [b for b in blocks if 280 <= b[0] < 540]
            right_blocks = [b for b in blocks if b[0] >= 540]

            # Group left blocks into individual case entries by leading S/N ("N.")
            grouped_left: list[dict[str, Any]] = []
            for b in left_blocks:
                txt = b[4]
                m = _CASE_START_RE.match(txt)
                if m and (txt.upper().find("FRN") >= 0 or int(m.group(1)) <= 1000):
                    grouped_left.append(
                        {
                            "num": int(m.group(1)),
                            "y0": b[1],
                            "y1": b[3],
                            "texts": [m.group(2).strip()],
                        }
                    )
                elif grouped_left and b[1] - grouped_left[-1]["y1"] < 90:
                    grouped_left[-1]["texts"].append(txt)
                    grouped_left[-1]["y1"] = max(grouped_left[-1]["y1"], b[3])

            for i, entry in enumerate(grouped_left):
                y_start = entry["y0"] - 14.0
                y_end = grouped_left[i + 1]["y0"] - 10.0 if i + 1 < len(grouped_left) else entry["y1"] + 95.0

                mid_txt = " ".join(
                    b[4] for b in sorted(mid_blocks, key=lambda x: x[1]) if y_start <= b[1] < y_end
                ).strip()
                right_txt = " ".join(
                    b[4] for b in sorted(right_blocks, key=lambda x: x[1]) if y_start <= b[1] < y_end
                ).strip()
                left_full = " ".join(entry["texts"]).strip()

                suit_m = _SUIT_NO_RE.search(mid_txt)
                charge_no = suit_m.group(1) if suit_m else ""
                mda_raw = _extract_mda_from_defendant(left_full)
                cases.append(
                    {
                        "caseId": f"ICPC-CASE-{entry['num']:04d}",
                        "caseNumber": entry["num"],
                        "caseTitle": left_full,
                        "mdaName": mda_raw,
                        "normMda": normalize_mda_name(mda_raw) if mda_raw else "",
                        "chargeNo": charge_no,
                        "courtAndJudge": mid_txt,
                        "offenceStatute": right_txt,
                        "statusLabel": "ONGOING_UNADJUDICATED",
                        "disclaimer": "Ongoing matter listed in ICPC public court docket; defendants are presumed innocent unless convicted by a court of competent jurisdiction.",
                        "pdfPage": pno,
                        "sourceFilename": pdf_path.name,
                    }
                )
    finally:
        doc.close()

    nums = [c["caseNumber"] for c in cases]
    return {
        "sourceFilename": pdf_path.name,
        "caseCount": len(cases),
        "minCaseNumber": min(nums) if nums else 0,
        "maxCaseNumber": max(nums) if nums else 0,
        "casesWithMdaHint": sum(1 for c in cases if c["mdaName"]),
        "cases": cases,
    }


def _extract_phase4_state_distribution(pages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for p in pages:
        txt = str(p.get("text") or "")
        if "Figure 1.0" not in txt and "Adamawa" not in txt:
            continue
        lines = [ln.strip() for ln in txt.splitlines() if ln.strip()]
        # Pattern: S/N -> State -> Project count -> Percentage
        i = 0
        while i + 3 < len(lines):
            if lines[i].isdigit() and 1 <= int(lines[i]) <= 37 and lines[i + 2].isdigit():
                pct = parse_number(lines[i + 3])
                if pct is not None and 0 < pct <= 100:
                    rows.append(
                        {
                            "sn": int(lines[i]),
                            "state": lines[i + 1],
                            "trackedProjects": int(lines[i + 2]),
                            "sharePct": round(pct, 2),
                        }
                    )
                    i += 4
                    continue
            i += 1
        if rows:
            break
    return rows


def parse_cepti_reports(
    phase4_path: Path,
    phase5_path: Path,
    bold_path: Path,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Extract structured summaries and full-text chunks from CEPTI IV/V and BOLD 2023."""
    from ingestion.parsers.ooxml_utils import sha256_file

    p4_pages, p4_ocr = extract_pdf_pages_with_selective_ocr(phase4_path)
    p5_pages, p5_ocr = extract_pdf_pages_with_selective_ocr(phase5_path)
    bold_pages, bold_ocr = extract_pdf_pages_with_selective_ocr(bold_path)

    phase4_states = _extract_phase4_state_distribution(p4_pages)

    # Extract Phase V headline recovery/tracked metrics directly from pages
    p5_text_all = "\n".join(p["text"] for p in p5_pages)
    p4_text_all = "\n".join(p["text"] for p in p4_pages)

    summary = {
        "phase4": {
            "sourceFilename": phase4_path.name,
            "pageCount": len(p4_pages),
            "ocrPages": p4_ocr,
            "trackedStatesCount": len(phase4_states),
            "totalTrackedProjectsFromStateTable": sum(s["trackedProjects"] for s in phase4_states),
            "stateDistribution": phase4_states,
            "mentionsPhase4": "PHASE IV" in p4_text_all.upper(),
        },
        "phase5": {
            "sourceFilename": phase5_path.name,
            "pageCount": len(p5_pages),
            "ocrPages": p5_ocr,
            "highlightsExtracted": {
                "trackedAppropriationText": "N30.98bn" if "30.98bn" in p5_text_all else None,
                "contractValueText": "N29.94bn" if "29.94bn" in p5_text_all else None,
                "fundsReleasedText": "N29.33bn" if "29.33bn" in p5_text_all else None,
                "amountPaidText": "N25.17bn" if "25.17bn" in p5_text_all else None,
                "cumulativeSavingsText": "N5.62bn" if "5.62bn" in p5_text_all else None,
                "contractorsReturnedToSiteValueText": "N3.54bn" if "3.54bn" in p5_text_all else None,
                "assetRecoveriesText": "N1.55bn" if "1.55bn" in p5_text_all else None,
                "cashRecoveriesText": "N529.69m" if "529.69m" in p5_text_all else None,
            },
        },
        "bold2023Analysis": {
            "sourceFilename": bold_path.name,
            "pageCount": len(bold_pages),
            "ocrPages": bold_ocr,
        },
    }

    chunks: list[dict[str, Any]] = []
    for doc_id, title, years, yr, path, pages in (
        ("icpc-cepti-phase-4", "ICPC CEPTI Phase IV Report", "2022", 2022, phase4_path, p4_pages),
        ("icpc-cepti-phase-5", "ICPC CEPTI Phase V Report", "2023", 2023, phase5_path, p5_pages),
        ("icpc-bold-2023-analysis", "ICPC BOLD 2023 Budget Analysis", "2023", 2023, bold_path, bold_pages),
    ):
        chunks.extend(
            chunk_pages_text(
                pages,
                doc_id=doc_id,
                doc_title=title,
                doc_family="ICPC_CEPTI",
                audit_years=years,
                primary_year=yr,
                source_sha256=sha256_file(path),
            )
        )
    return summary, chunks
