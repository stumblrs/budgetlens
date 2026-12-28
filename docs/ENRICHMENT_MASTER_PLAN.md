# BudgetLens Enrichment Master Plan (`cepti-neit/` Corpus Integration)

> [!NOTE]
> **Status (`2026-12-28 01:52 WAT`):** **Windows 1–19 (`y2026_s08` — 8/12th FY 2026 Act) + 22-Tab Audit / D1 Quota-Fix Deployment COMPLETE LIVE** on Cloudflare Workers (`https://budgetlens.breezeatnight.workers.dev`, Version ID `4f97fd17-d4f5-4ad5-9869-86987af24913`). `y2026_s08` (`74,468 / 100k` actual D1 writes; `old_remaining = 0`, `new_inserted = new_fts_inserted = 5,396`, `budgetlens-budgets = 407.88 MB`) verified cleanly at `10,794` reads. Next under Free-Tier `100k/UTC-day` cap: **`y2026_s09` (after `2026-12-29 00:00 UTC` / `01:00 WAT`)** — `4` incremental slices remaining (see **Section 10**).

---

## 1. Executive Summary & Corpus Inventory (`81` Files Audited)

Every PDF and Excel workbook inside `cepti-neit/` was audited at the page and sheet level. The single highest-leverage engineering finding is that **virtually zero bulk OCR is needed**: out of all audited PDFs, **only 1 file** (`NEITI-OGA-AUDIT-REPORT-2020.pdf`, `177` pages) shows mixed image/scanned pages requiring selective page-level OCR fallback (`len(text.strip()) < 40`). All enacted 2023/2026 budget volumes, the 2024 NADFund Bill, ICPC CEPTI reports, ICPC Ongoing Cases Docket, and all NEITI FASD volumes (`1,168` pages) contain clean native searchable text, while the high-value NEITI appendices and 2022–2023 ZIP schedules are already structured `.xlsx` workbooks.

| Folder / Source | Files | Scope & Structure | Text / OCR Mode | Primary BudgetLens Unlock |
| --- | --- | --- | --- | --- |
| `2023-appropriation-act-by-sector/` | `43` PDFs + `manifest.json` (`1,282`p, `17.62 MB`) | Full enacted FY 2023 MDA/sector line-item schedules | `NATIVE_TEXT` (`0` OCR) | Upgrades FY 2023 from Bill-only (`42,518` Bill rows, `SUMMARY_LEVEL_ONLY`) to Enacted Act + Full Line-Item Bill-vs-Act Diff |
| `2023-supplementary-act/` | `1` PDF (`18`p, `0.30 MB`) | `Approved 2023 Supplementary Details_Final.pdf` | `NATIVE_TEXT` (`0` OCR) | Tracks enacted 2023 Supplementary expenditure separately via `appropriation_cycle = 'SUPPLEMENTARY'` |
| `2024-appropriation-bill/` | `1` PDF (`2,290`p, `5.82 MB`) | `2024 Appropriation_Bill_Details_NADFund.pdf` | `NATIVE_TEXT` (`0` OCR) | Unlocks FY 2024 Full Line-Item Bill-vs-Act Diff when paired with the 2024 Enacted Act already in D1 |
| `2026-appropriation-act/` | `1` PDF (`2,604`p, `12.58 MB`) | `2026-Appropriation-Act.pdf` (`0111`–`0246`, `ERGP` schedules) | `NATIVE_TEXT` (`0` OCR) | Upgrades FY 2026 from Bill-only (`58,300` rows) to Enacted Act + Full Line-Item Bill-vs-Act Diff |
| `zip-schedules/` | `2` `.xlsx` (`2022-ZIP-9.xlsx`: `1,819` rows; `2023-ZIP.xlsx`: `1,554` rows across `8` sheets incl. `Senatorial`, `Fed Cons`) | Complete Zonal Intervention Project schedules | `STRUCTURED_XLSX` (`0` OCR) | Closes the `0` ZIP row gap in FY 2022 & FY 2023 and unlocks Senatorial District / Federal Constituency lookup |
| `icpc-cepti/` | `4` PDFs (`197`p, `9.71 MB`) | CEPTI Phase IV (`48`p, `538` projects / 20 states), Phase V (`41`p, `₦30.98bn` tracked / `₦5.62bn` savings), `BudgetAnalysis-BOLD.pdf` (`14`p), `icpc-updated-ongoing-cases-list-21.pdf` (`94`p) | `NATIVE_TEXT` (`0` OCR) | Ground-truth constituency project inspection metrics, 2023 padding benchmarks, and ongoing court docket linked to MDAs & contractors |
| `neiti/oil-and-gas/` | `14` files (`12` PDFs + `2` DOCX) | Full OGA audits spanning `1999–2004`, `2006–2008`, `2013`, `2014`, `2016`, `2020`, `2021`, `2022`, `2023` | `11` PDFs `NATIVE_TEXT`; **`NEITI-OGA-AUDIT-REPORT-2020.pdf` (`177`p) is `MIXED_OCR`** | Extractive revenue & production audit trail; skip redundant `Simplified NEITI 2023 Oil Gas Report.pdf` & `2021 NEITI OGA Summary Report.docx` during full-text FTS indexing to conserve D1 quota |
| `neiti/appendices-2022-2023/` | `8` `.xlsx` + `1` `.docx` + `manifest.json` | FIRS (`Debts SummaryFRIS`) & NUPRC (`$5.02B` royalty/flare/rent arrears), NNPC RITC road payments (`Appendix-13`), NNPCL PMS DSDP differentials (`Appendix-14`), Production/Lifting (`5`, `7`), Project Payments (`8`), Cost Assessment (`16`), Remediation (`Actions...docx`) | `STRUCTURED_XLSX` / `DOCX` (`0` OCR) | Zero-noise structured tables for Corporate Tax/Royalty Arrears, PMS Subsidy Valuation, and NNPC Road Tax-Credit vs. Works Double-Funding Detection |
| `neiti/fasd/` | `3` PDFs (`1,168`p) + `1` `.docx` | NEITI FASD audits (`2012–2016`, `2017–2019`, `2022–2023 UPDATED DEC 25`) + Remediation `.docx` | `NATIVE_TEXT` (`0` OCR) | FAAC Federal/State/LGA allocations plus statutory agency disbursements (NDDC, TETFund, NCDMB, NSIA, Ecological Fund) |

---

## 2. Strategic Forensic Unlocks (Cross-Ledger Intelligence Matrix)

