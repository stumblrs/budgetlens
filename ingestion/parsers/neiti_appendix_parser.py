"""Parsers for structured NEITI 2022-2023 Excel appendices and DOCX remediation files."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

from ingestion.parsers.entity_normalizer import normalize_entity_name
from ingestion.parsers.ooxml_utils import (
    excel_serial_to_iso,
    parse_number,
    read_docx_content,
    read_xlsx_sheets,
)


def _norm_company(name: str) -> str:
    norm = normalize_entity_name(name)
    return norm if norm else re.sub(r"[^A-Z0-9\s]+", "", (name or "").upper()).strip()


def parse_firs_liabilities(path: Path) -> dict[str, Any]:
    """Parse Appendix-11 FIRS corporate debt summary (separate USD and NGN sections as at 30 June 2024)."""
    sheets = read_xlsx_sheets(path)
    rows = sheets.get("Debts SummaryFRIS") or next(iter(sheets.values()), [])
    records: list[dict[str, Any]] = []

    active_headers: list[str] | None = None
    active_currency = "USD"
    col_map: dict[str, int] = {}

    for row in rows:
        joined = " ".join(c.upper() for c in row)
        if "COMPANY" in joined and ("TIN" in joined or "TOTAL" in joined):
            active_headers = [c.upper() for c in row]
            col_map = {
                "tin": next((i for i, h in enumerate(active_headers) if "TIN" in h), -1),
                "comp": next((i for i, h in enumerate(active_headers) if "COMPANY" in h), -1),
                "ppt": next((i for i, h in enumerate(active_headers) if "PPT" in h), -1),
                "cit": next((i for i, h in enumerate(active_headers) if "CIT" in h), -1),
                "tet": next((i for i, h in enumerate(active_headers) if "TET" in h), -1),
                "lrp": next((i for i, h in enumerate(active_headers) if "LRP" in h), -1),
                "vat": next((i for i, h in enumerate(active_headers) if "VAT" in h), -1),
                "wht": next((i for i, h in enumerate(active_headers) if "WHT" in h), -1),
                "tot": next((i for i, h in enumerate(active_headers) if "TOTAL" in h), -1),
            }
            continue

        if active_headers and any(c.upper() in {"USD", "NGN"} for c in row):
            active_currency = next((c.upper() for c in row if c.upper() in {"USD", "NGN"}), active_currency)
            continue

        if not active_headers or col_map.get("comp", -1) < 0:
            continue

        if any(c.strip().upper().startswith("TOTAL") for c in row[:4]):
            continue

        tin = row[col_map["tin"]].strip() if 0 <= col_map["tin"] < len(row) else ""
        comp = row[col_map["comp"]].strip() if col_map["comp"] < len(row) else ""
        if not comp or comp.upper() in {"USD", "NGN"}:
            continue

        def _num(key: str) -> float:
            idx = col_map.get(key, -1)
            return round((parse_number(row[idx]) or 0.0), 2) if 0 <= idx < len(row) else 0.0

        ppt = _num("ppt")
        cit = _num("cit")
        tet = _num("tet")
        lrp = _num("lrp")
        vat = _num("vat")
        wht = _num("wht")
        tot_idx = col_map.get("tot", -1)
        tot = parse_number(row[tot_idx]) if 0 <= tot_idx < len(row) else None
        if tot is None:
            tot = ppt + cit + tet + lrp + vat + wht
        records.append(
            {
                "id": f"FIRS-{active_currency}-{len(records) + 1:03d}",
                "agency": "FIRS",
                "auditYear": 2023,
                "asAtDate": "2024-06-30",
                "tin": tin,
                "companyName": comp,
                "normCompany": _norm_company(comp),
                "currency": active_currency,
                "pptAmount": ppt,
                "citAmount": cit,
                "tetAmount": tet,
                "lrpAmount": lrp,
                "vatAmount": vat,
                "whtAmount": wht,
                "totalAmount": round(float(tot), 2),
                "sourceFilename": path.name,
            }
        )

    usd_total = sum(r["totalAmount"] for r in records if r["currency"] == "USD")
    ngn_total = sum(r["totalAmount"] for r in records if r["currency"] == "NGN")
    return {
        "agency": "FIRS",
        "asAtDate": "2024-06-30",
        "recordCount": len(records),
        "usdRecordCount": sum(1 for r in records if r["currency"] == "USD"),
        "ngnRecordCount": sum(1 for r in records if r["currency"] == "NGN"),
        "totalOutstandingUsd": round(usd_total, 2),
        "totalOutstandingNgn": round(ngn_total, 2),
        "records": records,
    }


def parse_nuprc_liabilities(path: Path) -> dict[str, Any]:
    """Parse Appendix-11 NUPRC multi-sheet royalty/gas/flare/rent arrears (as at 31 Aug 2024)."""
    sheets = read_xlsx_sheets(path)
    summary_items: list[dict[str, Any]] = []
    for row in sheets.get("Summary", []):
        if len(row) >= 4 and row[2] and row[2].upper() not in {"DESCRIPTION", "NURPC", "TOTAL"}:
            usd = parse_number(row[3])
            ngn = parse_number(row[4] if len(row) > 4 else "")
            if usd is not None or ngn is not None:
                summary_items.append(
                    {
                        "category": row[2].strip(),
                        "usdAmount": round(usd or 0.0, 2),
                        "ngnAmount": round(ngn or 0.0, 2),
                    }
                )

    records: list[dict[str, Any]] = []
    for sheet_name, rows in sheets.items():
        if sheet_name.strip().lower() == "summary":
            continue
        is_nnpc = "nnpc" in sheet_name.lower()
        currency = "NGN" if "(N)" in sheet_name or "(N" in sheet_name else "USD"
        header_idx = -1
        headers: list[str] = []
        for idx, r in enumerate(rows[:10]):
            joined = " ".join(c.upper() for c in r)
            if "COMPANY" in joined and ("SN" in joined or "S/N" in joined or r[0].upper() in {"SN", "S/N", ""}):
                header_idx = idx
                headers = [c.upper() for c in r]
                break
        if header_idx < 0:
            continue

        closing_idx = -1
        for ci, h in enumerate(headers):
            if "CLOSING BAL" in h and ("2024" in h or "31/08" in h or "2023" in h):
                closing_idx = ci
        if closing_idx < 0:
            for ci in range(len(headers) - 1, 2, -1):
                if "CLOSING" in headers[ci] or "LIABILIT" in headers[ci] or "OUTSTANDING" in headers[ci]:
                    closing_idx = ci
                    break
        remark_idx = next((ci for ci, h in enumerate(headers) if "REMARK" in h or "COMMENT" in h), -1)
        comp_idx = next((ci for ci, h in enumerate(headers) if "COMPANY" in h), 1)
        ba_idx = next((ci for ci, h in enumerate(headers) if "BUSINESS" in h or "CONTRACT" in h), 2)

        for r_idx, row in enumerate(rows[header_idx + 1 :], start=1):
            if len(row) <= comp_idx:
                continue
            comp = row[comp_idx].strip()
            if not comp or comp.upper().startswith(("TOTAL", "GRAND TOTAL", "SUB-TOTAL")):
                continue
            sn_raw = row[0].strip() if row else ""
            if not sn_raw.isdigit() and "NNPC" not in comp.upper() and len(comp) < 3:
                continue
            closing_val = parse_number(row[closing_idx]) if 0 <= closing_idx < len(row) else None
            if closing_val is None:
                # Try adjacent numeric cells from right
                for cand_i in range(len(row) - 1, comp_idx, -1):
                    if cand_i == remark_idx:
                        continue
                    v = parse_number(row[cand_i])
                    if v is not None:
                        closing_val = v
                        break
            if closing_val is None or closing_val == 0:
                continue
            records.append(
                {
                    "id": f"NUPRC-{re.sub(r'[^A-Z0-9]+', '_', sheet_name.upper()).strip('_')}-{len(records)+1:04d}",
                    "agency": "NUPRC",
                    "sheetCategory": sheet_name.strip(),
                    "isNnpcEntity": is_nnpc,
                    "auditYear": 2023,
                    "asAtDate": "2024-08-31",
                    "companyName": comp,
                    "normCompany": _norm_company(comp),
                    "businessArrangement": row[ba_idx].strip() if 0 <= ba_idx < len(row) else "",
                    "currency": currency,
                    "closingBalance": round(closing_val, 2),
                    "remark": row[remark_idx].strip() if 0 <= remark_idx < len(row) else "",
                    "sourceFilename": path.name,
                }
            )

    usd_total = sum(r["closingBalance"] for r in records if r["currency"] == "USD" and not r["isNnpcEntity"])
    ngn_total = sum(r["closingBalance"] for r in records if r["currency"] == "NGN" and not r["isNnpcEntity"])
    return {
        "agency": "NUPRC",
        "asAtDate": "2024-08-31",
        "summarySheet": summary_items,
        "recordCount": len(records),
        "operatorPositiveAndNetUsd": round(usd_total, 2),
        "operatorPositiveAndNetNgn": round(ngn_total, 2),
        "records": records,
    }


def parse_ritc_payments(path: Path) -> dict[str, Any]:
    """Parse Appendix-13 NNPC Road Infrastructure Tax Credit (RITC) vendor/road payments."""
    sheets = read_xlsx_sheets(path)
    rows = sheets.get("in") or next(iter(sheets.values()), [])
    records: list[dict[str, Any]] = []
    for row in rows:
        if len(row) < 10 or not row[0].isdigit():
            continue
        vendor = row[1].strip()
        if not vendor or vendor.upper() == "TOTAL":
            continue
        local_amt = parse_number(row[6]) or 0.0
        currency = row[7].strip() or "NGN"
        fx_rate = parse_number(row[8]) or 0.0
        usd_amt = parse_number(row[9]) or 0.0
        records.append(
            {
                "id": f"RITC-{len(records) + 1:04d}",
                "sn": int(row[0]),
                "vendorName": vendor,
                "normVendor": _norm_company(vendor),
                "tranche": row[2].strip(),
                "paymentDate": excel_serial_to_iso(row[3]) or row[3].strip(),
                "roadDescription": row[4].strip(),
                "fiNumber": row[5].strip(),
                "currency": currency,
                "amountLocal": round(local_amt, 2),
                "fxRate": round(fx_rate, 4),
                "amountUsd": round(usd_amt, 2),
                "sourceFilename": path.name,
            }
        )
    return {
        "recordCount": len(records),
        "totalLocalNgn": round(sum(r["amountLocal"] for r in records if r["currency"] == "NGN"), 2),
        "totalUsd": round(sum(r["amountUsd"] for r in records), 2),
        "uniqueVendors": len({r["normVendor"] for r in records}),
        "records": records,
    }


def parse_pms_valuation(path: Path) -> dict[str, Any]:
    """Parse Appendix-14 NNPCL PMS importation & price differential cargos across all 5 sheets."""
    sheets = read_xlsx_sheets(path)
    cargos: list[dict[str, Any]] = []
    sheet_summaries: list[dict[str, Any]] = []

    for sheet_name, rows in sheets.items():
        header_idx = -1
        headers: list[str] = []
        for idx, r in enumerate(rows[:10]):
            joined = " ".join(c.upper() for c in r)
            if ("SUPPLIER" in joined or "VESSEL" in joined) and ("QTY" in joined or "PLATTS" in joined):
                header_idx = idx
                headers = [c.upper() for c in r]
                break
        if header_idx < 0:
            continue

        def _col(*patterns: str) -> int:
            for ci, h in enumerate(headers):
                if any(p in h for p in patterns):
                    return ci
            return -1

        c_month = _col("MONTH")
        c_sup = _col("SUPPLIER")
        c_ves = _col("VESSEL")
        c_laycan = _col("LAYCAN")
        c_bldate = _col("BL DATE", "BLDATE")
        c_blqty = _col("BL QTY")
        c_out = _col("OUTTURN QTY")
        c_platts = _col("PLATTS QUOTES", "PLATTS QUOTE")
        c_unit = _col("UNIT COST", "TOTAL COST")
        c_usd_val = _col("USD VALUE", "VALUE ($)", "TOTAL ($)", "AMOUNT ($)")
        c_ngn_val = _col("NGN", "NAIRA", "DIFFERENTIAL")

        sheet_cargos = 0
        sheet_outturn_mt = 0.0
        for row in rows[header_idx + 1 :]:
            sup = row[c_sup].strip() if 0 <= c_sup < len(row) else ""
            ves = row[c_ves].strip() if 0 <= c_ves < len(row) else ""
            if not sup or sup.upper().startswith(("TOTAL", "SUB", "GRAND", "POSTED")):
                continue
            outturn = parse_number(row[c_out]) if 0 <= c_out < len(row) else None
            bl_qty = parse_number(row[c_blqty]) if 0 <= c_blqty < len(row) else None
            platts = parse_number(row[c_platts]) if 0 <= c_platts < len(row) else None
            if outturn is None and bl_qty is None:
                continue
            sheet_cargos += 1
            sheet_outturn_mt += float(outturn or bl_qty or 0.0)
            cargos.append(
                {
                    "id": f"PMS-{len(cargos)+1:04d}",
                    "sheetName": sheet_name,
                    "month": excel_serial_to_iso(row[c_month]) if 0 <= c_month < len(row) else None,
                    "supplier": sup,
                    "normSupplier": _norm_company(sup),
                    "vessel": ves,
                    "laycan": row[c_laycan].strip() if 0 <= c_laycan < len(row) else "",
                    "blDate": excel_serial_to_iso(row[c_bldate]) if 0 <= c_bldate < len(row) else None,
                    "blQtyMt": round(bl_qty or 0.0, 3),
                    "outturnQtyMt": round(outturn or 0.0, 3),
                    "plattsUsdPerMt": round(platts or 0.0, 2),
                    "unitCostUsdPerMt": round((parse_number(row[c_unit]) or 0.0), 2) if 0 <= c_unit < len(row) else 0.0,
                    "usdValue": round((parse_number(row[c_usd_val]) or 0.0), 2) if 0 <= c_usd_val < len(row) else 0.0,
                    "differentialOrNgn": round((parse_number(row[c_ngn_val]) or 0.0), 2) if 0 <= c_ngn_val < len(row) else 0.0,
                }
            )
        sheet_summaries.append(
            {
                "sheetName": sheet_name,
                "cargoCount": sheet_cargos,
                "totalOutturnMt": round(sheet_outturn_mt, 2),
            }
        )

    return {
        "recordCount": len(cargos),
        "sheetSummaries": sheet_summaries,
        "totalOutturnMt": round(sum(c["outturnQtyMt"] for c in cargos), 2),
        "records": cargos,
    }


def parse_production_and_lifting(app5_path: Path, app7_path: Path) -> dict[str, Any]:
    """Parse Appendix 5 (crude production & lifting) and Appendix 7 (NNPCL lifting & sales)."""
    s5 = read_xlsx_sheets(app5_path)
    s7 = read_xlsx_sheets(app7_path)

    lifting_summaries: dict[str, list[dict[str, Any]]] = {}
    for yr_key, sh_name in (("2022", "Crude Lifitng_2022"), ("2023", "Crude Lifitng_2023")):
        rows = s5.get(sh_name, [])
        items: list[dict[str, Any]] = []
        comp_col = -1
        hdr_idx = -1
        for i, r in enumerate(rows[:6]):
            ci = next((j for j, c in enumerate(r) if "COMPANY" in c.upper()), -1)
            if ci >= 0:
                hdr_idx = i
                comp_col = ci
                break
        if hdr_idx >= 0:
            for r in rows[hdr_idx + 1 :]:
                comp = r[comp_col].strip() if comp_col < len(r) else ""
                if not comp or comp.upper().startswith(("TOTAL", "GRAND")):
                    continue
                months = [parse_number(c) or 0.0 for c in r[comp_col + 1 : comp_col + 13]]
                total_bbl = parse_number(r[comp_col + 13]) if len(r) > comp_col + 13 else None
                if total_bbl is None:
                    total_bbl = sum(months)
                if total_bbl > 0:
                    items.append(
                        {
                            "year": int(yr_key),
                            "company": comp,
                            "normCompany": _norm_company(comp),
                            "totalBarrels": round(total_bbl, 2),
                        }
                    )
        lifting_summaries[yr_key] = items

    nnpcl_sales: dict[str, dict[str, Any]] = {}
    for yr_key in ("2023", "2022"):
        rows = s7.get(yr_key, [])
        nnpcl_sales[yr_key] = {"sheetRowCount": len(rows), "sampleRows": [r[:10] for r in rows[:20] if any(r)]}

    return {
        "appendix5Sheets": {k: len(v) for k, v in s5.items()},
        "liftingByYear": lifting_summaries,
        "nnpclSalesSummary": nnpcl_sales,
    }


def parse_project_payments_and_costs(app8_path: Path, app16_path: Path) -> dict[str, Any]:
    """Parse Appendix 8 (project-level JV/PSC/MF payments) and Appendix 16 (2023 budget cost)."""
    s8 = read_xlsx_sheets(app8_path)
    s16 = read_xlsx_sheets(app16_path)

    cost_rows: list[dict[str, Any]] = []
    rows16 = s16.get("Budget Project Cost") or next(iter(s16.values()), [])
    hdr_idx = next((i for i, r in enumerate(rows16[:5]) if any("COMPANY" in c.upper() for c in r)), 0)
    for row in rows16[hdr_idx + 1 :]:
        if len(row) < 6 or not row[0].isdigit():
            continue
        comp = row[1].strip()
        if not comp or comp.upper().startswith("TOTAL"):
            continue
        cost_rows.append(
            {
                "sn": int(row[0]),
                "companyPair": comp,
                "assets": row[2].strip() if len(row) > 2 else "",
                "terminal": row[3].strip() if len(row) > 3 else "",
                "approvedBudgetUsd": round(parse_number(row[4]) or 0.0, 2),
                "holdingPct": round(parse_number(row[5]) or 0.0, 4),
                "nnpclAssociatedCostUsd": round(parse_number(row[6]) or 0.0, 2) if len(row) > 6 else 0.0,
                "totalProductionBbl": round(parse_number(row[7]) or 0.0, 2) if len(row) > 7 else 0.0,
                "nnpcEntitlementBbl": round(parse_number(row[8]) or 0.0, 2) if len(row) > 8 else 0.0,
                "companyEntitlementBbl": round(parse_number(row[9]) or 0.0, 2) if len(row) > 9 else 0.0,
            }
        )

    project_sheets: dict[str, Any] = {}
    for sh_name, rows in s8.items():
        fields: list[dict[str, Any]] = []
        for r in rows:
            if len(r) >= 9 and r[2] and (parse_number(r[7]) or 0) > 0:
                fields.append(
                    {
                        "entity": r[0] or r[1],
                        "field": r[2],
                        "location": r[3] if len(r) > 3 else "",
                        "terrain": r[4] if len(r) > 4 else "",
                        "productionOilBbl": round(parse_number(r[7]) or 0.0, 2),
                        "productionGasScf": round(parse_number(r[8]) or 0.0, 2),
                        "crudeLiftingBbl": round(parse_number(r[9]) or 0.0, 2) if len(r) > 9 else 0.0,
                    }
                )
        project_sheets[sh_name] = {"rowCount": len(rows), "fieldAggregatesCount": len(fields), "sampleFields": fields[:40]}

    return {
        "appendix8": project_sheets,
        "appendix16CostAssessmentCount": len(cost_rows),
        "appendix16CostAssessment": cost_rows,
    }


def parse_remediation_docx_files(oga_actions_path: Path, fasd_rem_path: Path) -> dict[str, Any]:
    """Parse NEITI OGA Actions/Recommendations and FASD Remediation DOCX files."""
    oga_doc = read_docx_content(oga_actions_path) if oga_actions_path.exists() else {"paragraphs": [], "tables": []}
    fasd_doc = read_docx_content(fasd_rem_path) if fasd_rem_path.exists() else {"paragraphs": [], "tables": []}
    return {
        "ogaActions2023": {
            "sourceFilename": oga_actions_path.name,
            "paragraphCount": len(oga_doc["paragraphs"]),
            "tableCount": len(oga_doc["tables"]),
            "paragraphs": oga_doc["paragraphs"],
            "tables": oga_doc["tables"],
        },
        "fasdRemediation2022_2023": {
            "sourceFilename": fasd_rem_path.name,
            "paragraphCount": len(fasd_doc["paragraphs"]),
            "tableCount": len(fasd_doc["tables"]),
            "paragraphs": fasd_doc["paragraphs"],
            "tables": fasd_doc["tables"],
        },
    }
