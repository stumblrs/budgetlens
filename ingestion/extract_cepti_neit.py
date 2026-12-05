"""Master extraction & selective OCR orchestrator for the cepti-neit corpus.

Writes structured JSON and JSONL artifacts into `ingestion/extracted_cepti_neit/`
using native PyMuPDF extraction, Windows WinRT selective page-level OCR (only
on sparse image pages), and pure-stdlib OOXML XLSX/DOCX readers.
"""

from __future__ import annotations

import json
import os
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import fitz  # PyMuPDF

from ingestion.parsers.icpc_cepti_parser import (
    chunk_pages_text,
    parse_cepti_reports,
    parse_icpc_ongoing_cases,
)
from ingestion.parsers.neiti_appendix_parser import (
    parse_firs_liabilities,
    parse_nuprc_liabilities,
    parse_pms_valuation,
    parse_production_and_lifting,
    parse_project_payments_and_costs,
    parse_remediation_docx_files,
    parse_ritc_payments,
)
from ingestion.parsers.ooxml_utils import (
    extract_pdf_pages_with_selective_ocr,
    parse_number,
    sha256_file,
)
from ingestion.parsers.pdf_parser import PdfParser, infer_sector
from ingestion.parsers.zip_xlsx_parser import parse_2022_zip, parse_2023_zip

PROJECT_ROOT = Path(__file__).resolve().parents[1]
CORPUS_ROOT = PROJECT_ROOT / "cepti-neit"
OUT_ROOT = PROJECT_ROOT / "ingestion" / "extracted_cepti_neit"

_YEAR_SPAN_RE = re.compile(r"(1999|20\d{2})(?:\s*[-_]\s*(20\d{2}))?")
_SUPP_AMOUNT_RE = re.compile(r"^[\d,]{5,}$")


def _atomic_write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(path)


def _atomic_write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    tmp.replace(path)


def _infer_year_meta(filename: str) -> tuple[str, int | None]:
    matches = re.findall(r"1999|20\d{2}", filename)
    if not matches:
        return "unknown", None
    if len(matches) >= 2 and int(matches[1]) >= int(matches[0]):
        return f"{matches[0]}-{matches[1]}", int(matches[-1])
    return matches[0], int(matches[0])


def _extract_budget_pdf_list(
    pdf_paths: list[Path],
    *,
    financial_year: int,
    document_role: str,
    file_tag: str,
) -> dict[str, Any]:
    all_records: list[dict[str, Any]] = []
    source_stats: list[dict[str, Any]] = []

    for pdf_path in sorted(pdf_paths):
        parser = PdfParser(str(pdf_path), financial_year=financial_year, file_tag=file_tag)
        rows, pages = parser.parse()
        sha = sha256_file(pdf_path)
        for idx, rec in enumerate(rows, start=1):
            rec["sourceFilename"] = pdf_path.name
            rec["documentRole"] = document_role
            rec["sha256"] = sha
            rec["id"] = f"{file_tag}-{len(all_records) + idx:05d}" if len(pdf_paths) > 1 else rec["id"]
        all_records.extend(rows)
        source_stats.append(
            {
                "filename": pdf_path.name,
                "pages": pages,
                "recordCount": len(rows),
                "totalAmountNaira": sum(int(r.get("amount") or 0) for r in rows),
            }
        )

    return {
        "financialYear": financial_year,
        "documentRole": document_role,
        "fileCount": len(pdf_paths),
        "totalPages": sum(s["pages"] for s in source_stats),
        "recordCount": len(all_records),
        "totalAmountNaira": sum(int(r.get("amount") or 0) for r in all_records),
        "sources": source_stats,
        "records": all_records,
    }