```mermaid
flowchart TD
  subgraph Sources["New Corpus (cepti-neit/)"]
    B23["2023 Act (43 Sector PDFs) + 2023 Supp"]
    B24["2024 Bill Details PDF"]
    B26["2026 Act Details PDF"]
    ZIPS["2022 & 2023 ZIP XLSX (Senatorial / Fed Cons)"]
    N_XLSX["NEITI Appendices 5/7/8/11/13/14/16"]
    N_PDF["NEITI OGA (1999-2023) & FASD (2012-2023)"]
    ICPC["ICPC CEPTI IV/V, BOLD & Ongoing Cases PDF"]
  end

  subgraph D1["Cloudflare D1 Layer (Existing 3 DBs)"]
    DB_B["budgetlens-budgets: budget_records, budget_fts, year_statistics"]
    DB_L["budgetlens-ledgers: nocopo, govspend, oaugf, neiti_audit_fts, neiti_liabilities, neiti_ritc_payments, neiti_pms_cargoes, icpc_cases"]
    DB_A["budgetlens-app: bill_act_diffs, evidence_*, contractor_dossiers, app_datasets"]
  end

  subgraph Forensics["Cross-Ledger Forensic Unlocks"]
    U1["Full Bill vs. Act Padding Diffs (FY 2023, 2024, 2026)"]
    U2["Constituency ZIP Tracker (Senatorial / Fed Cons + CEPTI)"]
    U3["RITC vs. Federal Works Dual-Funding Detector"]
    U4["Unpaid FIRS/NUPRC Arrears & PMS Subsidy Mirror"]
    U5["FAAC & Statutory Disbursement Ledger (FASD)"]
    U6["ICPC Docket -> MDA & Contractor Integrity Signals"]
  end

  B23 & B24 & B26 & ZIPS --> DB_B
  B23 & B24 & B26 & ZIPS --> U1 & U2
  N_XLSX --> DB_L --> U3 & U4
  N_PDF --> DB_L --> U4 & U5
  ICPC --> DB_L --> U2 & U6
  DB_B & DB_L --> DB_A
  U1 & U2 & U3 & U4 & U5 & U6 --> DB_A
```

| Forensic Unlock | New Inputs | Existing Tables Joined | Concrete Output Surfaced in BudgetLens |
| --- | --- | --- | --- |
| **1. Complete Bill-vs-Act Cycles (`2023`, `2024`, `2026`)** | `2023-appropriation-act-by-sector/`, `2024 Appropriation_Bill_Details_NADFund.pdf`, `2026-Appropriation-Act.pdf` | `budget_records`, `bill_act_diffs`, `bill_act_diff_items`, `year_statistics`, `evidence_flagged_projects` | Upgrades FY `2023`, `2024`, and `2026` from summary/incomplete diffs to full 3-tier line-item padding, NASS insertions, and Capital/Recurrent recalculation |
| **2. ZIP + CEPTI Ground-Truth Loop** | `2022-ZIP-9.xlsx`, `2023-ZIP.xlsx`, CEPTI Phases IV & V, `BudgetAnalysis-BOLD.pdf` | `budget_records` (`FY 2022–2023`), Geo Intelligence state buckets | Fills `0` ZIP rows in 2022–2023, adds Senatorial/Federal Constituency filterability, and pairs ZIP allocations with ICPC state completion rates & `₦5.62bn` savings |
| **3. NNPC RITC vs. Works Dual-Funding Detector** | `Appendix-13-NNPC-Road-Infrastructure-Payments.xlsx` | `budget_records` (`Works & Housing`), `nocopo_contracts`, `govspend_payments`, `contractor_dossiers` | Cross-references RITC contractors & road corridors (e.g., Suleja, Ikot Ekpene, Bida–Lambata, Ilorin–Jebba–Bokani) via `entity_normalizer.py` + corridor fuzzy match to flag potential dual-funded roads |
| **4. Extractive Revenue & Liabilities Mirror** | `Appendix-11 (FIRS/NUPRC)`, `Appendix-14 (PMS)`, `Appendix-5/7/8/16`, `NEITI OGA 1999–2023` | `CBN & Debt Ledger` deficits & debt service | Contrasts FIRS/NUPRC corporate arrears (`>$5B` oil royalties alone in NUPRC) and DSDP PMS price differentials against annual fiscal deficits |
| **5. FAAC & Statutory Agency Disbursements** | `NEITI-FASD` (`2012–2016`, `2017–2019`, `2022–2023`) + Remediation `.docx` | `oaugf_findings`, `budget_records` (`Statutory Transfers`), State Citizen Hub | Tracks Federal/State/LGA FAAC inflows alongside statutory agency outflows (NDDC, TETFund, NCDMB, NSIA, Ecological Fund) |
| **6. ICPC Prosecution Docket Cross-Reference** | `icpc-updated-ongoing-cases-list-21.pdf` (`94`p) | `contractor_dossiers`, `mda_scorecards`, `Universal Search` | Searchable court docket (`Case Title`, `Defendant/MDA`, `Charge No.`, `Court`, `Offence`) linked to MDAs with strict presumption-of-innocence attribution |

---

## 3. Data Architecture & D1 Storage Budget (Cloudflare €5 Paid Plan Safe)

All enrichment stays inside the **3 existing Cloudflare D1 databases** (`5.00 GB` monthly storage cap; current usage is `887.41 MB` = `17.3%`). No 4th database is needed, and heavy aggregations are precomputed into `app_datasets` (chunked `<= 75 KB` per statement to stay safely below the `cf d1 import` `SQLITE_TOOBIG` limit).

