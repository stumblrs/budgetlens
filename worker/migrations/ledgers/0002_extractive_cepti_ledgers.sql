-- BudgetLens D1 Schema Migration: budgetlens-ledgers (0002)
-- Adds NEITI Oil & Gas / FASD / CEPTI FTS5 chunks, NEITI structured liabilities,
-- NNPC Road Infrastructure Tax Credit (RITC) payments, NNPCL PMS cargos, and ICPC court docket.
-- Note: Cloudflare D1 forbids explicit BEGIN TRANSACTION / COMMIT inside migration files.

CREATE TABLE IF NOT EXISTS neiti_audit_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id TEXT NOT NULL,
  doc_title TEXT NOT NULL,
  doc_family TEXT NOT NULL,
  audit_years TEXT NOT NULL,
  primary_year INTEGER,
  page_number INTEGER NOT NULL,
  chunk_index INTEGER NOT NULL,
  ocr_used INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT NOT NULL,
  chunk_text TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_neiti_chunks_family ON neiti_audit_chunks(doc_family);
CREATE INDEX IF NOT EXISTS idx_neiti_chunks_year ON neiti_audit_chunks(primary_year);
CREATE INDEX IF NOT EXISTS idx_neiti_chunks_doc ON neiti_audit_chunks(doc_id);

CREATE VIRTUAL TABLE IF NOT EXISTS neiti_audit_fts USING fts5(
  doc_title,
  doc_family,
  chunk_text,
  content='neiti_audit_chunks',
  content_rowid='id',
  tokenize='porter unicode61'
);

CREATE TABLE IF NOT EXISTS neiti_liabilities (
  id TEXT PRIMARY KEY,
  agency TEXT NOT NULL,
  sheet_category TEXT NOT NULL DEFAULT '',
  is_nnpc INTEGER NOT NULL DEFAULT 0,
  audit_year INTEGER NOT NULL DEFAULT 2023,
  as_at_date TEXT NOT NULL,
  company_name TEXT NOT NULL,
  norm_company TEXT NOT NULL,
  tin TEXT NOT NULL DEFAULT '',
  business_arrangement TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL,
  ppt_amount REAL NOT NULL DEFAULT 0,
  cit_amount REAL NOT NULL DEFAULT 0,
  tet_amount REAL NOT NULL DEFAULT 0,
  vat_amount REAL NOT NULL DEFAULT 0,
  wht_amount REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL DEFAULT 0,
  remark TEXT NOT NULL DEFAULT '',
  source_filename TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_neiti_liab_agency_curr ON neiti_liabilities(agency, currency, total_amount DESC);
CREATE INDEX IF NOT EXISTS idx_neiti_liab_company ON neiti_liabilities(norm_company);

CREATE TABLE IF NOT EXISTS neiti_ritc_payments (
  id TEXT PRIMARY KEY,
  sn INTEGER NOT NULL,
  vendor_name TEXT NOT NULL,
  norm_vendor TEXT NOT NULL,
  tranche TEXT NOT NULL DEFAULT '',
  payment_date TEXT NOT NULL DEFAULT '',
  road_description TEXT NOT NULL,
  fi_number TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'NGN',
  amount_local REAL NOT NULL DEFAULT 0,
  fx_rate REAL NOT NULL DEFAULT 0,
  amount_usd REAL NOT NULL DEFAULT 0,
  matched_budget_count INTEGER NOT NULL DEFAULT 0,
  matched_budget_json TEXT NOT NULL DEFAULT '[]',
  matched_contract_count INTEGER NOT NULL DEFAULT 0,
  matched_contract_json TEXT NOT NULL DEFAULT '[]',
  source_filename TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_neiti_ritc_vendor ON neiti_ritc_payments(norm_vendor);
CREATE INDEX IF NOT EXISTS idx_neiti_ritc_amt ON neiti_ritc_payments(amount_local DESC);

CREATE TABLE IF NOT EXISTS neiti_pms_cargoes (
  id TEXT PRIMARY KEY,
  sheet_name TEXT NOT NULL,
  month_iso TEXT NOT NULL DEFAULT '',
  supplier TEXT NOT NULL,
  norm_supplier TEXT NOT NULL,
  vessel TEXT NOT NULL DEFAULT '',
  laycan TEXT NOT NULL DEFAULT '',
  bl_date TEXT NOT NULL DEFAULT '',
  bl_qty_mt REAL NOT NULL DEFAULT 0,
  outturn_qty_mt REAL NOT NULL DEFAULT 0,
  platts_usd_mt REAL NOT NULL DEFAULT 0,
  unit_cost_usd_mt REAL NOT NULL DEFAULT 0,
  usd_value REAL NOT NULL DEFAULT 0,
  differential_val REAL NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_neiti_pms_sheet ON neiti_pms_cargoes(sheet_name);
CREATE INDEX IF NOT EXISTS idx_neiti_pms_supplier ON neiti_pms_cargoes(norm_supplier);

CREATE TABLE IF NOT EXISTS icpc_cases (
  case_id TEXT PRIMARY KEY,
  case_number INTEGER NOT NULL,
  case_title TEXT NOT NULL,
  mda_name TEXT NOT NULL DEFAULT '',
  norm_mda TEXT NOT NULL DEFAULT '',
  charge_no TEXT NOT NULL DEFAULT '',
  court_and_judge TEXT NOT NULL DEFAULT '',
  offence_statute TEXT NOT NULL DEFAULT '',
  status_label TEXT NOT NULL DEFAULT 'ONGOING_UNADJUDICATED',
  pdf_page INTEGER NOT NULL DEFAULT 1,
  source_filename TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_icpc_cases_mda ON icpc_cases(norm_mda);
CREATE INDEX IF NOT EXISTS idx_icpc_cases_num ON icpc_cases(case_number ASC);

CREATE VIRTUAL TABLE IF NOT EXISTS icpc_cases_fts USING fts5(
  case_title,
  mda_name,
  charge_no,
  court_and_judge,
  offence_statute,
  content='icpc_cases',
  content_rowid='rowid',
  tokenize='porter unicode61'
);
