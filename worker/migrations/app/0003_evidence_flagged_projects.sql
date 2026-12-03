-- BudgetLens D1 Migration: Full-year v3.0 Evidence Engine flagged projects index
-- Note: Cloudflare D1 forbids explicit BEGIN TRANSACTION / COMMIT inside migration files.

CREATE TABLE IF NOT EXISTS evidence_flagged_projects (
  id TEXT PRIMARY KEY,
  financial_year INTEGER NOT NULL,
  project_code TEXT NOT NULL DEFAULT '',
  project_name TEXT NOT NULL DEFAULT '',
  mda_name TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT '',
  amount_naira INTEGER NOT NULL DEFAULT 0,
  pdf_page INTEGER NOT NULL DEFAULT 1,
  highest_severity TEXT NOT NULL DEFAULT 'low',
  rule_count INTEGER NOT NULL DEFAULT 1,
  cross_ledger_count INTEGER NOT NULL DEFAULT 0,
  compound_risk_score REAL NOT NULL DEFAULT 0,
  paid_on_paper INTEGER NOT NULL DEFAULT 0,
  bill_inserted INTEGER NOT NULL DEFAULT 0,
  mda_oaugf_issues INTEGER NOT NULL DEFAULT 0,
  mda_personal_payout INTEGER NOT NULL DEFAULT 0,
  rule_ids_csv TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_efp_year_score
  ON evidence_flagged_projects(financial_year, compound_risk_score DESC, amount_naira DESC);
CREATE INDEX IF NOT EXISTS idx_efp_year_sev
  ON evidence_flagged_projects(financial_year, highest_severity, compound_risk_score DESC);