| D1 Database | Current Size | Planned Additions & Replacements | Projected Delta | Projected Total |
| --- | --- | --- | --- | --- |
| **`budgetlens-budgets`** | `364.54 MB` | Replace FY 2023 Bill (`42,518`) with FY 2023 Enacted Act (`43` sector PDFs) + `2023` Supplementary (tagged cleanly); replace FY 2026 Bill (`58,300`) with `2026-Appropriation-Act.pdf`; add `+3,373` structured 2022/2023 ZIP rows; recompute `year_statistics` & rebuild `budget_fts`. | `+65 to +80 MB` | `~435 MB` |
| **`budgetlens-ledgers`** | `379.63 MB` | New migration `worker/migrations/ledgers/0002_extractive_cepti_ledgers.sql`: `neiti_audit_chunks` + `neiti_audit_fts` (`~14k–18k` chunks over OGA `1999–2023`, FASD `2012–2023`, CEPTI/BOLD; excluding redundant Simplified/Summary PDFs), `neiti_liabilities`, `neiti_ritc_payments`, `neiti_pms_cargoes`, and `icpc_cases` + `icpc_cases_fts`. | `+75 to +95 MB` | `~465 MB` |
| **`budgetlens-app`** | `143.23 MB` | Update `bill_act_diffs` & `bill_act_diff_items` (`2023`, `2024`, `2026`); update `evidence_year` & `evidence_flagged_projects` for `2022`, `2023`, `2026`; enrich matched `contractor_dossiers`; add `4` compact `app_datasets`: `neiti_extractive_summary`, `neiti_fasd_summary`, `icpc_cepti_summary`, `zip_constituency_index_2022_2023`. | `+35 to +48 MB` | `~185 MB` |
| **Total Remote D1 Footprint** | **`887.41 MB` (`17.3%`)** | Full 28-year federal budgets + NOCOPO + GovSpend + OAuGF + NEITI OGA/FASD/Appendices + ICPC CEPTI/Docket | **`+175 to +223 MB`** | **`~1.08 GB / 5.00 GB` (`21.6%`)** |

### New Schema Additions (`worker/migrations/ledgers/0002_extractive_cepti_ledgers.sql`)
- **`neiti_audit_chunks` + `neiti_audit_fts` (`porter unicode61`):** `id`, `doc_id`, `doc_title`, `doc_family` (`'NEITI_OGA' | 'NEITI_FASD' | 'ICPC_CEPTI'`), `audit_years`, `primary_year`, `page_number`, `chunk_index`, `sha256`, `chunk_text`.
- **`neiti_liabilities`:** `id`, `agency` (`'FIRS' | 'NUPRC'`), `audit_year`, `as_at_date`, `company_name`, `norm_company`, `tin`, `currency` (`'USD' | 'NGN'`), `royalty_oil`, `gas_royalty`, `gas_flare`, `ppt`, `cit`, `vat_wht`, `other_tax`, `total_amount`, `notes`.
- **`neiti_ritc_payments`:** `id`, `vendor_name`, `norm_vendor`, `tranche`, `payment_date`, `road_description`, `fi_number`, `currency`, `amount_local`, `fx_rate`, `amount_usd`, `matched_budget_ids_json`, `matched_contract_ocids_json`.
- **`neiti_pms_cargoes`:** `id`, `period_label`, `year`, `month_num`, `dsdp_supplier`, `vessel_name`, `bl_date`, `bl_qty_mt`, `outturn_qty_mt`, `platts_quote_usd_mt`, `differential_ngn`, `differential_usd`.
- **`icpc_cases` + `icpc_cases_fts`:** `case_id` (`PRIMARY KEY`), `case_number`, `case_title`, `defendant_summary`, `mda_name`, `norm_mda`, `charge_no`, `court_name`, `judge_name`, `offence_statute`, `status_label` (`'ONGOING_UNADJUDICATED'`), `pdf_page`, `source_doc`.

*(Note on `budget_records`: no breaking column change required if `2023` Supplementary rows use a recognizable prefix/metadata inside `source_filename` + `project_code` / `forensic_flags_json` tag `'SUPPLEMENTARY_2023'`, keeping zero-downtime compatibility with existing D1 `budgets` queries, OR an additive `ALTER TABLE budget_records ADD COLUMN appropriation_cycle TEXT NOT NULL DEFAULT 'MAIN'` tested first via local/remote D1 migration.)*

---

## 4. Extraction & Selective OCR Pipeline Design

All scripts execute via `.\.venv\Scripts\python.exe` (PyMuPDF `fitz` + stdlib `zipfile`/`xml.etree.ElementTree` + `ingestion/parsers/ocr_engine.py` + `ingestion/parsers/entity_normalizer.py`):

1. **Selective OCR Gate (Page-Level Only):**
   - Inspect every PDF page: if `len(page.get_text("text").strip()) >= 40`, accept native text immediately.
   - Invoke `ocr_engine.py` **only** on sparse/image-only pages (primarily inside `NEITI-OGA-AUDIT-REPORT-2020.pdf`), caching page text by `sha256` + `page_number` so OCR never runs twice.
2. **Budget Schedules & Diff Extensions:**
   - Extend `ingestion/parsers/pdf_parser.py` to accept a folder of sector PDFs (`2023-appropriation-act-by-sector/*.pdf`) as a single logical fiscal-year enactment while preserving each sector PDF's exact `source_filename` and `pdf_page` citation.
   - Add `ingestion/parsers/zip_xlsx_parser.py` for `2022-ZIP-9.xlsx` and `2023-ZIP.xlsx` (including `Senatorial` and `Fed Cons` sheets), handling scientific-notation numbers (`1.0E8 -> 100000000`) and deduplicating against enacted Act rows by normalized `ZIP` project code + title.
   - Extend `ingestion/indexers/bill_act_diff_builder.py`: add `2026` to `TARGET_CYCLES`, wire `2023-appropriation-act-by-sector/` as the FY `2023` Act input, and wire `2024 Appropriation_Bill_Details_NADFund.pdf` as the FY `2024` Bill input.
3. **Structured NEITI Appendices Parser (`ingestion/parsers/neiti_appendix_parser.py`):**
   - Direct OOXML workbook readers (`zipfile` + `xml.etree.ElementTree`) for Appendices `5`, `7`, `8`, `11 (FIRS & NUPRC)`, `13 (RITC)`, `14 (PMS)`, and `16 (Project Cost)` plus DOCX table/paragraph extraction for `Actions-and-Recommendations` and `NEITI-FASD-2022-2023-Remediation`.
   - Automated reconciliation assertions: NUPRC `Royalty Oil` sum checks against Summary sheet (`~$5.02B`), FIRS totals reconcile across tax heads (`PPT+CIT+TET+VAT+WHT`), and RITC rows verify `amount_local / fx_rate ≈ amount_usd`.
