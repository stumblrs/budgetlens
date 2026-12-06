import { Hono } from 'hono';
import {
  CACHE_PUBLIC_SHORT,
  WorkerEnv,
  clampInt,
  loadAppDataset,
  sanitizeFtsQuery,
} from '../lib/d1Helpers';

export const extractiveAndIntegrityRouter = new Hono<{ Bindings: WorkerEnv }>();

export const ICPC_LEGAL_NOTICE =
  'Public ongoing court docket published by the Independent Corrupt Practices and Other Related Offences Commission (ICPC). All defendants are presumed innocent unless convicted by a court of competent jurisdiction.';

extractiveAndIntegrityRouter.get('/neiti/summary', async (c) => {
  const dbApp = c.env?.DB_APP;
  if (!dbApp) {
    return c.json({ ok: false, available: false, error: 'DB_APP binding unavailable' }, 503);
  }
  const summary = await loadAppDataset<Record<string, unknown>>(dbApp, 'neiti_extractive_summary');
  if (!summary) {
    return c.json({ ok: false, available: false, error: 'neiti_extractive_summary not seeded' }, 404);
  }
  c.header('Cache-Control', CACHE_PUBLIC_SHORT);
  return c.json({ ok: true, available: true, ...summary });
});

extractiveAndIntegrityRouter.get('/neiti/liabilities', async (c) => {
  const db = c.env?.DB_LEDGERS;
  if (!db) {
    return c.json({ ok: false, available: false, error: 'DB_LEDGERS binding unavailable' }, 503);
  }
  const agency = (c.req.query('agency') || '').trim().toUpperCase();
  const currency = (c.req.query('currency') || '').trim().toUpperCase();
  const q = (c.req.query('q') || '').trim().toLowerCase();
  const nnpcOnly = ['1', 'true', 'yes'].includes((c.req.query('nnpc_only') || '').toLowerCase());
  const includeNnpcSubsets = ['1', 'true', 'yes'].includes((c.req.query('include_nnpc_subsets') || '').toLowerCase());
  const limit = clampInt(c.req.query('limit'), 50, 1, 100);
  const offset = clampInt(c.req.query('offset'), 0, 0, 50000);

  const clauses: string[] = [
    "UPPER(TRIM(company_name)) NOT IN ('SUB TOTAL', 'SUB-TOTAL', 'SUBTOTAL', 'TOTAL', 'GRAND TOTAL')",
  ];
  const params: unknown[] = [];
  if (agency === 'FIRS' || agency === 'NUPRC') {
    clauses.push('agency = ?');
    params.push(agency);
  }
  if (nnpcOnly) {
    clauses.push('is_nnpc = 1');
  } else if (!includeNnpcSubsets) {
    // Exclude duplicate NNPC-only sheet views that mirror the primary FIRS/NUPRC operator rows
    clauses.push('is_nnpc = 0');
  }
  if (currency === 'USD' || currency === 'NGN') {
    clauses.push('currency = ?');
    params.push(currency);
  }
  if (q) {
    clauses.push('(LOWER(company_name) LIKE ? OR LOWER(tin) LIKE ? OR LOWER(sheet_category) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  try {
    const orderBySql =
      currency === 'USD' || currency === 'NGN'
        ? 'ORDER BY total_amount DESC'
        : "ORDER BY CASE WHEN currency = 'USD' THEN total_amount * 1500 ELSE total_amount END DESC";
    const [rowsRes, countRow] = await Promise.all([
      db
        .prepare(
          `SELECT id, agency, sheet_category, is_nnpc, audit_year, as_at_date, company_name,
                  tin, business_arrangement, currency, ppt_amount, cit_amount, tet_amount,
                  vat_amount, wht_amount, total_amount, remark, source_filename
           FROM neiti_liabilities ${whereSql}
           ${orderBySql} LIMIT ? OFFSET ?`
        )
        .bind(...params, limit, offset)
        .all<Record<string, unknown>>(),
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM neiti_liabilities ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>(),
    ]);
    c.header('Cache-Control', CACHE_PUBLIC_SHORT);
    return c.json({
      ok: true,
      available: true,
      totalMatches: Number(countRow?.cnt ?? 0),
      limit,
      offset,
      items: (rowsRes.results || []).map((r) => ({
        id: r.id,
        agency: r.agency,
        sheetCategory: r.sheet_category,
        isNnpcEntity: Boolean(r.is_nnpc),
        auditYear: Number(r.audit_year || 2023),
        asAtDate: r.as_at_date,
        companyName: r.company_name,
        tin: r.tin || '',
        businessArrangement: r.business_arrangement || '',
        currency: r.currency,
        pptAmount: Number(r.ppt_amount || 0),
        citAmount: Number(r.cit_amount || 0),
        tetAmount: Number(r.tet_amount || 0),
        vatAmount: Number(r.vat_amount || 0),
        whtAmount: Number(r.wht_amount || 0),
        totalAmount: Number(r.total_amount || 0),
        remark: r.remark || '',
      })),
    });
  } catch {
    return c.json({ ok: true, available: false, totalMatches: 0, limit, offset, items: [] });
  }
});

extractiveAndIntegrityRouter.get('/neiti/ritc-roads', async (c) => {
  const db = c.env?.DB_LEDGERS;
  if (!db) {
    return c.json({ ok: false, available: false, error: 'DB_LEDGERS binding unavailable' }, 503);
  }
  const q = (c.req.query('q') || '').trim().toLowerCase();
  const dualOnly = ['1', 'true', 'yes'].includes((c.req.query('dual_funded_only') || '').toLowerCase());
  const limit = clampInt(c.req.query('limit'), 50, 1, 100);
  const offset = clampInt(c.req.query('offset'), 0, 0, 10000);

  const clauses: string[] = [];
  const params: unknown[] = [];
  if (dualOnly) {
    clauses.push('matched_budget_count > 0');
  }
  if (q) {
    clauses.push('(LOWER(vendor_name) LIKE ? OR LOWER(road_description) LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  try {
    const [rowsRes, countRow] = await Promise.all([
      db
        .prepare(
          `SELECT id, sn, vendor_name, tranche, payment_date, road_description, fi_number,
                  currency, amount_local, fx_rate, amount_usd, matched_budget_count,
                  matched_budget_json, matched_contract_count, matched_contract_json
           FROM neiti_ritc_payments ${whereSql}
           ORDER BY amount_local DESC LIMIT ? OFFSET ?`
        )
        .bind(...params, limit, offset)
        .all<Record<string, unknown>>(),
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM neiti_ritc_payments ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>(),
    ]);
    c.header('Cache-Control', CACHE_PUBLIC_SHORT);
    return c.json({
      ok: true,
      available: true,
      totalMatches: Number(countRow?.cnt ?? 0),
      limit,
      offset,
      items: (rowsRes.results || []).map((r) => ({
        id: r.id,
        sn: Number(r.sn || 0),
        vendorName: r.vendor_name,
        tranche: r.tranche || '',
        paymentDate: r.payment_date || '',
        roadDescription: r.road_description,
        fiNumber: r.fi_number || '',
        currency: r.currency || 'NGN',
        amountLocal: Number(r.amount_local || 0),
        fxRate: Number(r.fx_rate || 0),
        amountUsd: Number(r.amount_usd || 0),
        matchedBudgetCount: Number(r.matched_budget_count || 0),
        matchedBudgetItems: JSON.parse(String(r.matched_budget_json || '[]')),
        matchedContractCount: Number(r.matched_contract_count || 0),
        matchedContracts: JSON.parse(String(r.matched_contract_json || '[]')),
      })),
    });
  } catch {
    return c.json({ ok: true, available: false, totalMatches: 0, limit, offset, items: [] });
  }
});

extractiveAndIntegrityRouter.get('/neiti/fasd', async (c) => {
  const dbApp = c.env?.DB_APP;
  if (!dbApp) {
    return c.json({ ok: false, available: false, error: 'DB_APP binding unavailable' }, 503);
  }
  const summary = await loadAppDataset<Record<string, unknown>>(dbApp, 'neiti_fasd_summary');
  if (!summary) {
    return c.json({ ok: false, available: false, error: 'neiti_fasd_summary not seeded' }, 404);
  }
  const q = (c.req.query('q') || '').trim();
  const fts = sanitizeFtsQuery(q);
  let searchHits: Array<Record<string, unknown>> = [];
  if (fts && c.env?.DB_LEDGERS) {
    try {
      const res = await c.env.DB_LEDGERS.prepare(
        `SELECT a.doc_id, a.doc_title, a.doc_family, a.audit_years, a.primary_year, a.page_number,
                SUBSTR(a.chunk_text, 1, 320) AS excerpt
         FROM neiti_audit_fts f JOIN neiti_audit_chunks a ON a.id = f.rowid
         WHERE neiti_audit_fts MATCH ? AND a.doc_family = 'NEITI_FASD'
         LIMIT 25`
      )
        .bind(fts)
        .all<Record<string, unknown>>();
      searchHits = res.results || [];
    } catch {
      searchHits = [];
    }
  }
  c.header('Cache-Control', CACHE_PUBLIC_SHORT);
  return c.json({ ok: true, available: true, ...summary, searchHits });
});

extractiveAndIntegrityRouter.get('/neiti/search', async (c) => {
  const db = c.env?.DB_LEDGERS;
  if (!db) {
    return c.json({ ok: false, available: false, error: 'DB_LEDGERS binding unavailable' }, 503);
  }
  const q = (c.req.query('q') || '').trim();
  const family = (c.req.query('family') || 'ALL').trim().toUpperCase();
  const limit = clampInt(c.req.query('limit'), 25, 1, 100);
  const offset = clampInt(c.req.query('offset'), 0, 0, 5000);
  const fts = sanitizeFtsQuery(q);
  if (!fts) {
    return c.json({ ok: true, available: true, query: q, totalMatches: 0, items: [] });
  }
  const clauses = ['neiti_audit_fts MATCH ?'];
  const params: unknown[] = [fts];
  if (family === 'NEITI_OGA' || family === 'NEITI_FASD' || family === 'ICPC_CEPTI') {
    clauses.push('a.doc_family = ?');
    params.push(family);
  }
  const whereSql = `WHERE ${clauses.join(' AND ')}`;
  try {
    const [res, cnt] = await Promise.all([
      db
        .prepare(
          `SELECT a.doc_id, a.doc_title, a.doc_family, a.audit_years, a.primary_year, a.page_number,
                  a.ocr_used, SUBSTR(a.chunk_text, 1, 360) AS excerpt
           FROM neiti_audit_fts f JOIN neiti_audit_chunks a ON a.id = f.rowid
           ${whereSql} LIMIT ? OFFSET ?`
        )
        .bind(...params, limit, offset)
        .all<Record<string, unknown>>(),
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM neiti_audit_fts f JOIN neiti_audit_chunks a ON a.id = f.rowid ${whereSql}`
        )
        .bind(...params)
        .first<{ cnt: number }>(),
    ]);
    c.header('Cache-Control', CACHE_PUBLIC_SHORT);
    return c.json({
      ok: true,
      available: true,
      query: q,
      totalMatches: Number(cnt?.cnt ?? 0),
      limit,
      offset,
      items: res.results || [],
    });
  } catch {
    return c.json({ ok: true, available: false, query: q, totalMatches: 0, items: [] });
  }
});

extractiveAndIntegrityRouter.get('/icpc/cepti', async (c) => {
  const dbApp = c.env?.DB_APP;
  if (!dbApp) {
    return c.json({ ok: false, available: false, error: 'DB_APP binding unavailable' }, 503);
  }
  const [cepti, zipIndex] = await Promise.all([
    loadAppDataset<Record<string, unknown>>(dbApp, 'icpc_cepti_summary'),
    loadAppDataset<Record<string, unknown>>(dbApp, 'zip_constituency_index_2022_2023'),
  ]);
  if (!cepti) {
    return c.json({ ok: false, available: false, error: 'icpc_cepti_summary not seeded' }, 404);
  }
  c.header('Cache-Control', CACHE_PUBLIC_SHORT);
  return c.json({ ok: true, available: true, cepti, zipConstituency: zipIndex || null });
});

extractiveAndIntegrityRouter.get('/icpc/cases', async (c) => {
  const db = c.env?.DB_LEDGERS;
  if (!db) {
    return c.json({ ok: false, available: false, error: 'DB_LEDGERS binding unavailable' }, 503);
  }
  const q = (c.req.query('q') || '').trim();
  const mda = (c.req.query('mda') || '').trim().toLowerCase();
  const limit = clampInt(c.req.query('limit'), 40, 1, 100);
  const offset = clampInt(c.req.query('offset'), 0, 0, 50000);
  const fts = sanitizeFtsQuery(q);

  const clauses: string[] = [];
  const params: unknown[] = [];
  if (fts) {
    clauses.push('icpc_cases_fts MATCH ?');
    params.push(fts);
  }
  if (mda) {
    clauses.push('(LOWER(c.mda_name) LIKE ? OR LOWER(c.case_title) LIKE ?)');
    params.push(`%${mda}%`, `%${mda}%`);
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const joinSql = fts
    ? 'FROM icpc_cases_fts f JOIN icpc_cases c ON c.rowid = f.rowid'
    : 'FROM icpc_cases c';

  try {
    const [rowsRes, countRow] = await Promise.all([
      db
        .prepare(
          `SELECT c.case_id, c.case_number, c.case_title, c.mda_name, c.charge_no,
                  c.court_and_judge, c.offence_statute, c.status_label, c.pdf_page
           ${joinSql} ${whereSql}
           ORDER BY c.case_number ASC LIMIT ? OFFSET ?`
        )
        .bind(...params, limit, offset)
        .all<Record<string, unknown>>(),
      db
        .prepare(`SELECT COUNT(*) AS cnt ${joinSql} ${whereSql}`)
        .bind(...params)
        .first<{ cnt: number }>(),
    ]);
    c.header('Cache-Control', CACHE_PUBLIC_SHORT);
    return c.json({
      ok: true,
      available: true,
      legalNotice: ICPC_LEGAL_NOTICE,
      totalMatches: Number(countRow?.cnt ?? 0),
      limit,
      offset,
      cases: (rowsRes.results || []).map((r) => ({
        caseId: r.case_id,
        caseNumber: Number(r.case_number || 0),
        caseTitle: r.case_title,
        mdaName: r.mda_name || '',
        chargeNo: r.charge_no || '',
        courtAndJudge: r.court_and_judge || '',
        offenceStatute: r.offence_statute || '',
        statusLabel: r.status_label || 'ONGOING_UNADJUDICATED',
        pdfPage: Number(r.pdf_page || 1),
      })),
    });
  } catch {
    return c.json({
      ok: true,
      available: false,
      legalNotice: ICPC_LEGAL_NOTICE,
      totalMatches: 0,
      limit,
      offset,
      cases: [],
    });
  }
});