def _extract_2023_supplementary(pdf_path: Path) -> dict[str, Any]:
    """Parse Approved 2023 Supplementary Details using bold-vs-regular typography."""
    doc = fitz.open(str(pdf_path))
    sha = sha256_file(pdf_path)
    records: list[dict[str, Any]] = []
    rollups: list[dict[str, Any]] = []

    current_mda = "FEDERAL GOVERNMENT SUPPLEMENTARY"
    current_sub_mda = ""
    current_spending_type = "CAPITAL"
    pending_title_parts: list[str] = []

    ignore_prefixes = (
        "FEDERAL REPUBLIC OF NIGERIA",
        "2023 SUPPLEMENTARY",
        "HEAD",
        "MDA",
        "AMOUNT",
        "=N=",
        "NATIONAL ASSEMBLY",
        "PAGE ",
    )

    try:
        total_pages = len(doc)
        for page_idx in range(total_pages):
            page = doc[page_idx]
            pno = page_idx + 1
            page_lines: list[tuple[float, float, bool, str]] = []
            for block in page.get_text("dict").get("blocks", []):
                for line in block.get("lines", []):
                    spans = line.get("spans", [])
                    if not spans:
                        continue
                    y0 = float(line["bbox"][1])
                    if y0 < 80.0 or y0 > 790.0:
                        continue
                    x0 = float(spans[0]["bbox"][0])
                    is_bold = any("bold" in str(s.get("font", "")).lower() for s in spans)
                    txt = re.sub(r"\s+", " ", " ".join(s.get("text", "") for s in spans)).strip()
                    if not txt or any(txt.upper().startswith(p) for p in ignore_prefixes):
                        continue
                    page_lines.append((y0, x0, is_bold, txt))

            page_lines.sort(key=lambda t: (round(t[0], 1), t[1]))

            # Merge tokens on nearly the same baseline Y (<= 3pt) unless amount splits to next row
            merged_rows: list[tuple[bool, float, str]] = []
            for y0, x0, is_bold, txt in page_lines:
                if merged_rows and abs(y0 - merged_rows[-1][1]) <= 3.5 and x0 < 470:
                    prev_bold, prev_y, prev_txt = merged_rows[-1]
                    merged_rows[-1] = (prev_bold or is_bold, prev_y, f"{prev_txt} {txt}".strip())
                else:
                    merged_rows.append((is_bold, y0, txt))

            for is_bold, _y, txt in merged_rows:
                amt_match = re.match(r"^(.*?)\s*([\d,]{5,})$", txt)
                if _SUPP_AMOUNT_RE.match(txt) or (amt_match and parse_number(amt_match.group(2))):
                    if _SUPP_AMOUNT_RE.match(txt):
                        amt = int(round(parse_number(txt) or 0))
                        label = " ".join(pending_title_parts).strip()
                    else:
                        amt = int(round(parse_number(amt_match.group(2)) or 0))
                        prefix = amt_match.group(1).strip()
                        label = " ".join([*pending_title_parts, prefix]).strip() if prefix else " ".join(pending_title_parts).strip()
                    pending_title_parts = []
                    if amt <= 0:
                        continue
                    upper = label.upper()
                    if is_bold or upper in {"RECURRENT", "CAPITAL"} or upper.startswith(("MINISTRY OF", "FEDERAL MINISTRY OF", "TOTAL ")):
                        if upper in {"RECURRENT", "CAPITAL"}:
                            current_spending_type = "RECURRENT" if upper == "RECURRENT" else "CAPITAL"
                        elif upper.startswith(("MINISTRY OF", "FEDERAL MINISTRY OF", "OFFICE OF", "STATE HOUSE", "NATIONAL ", "DEFENCE ", "MINISTRY ")):
                            if "MINISTRY" in upper or amt >= 50_000_000_000:
                                current_mda = label
                                current_sub_mda = ""
                            else:
                                current_sub_mda = label
                        rollups.append({"label": label, "amountNaira": amt, "page": pno})
                    elif label:
                        agency = current_sub_mda or current_mda
                        records.append(
                            {
                                "id": f"P-2023-SUPP-{len(records) + 1:05d}",
                                "projectCode": f"SUPP-2023-{len(records) + 1:04d}",
                                "projectName": label,
                                "agency": agency,
                                "parentMinistry": current_mda,
                                "sector": infer_sector(agency, label),
                                "spendingType": current_spending_type,
                                "financialYear": 2023,
                                "amount": amt,
                                "documentRole": "SUPPLEMENTARY",
                                "appropriationCycle": "SUPPLEMENTARY_2023",
                                "page": pno,
                                "sourceFilename": pdf_path.name,
                                "sha256": sha,
                            }
                        )
                else:
                    upper = txt.upper()
                    if is_bold and upper in {"RECURRENT", "CAPITAL"}:
                        current_spending_type = upper
                        pending_title_parts = []
                    elif is_bold and not pending_title_parts:
                        pending_title_parts.append(txt)
                    else:
                        pending_title_parts.append(txt)
    finally:
        doc.close()

    return {
        "financialYear": 2023,
        "documentRole": "SUPPLEMENTARY",
        "sourceFilename": pdf_path.name,
        "pageCount": total_pages,
        "recordCount": len(records),
        "totalLeafAmountNaira": sum(r["amount"] for r in records),
        "rollupCount": len(rollups),
        "records": records,
    }