4. **ICPC Docket, CEPTI & NEITI Audit Text Indexers:**
   - `ingestion/parsers/icpc_cases_parser.py`: parses `icpc-updated-ongoing-cases-list-21.pdf` (`94`p) using Y-coordinate column clustering/row segmentation (`S/N`, `Parties / Case Title`, `Office / MDA`, `Charge No.`, `Court / Judge`, `Offence & Statute`) and asserts monotonic case sequence integrity.
   - `ingestion/parsers/cepti_parser.py`: extracts Phase IV (`538` projects, `20`-state distribution table), Phase V (`₦30.98bn` appropriated, `₦25.17bn` paid, `₦5.62bn` savings, contractor return-to-site recoveries), and `BudgetAnalysis-BOLD.pdf` padding indicators into structured JSON.
   - `ingestion/indexers/neiti_indexer.py`: chunks NEITI OGA (`1999–2023`) + FASD (`2012–2023`) PDFs into `~1,200`-char overlapping chunks, extracts FASD summary tables (FAAC tiers, NDDC, TETFund, NCDMB, NSIA, Ecological Fund), and executes normalized matching between `neiti_ritc_payments` and Federal Ministry of Works `budget_records` / `nocopo_contracts`.

---

## 5. Worker API Surface (`worker/routes/`)

Keep endpoints minimal, paginated (`limit <= 100`), SQL-indexed, and cache-friendly:

- **Extend `worker/routes/search.ts`:**
  - Add `neiti` (`neiti_audit_fts`) and `icpc` (`icpc_cases_fts`) ledger scopes to `GET /api/v1/search` and `UniversalSearchModal`.
  - Append `ritcPayments` and `icpcCaseRefs` (with `statusLabel: 'ONGOING_UNADJUDICATED'`) to `GET /api/v1/contractors/:key`.
- **New router `worker/routes/extractiveAndIntegrity.ts` (mounted at `/api/v1`):**
  - `GET /api/v1/neiti/summary` — precomputed `app_datasets['neiti_extractive_summary']` (O&G revenue series, top FIRS/NUPRC debtors, PMS differential trend, RITC dual-funding candidates).
  - `GET /api/v1/neiti/liabilities` — filterable/paginated FIRS & NUPRC corporate debt rows (`agency`, `q`, `currency`, `limit`, `offset`).
  - `GET /api/v1/neiti/ritc-roads` — NNPC Road Tax-Credit rows joined with matched Works budget line items and procurement contracts.
  - `GET /api/v1/neiti/fasd` — precomputed `app_datasets['neiti_fasd_summary']` (FAAC tiers + NDDC/TETFund/NCDMB/NSIA/Ecological Fund multi-year flows + search snippets).
  - `GET /api/v1/icpc/cepti` — precomputed `app_datasets['icpc_cepti_summary']` + `zip_constituency_index_2022_2023` (Phase IV/V state scorecards & Senatorial/Fed Constituency ZIP tables).
  - `GET /api/v1/icpc/cases` — paginated ongoing court docket filterable by `mda`, `court`, and `q`, always embedding the mandatory legal presumption-of-innocence attribution string.
- **Extend `worker/routes/ai.ts`:**
  - Wire `neiti_audit_fts`, `neiti_liabilities`, `neiti_ritc_payments`, and `icpc_cases_fts` into the Grounded AI tool-retrieval pipeline with exact numeric + citation verification (`verifyGroundedResponse`) and zero internal filename leaks (`sanitizePublicAiText`).

---

## 6. Frontend UI Enrichment Plan (`src/components/`)

Avoid sidebar bloat: enrich existing observatory workspaces directly and add at most **1** cohesive Observatory tab (**`Extractive & FAAC Ledger`**) alongside `CBN & Debt Ledger`. Maintain strict **UI Purity** (zero developer/infrastructure terms like `Cloudflare`, `D1`, `SQLite`, `wrangler`, or local filenames).

| UI Surface / Component | Planned Enrichment |
| --- | --- |
| **`BudgetPaddingDiffExplorer.tsx`** (`Bill vs. Act Diff`) | Immediately serves **FY 2023**, **FY 2024**, and **FY 2026** full line-item Bill-vs-Act diffs plus **2022 & 2023 ZIP Constituency Drilldown** (Senatorial District & Federal Constituency filters). |
| **`ExtractiveAndFaacExplorer.tsx`** *(1 New Tab: `Extractive & FAAC Ledger`)* | Four clean sub-views inside one ledger hub: **(1)** FIRS & NUPRC Unpaid Liabilities, **(2)** NNPC Road Tax Credits vs. Federal Works Budget, **(3)** PMS Import & Subsidy Differential (2022–2023), and **(4)** FAAC & Statutory Agencies (FASD 2012–2023). |
| **`OaugfNegligenceExplorer.tsx`** (`Audit & Accountability`) | Expands with a clean sub-toggle or companion section for **ICPC CEPTI Project Tracking (Phases IV–V)** and **ICPC Ongoing Court Docket** (with mandatory *"Public court record — defendants are presumed innocent unless convicted"* banner). |
| **`ContractorHistoryModal.tsx` & `ExecutionProcurementExplorer.tsx`** | Adds NNPC RITC road payment timeline badges and flags potential RITC/Works dual-funding candidates alongside federal procurement & treasury disbursements. |
| **`MdaIntegrityScorecardPanel.tsx`** | Displays NEITI remediation flags, CEPTI tracked project findings, and count of published ICPC ongoing cases linked to each MDA (attributed, strictly non-accusatory). |
| **`CitizenAccountabilityHub.tsx` & `GeoIntelligenceWorkspace.tsx`** | Unlocks 2022–2023 constituency ZIP project lookup (by Senatorial District & Federal Constituency), CEPTI state completion rates, and FASD state allocation context. |
| **`UniversalSearchModal.tsx`, `GroundedAiAssistantWidget.tsx`, `SourcesMethodologyPage.tsx`** | Adds NEITI OGA/FASD, RITC Roads, and ICPC Docket search pills, grounded AI citations, and full official methodology/provenance attribution. |

---

## 7. Phased Rollout Roadmap (4 Independently Ship-Safe Phases)