def _extract_neiti_pdf_chunks(pdf_paths: list[Path], doc_family: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    all_chunks: list[dict[str, Any]] = []
    doc_stats: list[dict[str, Any]] = []
    for pdf_path in sorted(pdf_paths):
        if "Simplified NEITI 2023" in pdf_path.name:
            continue
        t0 = time.time()
        pages, ocr_count = extract_pdf_pages_with_selective_ocr(pdf_path, dpi=180)
        audit_years, primary_year = _infer_year_meta(pdf_path.name)
        doc_id = re.sub(r"[^a-z0-9]+", "-", pdf_path.stem.lower()).strip("-")
        title = pdf_path.stem.replace("-", " ").replace("_", " ")
        chunks = chunk_pages_text(
            pages,
            doc_id=doc_id,
            doc_title=title,
            doc_family=doc_family,
            audit_years=audit_years,
            primary_year=primary_year,
            source_sha256=sha256_file(pdf_path),
        )
        all_chunks.extend(chunks)
        doc_stats.append(
            {
                "filename": pdf_path.name,
                "docId": doc_id,
                "auditYears": audit_years,
                "primaryYear": primary_year,
                "pages": len(pages),
                "ocrPagesUsed": ocr_count,
                "chunkCount": len(chunks),
                "elapsedSec": round(time.time() - t0, 2),
            }
        )
        print(
            f"  [{doc_family}] {pdf_path.name}: {len(pages)}p, ocr={ocr_count}, chunks={len(chunks)} ({time.time()-t0:.1f}s)",
            flush=True,
        )
    return all_chunks, doc_stats


def main() -> None:
    t_start = time.time()
    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "corpusRoot": str(CORPUS_ROOT),
        "outputRoot": str(OUT_ROOT),
        "streams": {},
    }

    print("1/6 Extracting Budget Appropriation PDFs (2023 Act, 2023 Supp, 2024 Bill, 2026 Act)...", flush=True)
    b23 = _extract_budget_pdf_list(
        list((CORPUS_ROOT / "2023-appropriation-act-by-sector").glob("*.pdf")),
        financial_year=2023,
        document_role="ACT",
        file_tag="P-2023-ACT",
    )
    _atomic_write_json(OUT_ROOT / "budget_2023_act.json", b23)
    manifest["streams"]["budget_2023_act"] = {
        "fileCount": b23["fileCount"],
        "recordCount": b23["recordCount"],
        "totalAmountNaira": b23["totalAmountNaira"],
    }
    print(f"  2023 Act: {b23['recordCount']:,} rows, N{b23['totalAmountNaira']/1e12:.2f}T", flush=True)

    b23_supp = _extract_2023_supplementary(CORPUS_ROOT / "2023-supplementary-act" / "Approved 2023 Supplementary Details_Final.pdf")
    _atomic_write_json(OUT_ROOT / "budget_2023_supplementary.json", b23_supp)
    manifest["streams"]["budget_2023_supplementary"] = {
        "recordCount": b23_supp["recordCount"],
        "totalLeafAmountNaira": b23_supp["totalLeafAmountNaira"],
    }
    print(f"  2023 Supplementary: {b23_supp['recordCount']:,} rows, N{b23_supp['totalLeafAmountNaira']/1e12:.3f}T", flush=True)

    b24 = _extract_budget_pdf_list(
        [CORPUS_ROOT / "2024-appropriation-bill" / "2024 Appropriation_Bill_Details_NADFund.pdf"],
        financial_year=2024,
        document_role="BILL",
        file_tag="P-2024-BILL",
    )
    _atomic_write_json(OUT_ROOT / "budget_2024_bill.json", b24)
    manifest["streams"]["budget_2024_bill"] = {
        "recordCount": b24["recordCount"],
        "totalAmountNaira": b24["totalAmountNaira"],
    }
    print(f"  2024 Bill: {b24['recordCount']:,} rows, N{b24['totalAmountNaira']/1e12:.2f}T", flush=True)

    b26 = _extract_budget_pdf_list(
        [CORPUS_ROOT / "2026-appropriation-act" / "2026-Appropriation-Act.pdf"],
        financial_year=2026,
        document_role="ACT",
        file_tag="P-2026-ACT",
    )
    _atomic_write_json(OUT_ROOT / "budget_2026_act.json", b26)
    manifest["streams"]["budget_2026_act"] = {
        "recordCount": b26["recordCount"],
        "totalAmountNaira": b26["totalAmountNaira"],
    }
    print(f"  2026 Act: {b26['recordCount']:,} rows, N{b26['totalAmountNaira']/1e12:.2f}T", flush=True)

    print("2/6 Extracting 2022 & 2023 ZIP Excel schedules...", flush=True)
    zip22 = parse_2022_zip(CORPUS_ROOT / "zip-schedules" / "2022-ZIP-9.xlsx")
    zip23 = parse_2023_zip(CORPUS_ROOT / "zip-schedules" / "2023-ZIP.xlsx")
    _atomic_write_json(OUT_ROOT / "zip_2022.json", zip22)
    _atomic_write_json(OUT_ROOT / "zip_2023.json", zip23)
    manifest["streams"]["zip_schedules"] = {
        "zip2022Count": zip22["recordCount"],
        "zip2022TotalNaira": zip22["totalAmountNaira"],
        "zip2023Count": zip23["recordCount"],
        "zip2023TotalNaira": zip23["totalAmountNaira"],
        "zip2023Scopes": zip23["scopeCounts"],
    }
    print(f"  ZIP 2022: {zip22['recordCount']} rows | ZIP 2023: {zip23['recordCount']} rows", flush=True)

    print("3/6 Extracting NEITI 2022-2023 structured appendices & DOCX remediation...", flush=True)
    app_dir = CORPUS_ROOT / "neiti" / "appendices-2022-2023"
    firs = parse_firs_liabilities(app_dir / "Appendix-11-Financial-Liability-FIRS.xlsx")
    nuprc = parse_nuprc_liabilities(app_dir / "Appendix-11-Financial-Liability-NUPRC.xlsx")
    ritc = parse_ritc_payments(app_dir / "Appendix-13-NNPC-Road-Infrastructure-Payments.xlsx")
    pms = parse_pms_valuation(app_dir / "Appendix-14-NNPCL-PMS-Valuation-Price-Differential.xlsx")
    prod = parse_production_and_lifting(
        app_dir / "Appendix-5-Total-Crude-Oil-Production-and-Lifting.xlsx",
        app_dir / "Appendix-7-NNPCL-Lifting-and-Sales.xlsx",
    )
    proj_cost = parse_project_payments_and_costs(
        app_dir / "Appendix-8-Payment-Project-Level-Reporting-2023.xlsx",
        app_dir / "Appendix-16-Project-Cost-Assessment-2023.xlsx",
    )
    remediation = parse_remediation_docx_files(
        app_dir / "Actions-and-Recommendations-NEITI-2023-OGA.docx",
        CORPUS_ROOT / "neiti" / "fasd" / "NEITI-FASD-2022-2023-Remediation.docx",
    )
    _atomic_write_json(OUT_ROOT / "neiti_liabilities_firs.json", firs)
    _atomic_write_json(OUT_ROOT / "neiti_liabilities_nuprc.json", nuprc)
    _atomic_write_json(OUT_ROOT / "neiti_ritc_payments.json", ritc)
    _atomic_write_json(OUT_ROOT / "neiti_pms_valuation.json", pms)
    _atomic_write_json(OUT_ROOT / "neiti_production_lifting.json", prod)
    _atomic_write_json(OUT_ROOT / "neiti_project_payments_costs.json", proj_cost)
    _atomic_write_json(OUT_ROOT / "neiti_remediation_actions.json", remediation)
    manifest["streams"]["neiti_appendices"] = {
        "firsDebtors": firs["recordCount"],
        "firsUsdDebtors": firs["usdRecordCount"],
        "firsTotalUsd": firs["totalOutstandingUsd"],
        "firsNgnDebtors": firs["ngnRecordCount"],
        "firsTotalNgn": firs["totalOutstandingNgn"],
        "nuprcRecords": nuprc["recordCount"],
        "ritcPayments": ritc["recordCount"],
        "ritcTotalLocalNgn": ritc["totalLocalNgn"],
        "ritcTotalUsd": ritc["totalUsd"],
        "pmsCargos": pms["recordCount"],
        "lifting2022Count": len(prod["liftingByYear"].get("2022", [])),
        "lifting2023Count": len(prod["liftingByYear"].get("2023", [])),
        "appendix16CostRows": proj_cost["appendix16CostAssessmentCount"],
    }

    print("4/6 Extracting ICPC CEPTI reports & Ongoing Cases court docket (with selective OCR)...", flush=True)
    icpc_dir = CORPUS_ROOT / "icpc-cepti"
    icpc_cases = parse_icpc_ongoing_cases(icpc_dir / "icpc-updated-ongoing-cases-list-21.pdf")
    cepti_summary, cepti_chunks = parse_cepti_reports(
        icpc_dir / "CONSTITUENCY-AND-EXECUTIVE-PROJECTS-TRACKING-INITIATIVE.pdf",
        icpc_dir / "Report-of-Constituency-Executive-Projects-Tracking-Exercise-Phase-V.pdf",
        icpc_dir / "BudgetAnalysis-BOLD.pdf",
    )
    _atomic_write_json(OUT_ROOT / "icpc_ongoing_cases.json", icpc_cases)
    _atomic_write_json(OUT_ROOT / "icpc_cepti_summary.json", cepti_summary)
    _atomic_write_jsonl(OUT_ROOT / "icpc_cepti_chunks.jsonl", cepti_chunks)
    manifest["streams"]["icpc_cepti"] = {
        "ongoingCasesCount": icpc_cases["caseCount"],
        "casesWithMdaHint": icpc_cases["casesWithMdaHint"],
        "ceptiChunkCount": len(cepti_chunks),
        "phase4States": cepti_summary["phase4"]["trackedStatesCount"],
        "ocrPagesUsed": cepti_summary["phase4"]["ocrPages"]
        + cepti_summary["phase5"]["ocrPages"]
        + cepti_summary["bold2023Analysis"]["ocrPages"],
    }
    print(f"  ICPC Cases: {icpc_cases['caseCount']} | CEPTI chunks: {len(cepti_chunks)}", flush=True)

    print("5/6 Extracting NEITI Oil & Gas (1999-2023) PDFs with selective OCR...", flush=True)
    oga_chunks, oga_stats = _extract_neiti_pdf_chunks(
        list((CORPUS_ROOT / "neiti" / "oil-and-gas").glob("*.pdf")),
        "NEITI_OGA",
    )
    _atomic_write_jsonl(OUT_ROOT / "neiti_oga_chunks.jsonl", oga_chunks)
    manifest["streams"]["neiti_oga"] = {
        "documentCount": len(oga_stats),
        "totalChunks": len(oga_chunks),
        "ocrPagesUsed": sum(d["ocrPagesUsed"] for d in oga_stats),
        "documents": oga_stats,
    }

    print("6/6 Extracting NEITI FASD (2012-2023) PDFs with selective OCR...", flush=True)
    fasd_chunks, fasd_stats = _extract_neiti_pdf_chunks(
        list((CORPUS_ROOT / "neiti" / "fasd").glob("*.pdf")),
        "NEITI_FASD",
    )
    _atomic_write_jsonl(OUT_ROOT / "neiti_fasd_chunks.jsonl", fasd_chunks)
    manifest["streams"]["neiti_fasd"] = {
        "documentCount": len(fasd_stats),
        "totalChunks": len(fasd_chunks),
        "ocrPagesUsed": sum(d["ocrPagesUsed"] for d in fasd_stats),
        "documents": fasd_stats,
    }

    manifest["elapsedSec"] = round(time.time() - t_start, 2)
    _atomic_write_json(OUT_ROOT / "extraction_manifest.json", manifest)
    print(f"\nDONE in {manifest['elapsedSec']}s. Manifest -> {OUT_ROOT / 'extraction_manifest.json'}", flush=True)


if __name__ == "__main__":
    main()