| Phase | Scope | Verification Gate & D1 Upload Hygiene |
| --- | --- | --- |
| **Phase 1: Budget Completeness & ZIP Constituency Unlock** | Ingest `2023` Act (43 PDFs), `2023` Supplementary, `2024` Bill, `2026` Act, and `2022/2023` ZIP `.xlsx` -> rebuild `bill_act_diffs` (`2023`, `2024`, `2026`), `year_statistics`, `evidence_year`, `evidence_flagged_projects`, `budget_fts`. | Verify FY `2023` & `2026` totals match official Act summaries; verify `0` double-counted Supplementary/ZIP rows; re-chunk `app_dataset_chunks <= 75 KB` before `cf d1 import`; run Vitest + Playwright + live HTTP checks. |
| **Phase 2: Structured NEITI Excel Forensics (`0` OCR)** | Apply `ledgers/0002` migration -> parse Appendices `5`, `7`, `8`, `11`, `13`, `14`, `16` -> run RITC-vs-Works entity/corridor linker -> launch `Extractive & FAAC Ledger` (first 3 sub-views) & update contractor dossiers. | Assert FIRS/NUPRC workbook checksum totals; verify all SQL imports pass cleanly; inspect RITC matches manually for false positives before tagging `POTENTIAL_DUAL_FUNDING`. |
| **Phase 3: ICPC CEPTI & Court Docket Integration** | Parse CEPTI Phases IV & V, `BudgetAnalysis-BOLD.pdf`, and `icpc-updated-ongoing-cases-list-21.pdf` -> populate `icpc_cases` + `icpc_cepti_summary` -> enrich Audit Hub, MDA Scorecards, Citizen Hub, and Search. | Assert sequential docket completeness & clean court/charge parsing; verify mandatory legal neutrality banner renders on every case view & search snippet. |
| **Phase 4: Full-Text NEITI OGA (`1999–2023`) & FASD (`2012–2023`) + Selective OCR** | Run selective page-level OCR on `NEITI-OGA-AUDIT-REPORT-2020.pdf` sparse pages -> chunk & FTS5-index OGA + FASD volumes -> build `neiti_fasd_summary` -> wire FASD tab + Grounded AI integration. | Confirm remote D1 storage `< 1.5 GB / 5.00 GB`; test live FTS search & Grounded AI queries across OGA/FASD; verify zero leaked filenames or infra jargon. |

---

## 8. Risk Register, Data Quality Safeguards & Verification Gates

- **Double-Counting Prevention:** `Approved 2023 Supplementary Details_Final.pdf` must be clearly segregated (`SUPPLEMENTARY_2023`) from Main Act totals; `2022-ZIP-9.xlsx` and `2023-ZIP.xlsx` must deduplicate against enacted Act ZIP rows by project code before inserting into `budget_records`.
- **Legal Neutrality & Snapshot Attribution:** Every ICPC docket row must carry `ONGOING_UNADJUDICATED` status and display the ICPC publication context + presumption-of-innocence disclaimer. Every NEITI/FIRS/NUPRC liability figure must visibly retain its official *"as at"* snapshot date (e.g., FIRS as at `30 June 2024`; NUPRC as at `31 August 2024`).
- **Cloudflare €5 Paid Plan Protection:** Keep `app_dataset_chunks <= 75 KB` per SQL statement (avoid `SQLITE_TOOBIG`), wrap local SQLite writes in `BEGIN/COMMIT`, paginate every ledger endpoint (`<= 100` rows/request), and track remote D1 storage after every phase (`npx cf d1 info ...`).
- **UI Purity & Repository Hygiene:** Never expose developer/database/filesystem terms (`Cloudflare`, `D1`, `SQLite`, `wrangler`, `public/datasets/`, raw local paths) in `src/**/*.tsx`, and keep `cepti-neit/` untracked/gitignored so raw PDFs are never pushed to GitHub.
- **Per-Phase Mandatory Verification Gate:** After every phase: `npx tsc -b`, `npm run worker:typecheck`, `npm run cf:build`, `npx vitest run --maxWorkers=2`, `npx playwright test`, plus live production `Invoke-RestMethod` API assertions and D1 storage telemetry.

---

## 9. Open Decisions Before Phase 1 Execution

1. **Execution Cadence:** Should we start immediately with **Phase 1** (2023/2026 Acts + 2024 Bill + 2022/2023 ZIPs — highest immediate user-facing impact), or batch Phase 1 + Phase 2 together before deploying?
2. **ICPC Placement in Sidebar:** Should **ICPC CEPTI & Ongoing Docket** live as dedicated sub-views inside the existing `OAuGF Negligences` tab (renamed `Audit & Accountability`) to keep the sidebar super compact, or as its own sidebar item?
3. **2023 Supplementary Display:** Inside `1999–2026 Compare` and `Bill vs. Act Diff`, should FY 2023 show **`Main Act Only`** by default with a clickable **`+ 2023 Supplementary`** toggle/badge, or combine them in headline totals with a split breakdown?

---

## 10. Live Execution State & Free-Tier Multi-Day Continuation Runbook

> [!IMPORTANT]
> **For Next Agent / Continuation Run:** Read this section first. **Windows 1–19 (`y2026_s08`), 100% FY 2023, 80-row RITC restoration, and UI/party-logo/D1 quota fixes are COMPLETE & DEPLOYED** (`Version ID: 4f97fd17-d4f5-4ad5-9869-86987af24913`). Only the **`4` remaining `y2026_s09`..`y2026_s12` slices** (`DB_BUDGETS`) remain — tracked in `remote_sync_state.json`.

### 10.1 Completed & Verified State (Local Workspace + `.cloudflare/state`)
- **Extracted Corpus (`ingestion/extracted_cepti_neit/`, `19` files, `100.52 MB`):**
  - `2023` Act (`43` sector PDFs, `41,957` rows, `₦26.81T`), `2023` Supplementary (`471` rows, `₦2.139T`), `2024` Bill (`41,857` rows, `₦25.26T`), `2026` Act (`64,758` rows, `₦42.67T`).
  - `2022` ZIP (`1,713` rows, `₦100.00B`) & `2023` ZIP (`1,373` rows, `₦100.00B`: `267` Senatorial / `531` Fed Cons / `575` Uncategorised).
  - NEITI structured appendices (`19` FIRS debtors totaling `$21.93M + ₦492.77M`, `532` NUPRC entries, **`80` unique RITC DB rows / `71` Works corridor overlaps** restored via sequential `RITC-{len(records)+1:04d}` IDs in `neiti_appendix_parser.py` and `sync_ritc_80.py`, `543` PMS cargos, `2022/2023` crude lifting, `12` JV cost assessments).
  - ICPC (`425` ongoing court cases, `197` CEPTI chunks) + NEITI OGA (`3,737` chunks across `11` PDFs, `5` selective WinRT OCR pages) + NEITI FASD (`2,567` chunks across `3` PDFs, `52` selective WinRT OCR pages).
- **Local D1 Databases (`.cloudflare/state/v3/d1/miniflare-D1DatabaseObject`):**
  - Applied `worker/migrations/ledgers/0002_extractive_cepti_ledgers.sql` locally.
  - `budget_records`: **`568,779`** rows (`budget_fts_docsize = 568,779`); FY `2022` (`48,280`), FY `2023` (`43,801`), FY `2026` (`64,758`).
  - `bill_act_diffs`: **FY `2023`**, **`2024`**, and **`2026`** upgraded to `LINE_ITEM_SCHEDULE`.
  - `year_statistics`, `evidence_year/2022|2023|2026`, `evidence_flagged_projects`, and `registry` refreshed.
  - `DB_LEDGERS`: `neiti_liabilities` (`551`), `neiti_ritc_payments` (`80`), `neiti_pms_cargoes` (`543`), `icpc_cases` (`425`), `neiti_audit_chunks` (`6,501`) + FTS5 tables built.
  - `DB_APP`: Added `neiti_extractive_summary`, `neiti_fasd_summary`, `icpc_cepti_summary`, `zip_constituency_index_2022_2023`.
- **Code, Tests & Local Builds (`0` failures):**
  - Worker: `worker/routes/extractiveAndIntegrity.ts`, `worker/index.ts`, `worker/routes/search.ts`, `worker/routes/ai.ts`.
  - UI: `src/components/ExtractiveAndFaacExplorer.tsx`, `src/components/Sidebar.tsx`, `src/App.tsx`, `src/components/OaugfNegligenceExplorer.tsx`, `src/components/ContractorHistoryModal.tsx`, `src/components/SourcesMethodologyPage.tsx`.
  - Verified: `npx tsc -b`, `npm run worker:typecheck`, `npm run build:ui`, `npm run cf:build`, `npx vitest run --maxWorkers=2` (**`27` files / `120` tests passed**), `npx playwright test` (**`4/4` passed**).
  - Pre-generated Remote SQL Bundle (`sql/`): `C:\Users\lol\.gemini\antigravity\brain\f4b9dbe8-98b7-4b91-9b9a-4641a7c5b5ac\scratch\enrichment_sync\sql\` (`39` files, `124.55 MB`, max stmt `70,399` bytes).
  - Pre-generated Incremental FTS5 Budget Bundle (`sql_inc/`): `21` Free-Tier-safe batches (`41` SQL files, `manifest.json`, zero `rebuild` statements) verified locally in SQLite across all `21` slices (`budget_fts` `integrity-check` passed after every slice, final parity exact).

### 10.2 Hard Free-Tier Constraints & Critical Safety Rules
1. **Account Limit & Empirically Proven D1 Write + Read Billing:** Remote Cloudflare account is currently on **Free D1 Tier** (`100,000` rows written/UTC day and **`5,000,000` rows read/UTC day** hard caps, resetting at **`00:00 UTC` = `01:00 WAT/CET`**; `500 MB` max storage per D1 DB). On `DB_BUDGETS` (`budget_records` has `9` indexes: `sqlite_autoindex_budget_records_1` + `8` secondary indexes), Cloudflare D1 bills **`10` `rows_written` per inserted row**, **`1` `rows_written` per deleted row**, and **`2` `rows_written` per incremental `budget_fts` insert** (verified exact on `zip2022`: `1,713 × 12 = 20,556` `rows_written`). To preserve the `5M` daily read cap, avoid unnecessary full-table `SELECT COUNT(*)` queries on `budget_records`/`budget_fts` and close idle browser tabs polling `/api/v1/datasets/registry?t=...`.
2. **NEVER Run Full `budget_fts` Rebuild on Free Tier:** Running `INSERT INTO budget_fts(budget_fts) VALUES('rebuild');` rewrites all `568,779` FTS index rows in a single statement and **will immediately blow past `100,000` writes** with Error `7500`.
3. **Pre-Built Incremental FTS5 Slicing (`build_incremental_budget_slices.py`):** All remaining `DB_BUDGETS` swaps (`2022` ZIP + `2023` Act + `2026` Act) are pre-partitioned into **`21` deterministic `rowid`-ranged slices** under `sql_inc/`:
   - **`zip2022`** (`1` batch): insert `1,713` `2022` ZIP rows at `rowid 559326..561038` (`~17.1k` table+index / `<= 19.2k` worst-case writes).
   - **`y2023_s01`..`y2023_s08`** (`8` batches): evenly delete old `2023` Bill (`rowid 360159..402676`, `42,518` rows) & insert new `2023` Act+Supp+ZIP (`rowid 561039..604839`, `43,801` rows) with incremental `budget_fts` `'delete'` + `INSERT` (`<= 60.1k` table+index / `<= 73.1k` worst-case writes per slice).
   - **`y2026_s01`..`y2026_s12`** (`12` batches): evenly delete old `2026` Bill (`rowid 501026..559325`, `58,300` rows) & insert new `2026` Act (`rowid 604840..669597`, `64,758` rows) with incremental `budget_fts` updates (`<= 58.8k` table+index / `<= 71.2k` worst-case writes per slice).
4. **Stay Under `80,000` Row Writes per UTC Day:** Run at most **1 incremental slice per UTC day** via `upload_enrichment_d1.py --batch next` (exception: `zip2022` only uses `~17.1k–19.2k` writes and can optionally run inside `2026-12-05 UTC`'s remaining `~39.9k` headroom if explicitly approved).

### 10.3 Step-by-Step Remote Continuation Schedule

| UTC Window | Exact Scope & Files | Actual / Est. D1 Writes | Command / Action | Unlocks Live Immediately |
| --- | --- | --- | --- | --- |
| **Window 1 (Day 1 — COMPLETE LIVE `2026-12-04`)** | 1. Remote migration `worker/migrations/ledgers/0002_extractive_cepti_ledgers.sql` (`✅`)<br>2. `ledgers_extractive_icpc_part01..03.sql` (`8,107` stmts, `38,903` writes)<br>3. `app_bill_act_diffs_part01..02.sql` (`4,808` stmts, `15,905` writes)<br>4. `app_enrichment_datasets_part01.sql` & `app_evidence_year_refresh_part01.sql` (`42` stmts, `84` writes)<br>5. `app_flagged_projects_refresh_part01.sql` (`2022` year, `1,675` stmts)<br>6. `budgets_year_stats_refresh_part01.sql` (`3` stmts, `3` writes) | `~68k / 100k` (completed cleanly, `remote_sync_state.json` saved) | Deployed via `npm run cf:build` + `cf deploy --prebuilt --mode production` (`Version ID: 0fd61d78-fdb7-4ad2-841e-d3f36eb2a905`) | **All new UI tabs & APIs live:** `Extractive & FAAC` (`FIRS/NUPRC`, `RITC`, `PMS`, `FASD`), `ICPC CEPTI & Court Docket`, full `2023/2024/2026` `LINE_ITEM_SCHEDULE` diffs, `year_statistics`, `evidence_year_stats`, and `2022` flagged projects |
| **Window 2 (Day 2 — COMPLETE LIVE `2026-12-05`)** | `app_flagged_projects_refresh_part02..08.sql` (`13,138` stmts completing remaining `2022` + full `2023` & `2026` refreshes; verified `2022: 3,075`, `2023: 2,611`, `2026: 9,124`) | `60,102 / 100k` (actual reported writes; `remote_sync_state.json` saved) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch day2` (Exit `0`) | Full upgraded `2022`, `2023` & `2026` flagged project evidence badges & OAuGF/padding cross-ledger counts live (`budgetlens-app: 158.01 MB`) |
| **Window 3 (`zip2022` — COMPLETE LIVE `2026-12-05`)** | `zip2022_part01.sql`: inserted `1,713` `2022` ZIP rows (`rowid 559326..561038`) + incremental `budget_fts` insert (`1,714` stmts) | `20,556` actual writes (`80,658 / 100k` UTC-day cumulative) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | `2022` ZIP (`1,713` rows) live & FTS-searchable (`/api/v1/search?q=ZIP20220001`; `total_records = total_fts = 561,038`; `FY 2022 = 48,280`) |
| **Window 4 (`y2023_s01` — COMPLETE LIVE `2026-12-06`)** | `y2023_s01_part01..02.sql`: deleted old `2023` Bill `360159..365473` (`5,315` rows) + inserted new `2023` Act `561039..566514` (`5,476` rows) + incremental `budget_fts` | `76,342 / 100k` (`58,029 + 18,313` actual writes; `budgetlens-budgets = 367.71 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | First 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,476`) |
| **Window 5 (`y2023_s02` — COMPLETE LIVE `2026-12-07`)** | `y2023_s02_part01..02.sql`: deleted old `2023` Bill `365474..370788` (`5,315` rows) + inserted new `2023` Act `566515..571989` (`5,475` rows) + incremental `budget_fts` | `76,330 / 100k` (`63,518 + 12,812` actual writes; `budgetlens-budgets = 386.59 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Second 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`) |
| **Window 6 (`y2023_s03` — COMPLETE LIVE `2026-12-08`)** | `y2023_s03_part01..02.sql`: deleted old `2023` Bill `370789..376103` (`5,315` rows) + inserted new `2023` Act `571990..577464` (`5,475` rows) + incremental `budget_fts` | `76,330 / 100k` (`62,726 + 13,604` actual writes; `budgetlens-budgets = 387.51 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Third 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`) |
| **Window 7 (`y2023_s04` — COMPLETE LIVE `2026-12-09`)** | `y2023_s04_part01..02.sql`: deleted old `2023` Bill `376104..381418` (`5,315` rows) + inserted new `2023` Act `577465..582939` (`5,475` rows) + incremental `budget_fts` | `76,330 / 100k` (`61,901 + 14,429` actual writes; `budgetlens-budgets = 388.44 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Fourth 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`) |
| **Window 8 (`y2023_s05` — COMPLETE LIVE `2026-12-10`)** | `y2023_s05_part01..02.sql`: deleted old `2023` Bill `381419..386733` (`5,315` rows) + inserted new `2023` Act `582940..588414` (`5,475` rows) + incremental `budget_fts` | `76,330 / 100k` (`59,239 + 17,091` actual writes; `budgetlens-budgets = 389.64 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Fifth 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`) |
| **Window 9 (`y2023_s06` — COMPLETE LIVE `2026-12-13`)** | `y2023_s06_part01..02.sql`: deleted old `2023` Bill `386734..392048` (`5,315` rows) + inserted new `2023` Act `588415..593889` (`5,475` rows) + incremental `budget_fts` | `76,330 / 100k` (`56,720 + 19,610` actual writes; `budgetlens-budgets = 391.34 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Sixth 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`) |
| **Window 10 (`y2023_s07` — COMPLETE LIVE `2026-12-15`)** | `y2023_s07_part01..02.sql`: deleted old `2023` Bill `392049..397362` (`5,314` rows) + inserted new `2023` Act `593890..599364` (`5,475` rows) + incremental `budget_fts` | `76,328 / 100k` (`65,210 + 11,118` actual writes; `budgetlens-budgets = 392.29 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Seventh 1/8th of `2023` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`) |
| **Window 11 (`y2023_s08` — COMPLETE LIVE `2026-12-16`)** | `y2023_s08_part01..02.sql`: deleted remaining `2023` Bill `397363..402676` (`5,314` rows) + inserted remaining `2023` Act+Supp+ZIP `599365..604839` (`5,475` rows) + incremental `budget_fts` | `76,328 / 100k` (`61,382 + 14,946` actual writes; `budgetlens-budgets = 393.62 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Completes **100%** of `2023` Enacted Act + Supplementary + ZIP in raw table & Universal Search (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,475`; `562,321` total rows) |
| **Window 12 (`y2026_s01` — COMPLETE LIVE `2026-12-17`)** | `y2026_s01_part01..02.sql`: deleted old `2026` Bill `501026..505884` (`4,859` rows) + inserted new `2026` Act `604840..610236` (`5,397` rows) + incremental `budget_fts` | `74,482 / 100k` (`63,046 + 11,436` actual writes; `budgetlens-budgets = 395.10 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | First 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,397`) |
| **Window 13 (`y2026_s02` — COMPLETE LIVE `2026-12-18`)** | `y2026_s02_part01..02.sql`: deleted old `2026` Bill `505885..510743` (`4,859` rows) + inserted new `2026` Act `610237..615633` (`5,397` rows) + incremental `budget_fts` | `74,482 / 100k` (`62,463 + 12,019` actual writes; `budgetlens-budgets = 396.73 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Second 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,397`) |
| **Window 14 (`y2026_s03` — COMPLETE LIVE `2026-12-19`)** | `y2026_s03_part01..02.sql`: deleted old `2026` Bill `510744..515602` (`4,859` rows) + inserted new `2026` Act `615634..621030` (`5,397` rows) + incremental `budget_fts` | `74,482 / 100k` (`57,777 + 16,705` actual writes; `budgetlens-budgets = 398.51 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Third 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,397`) |
| **Window 15 (`y2026_s04` — COMPLETE LIVE `2026-12-20`)** | `y2026_s04_part01..02.sql`: deleted old `2026` Bill `515603..520461` (`4,859` rows) + inserted new `2026` Act `621031..626427` (`5,397` rows) + incremental `budget_fts` | `74,482 / 100k` (`53,641 + 20,841` actual writes; `budgetlens-budgets = 400.82 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Fourth 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,397`) |
| **Window 16 (`y2026_s05` — COMPLETE LIVE `2026-12-21`)** | `y2026_s05_part01..02.sql`: deleted old `2026` Bill `520462..525319` (`4,858` rows) + inserted new `2026` Act `626428..631824` (`5,397` rows) + incremental `budget_fts` | `74,480 / 100k` (`57,522 + 16,958` actual writes; `budgetlens-budgets = 402.40 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Fifth 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,397`) |
| **Window 17 (`y2026_s06` — COMPLETE LIVE `2026-12-26`)** | `y2026_s06_part01..02.sql`: deleted old `2026` Bill `525320..530177` (`4,858` rows) + inserted new `2026` Act `631825..637221` (`5,397` rows) + incremental `budget_fts` | `74,480 / 100k` (`55,366 + 19,114` actual writes; `budgetlens-budgets = 404.28 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Sixth 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,397`) |
| **Window 18 (`y2026_s07` — COMPLETE LIVE `2026-12-27`)** | `y2026_s07_part01..02.sql`: deleted old `2026` Bill `530178..535035` (`4,858` rows) + inserted new `2026` Act `637222..642617` (`5,396` rows) + incremental `budget_fts` | `74,468 / 100k` (`58,204 + 16,264` actual writes; `budgetlens-budgets = 405.92 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Seventh 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,396`) |
| **Window 19 (`y2026_s08` — COMPLETE LIVE `2026-12-28`)** | `y2026_s08_part01..02.sql`: deleted old `2026` Bill `535036..539893` (`4,858` rows) + inserted new `2026` Act `642618..648013` (`5,396` rows) + incremental `budget_fts` | `74,468 / 100k` (`55,608 + 18,860` actual writes; `budgetlens-budgets = 407.88 MB`) | Ran `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` (Exit `0`) | Eighth 1/12th of `2026` Enacted Act live & FTS-verified (`old_remaining = 0`, `new_inserted = new_fts_inserted = 5,396`) |
| **Windows 20–23 (`y2026_s09` — NEXT at `2026-12-29 00:00 UTC`, 4 slices)** | Remaining `2026` swap (`y2026_s09`..`y2026_s12`, `8` SQL files): incrementally replace remaining `19,432` old `2026` Bill rows (`539894..559325`) with remaining `21,584` `2026` Act rows (`648014..669597`), finishing at exact `568,779` parity | `~74k–76k` actual (`~58.8k` table+index) / day | Run `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch next` once per UTC day; verify `COUNT(budget_records) == COUNT(budget_fts_docsize) == 568,779` | 100% raw `2026` Enacted Act searchable in raw table & AI FTS |
| **Fast-Track Option (Workers Paid)** | If Workers Paid (`$5/€5` mo, `50M` writes/mo) is activated at any point | Remaining `4` slices (`21,584` inserts + `19,432` deletes) | Run `.\.venv\Scripts\python.exe "...\upload_enrichment_d1.py" --batch budgets_inc_all` | Imports all `4` remaining pre-verified incremental slices in one command without daily waits |

### 10.4 Verification Checklist After Windows 1–18 & 22-Tab Quota Fixes (`Version ID: f4a593bb-a689-4ec2-8d5d-ad7868c616e1`)
1. [x] Confirmed `GET https://budgetlens.breezeatnight.workers.dev/api/v1/health?deep=1` returns `200` (`ok: true`, `budget_records: 561,038`, `nocopo_contracts: 98,866`, `app_datasets: 89`).
2. [x] Confirmed `GET /api/v1/neiti/summary`, `/api/v1/neiti/liabilities?agency=FIRS&currency=USD` (`totalMatches: 6`, `asAtDate: "2024-06-30"`), `/api/v1/neiti/liabilities?limit=3` (`totalMatches: 551`, USD-sorted first: `$508.36M`), `/api/v1/neiti/ritc-roads?limit=100` (`totalMatches: 80`), `/api/v1/neiti/ritc-roads?dual_funded_only=1&limit=100` (`totalMatches: 71`), `/api/v1/neiti/fasd?q=NDDC` (`reports: 3`, `totalChunks: 2,567`, `searchHits: 25`), `/api/v1/icpc/cepti` (`ok: true`, `zipConstituency` present), and `/api/v1/icpc/cases?limit=5` (`totalMatches: 425`, `legalNotice` present, `statusLabel: "ONGOING_UNADJUDICATED"`) all return `200`.
3. [x] Confirmed `GET /api/v1/forensics/padding?year=2023`, `?year=2024`, `?year=2026` all return `comparisonScope: "LINE_ITEM_SCHEDULE"` (`1,600` rows each).
4. [x] Confirmed live `GET /api/v1/procurement/contractor-history` returns RITC matches for `SALINI NIGERIA LIMITED` (`5` tranches, `₦5.61B`), `SETRACO NIGERIA LIMITED` (`2` tranches, `₦8.05B`), and `CGC Nigeria Limited` (`20` tranches, `₦71.06B`).
5. [x] Ran `cf d1 get <id>` for `budgetlens-budgets = 407.88 MB` (after Window 19 `y2026_s08`), with `budgetlens-ledgers = 393.29 MB` and `budgetlens-app = 158.01 MB` (all `< 500 MB`).
6. [x] Confirmed `y2026_s08` remote `DB_BUDGETS` range parity (`old_remaining = 0`, `old_fts_remaining = 0`, `new_inserted = 5,396`, `new_fts_inserted = 5,396`, `10,794` rows read), deployed UI/theme/diverging-chart/party-logo updates (`b0d8de0`, Version ID `4f97fd17-d4f5-4ad5-9869-86987af24913`), and verified `27/27` Vitest files (`120/120` tests) + `tsc -b` + `worker:typecheck` passed cleanly.
7. [x] Verified `git status` keeps `cepti-neit/`, `ingestion/extracted_cepti_neit/`, `.env`, and `.cloudflare/` untracked/ignored.

