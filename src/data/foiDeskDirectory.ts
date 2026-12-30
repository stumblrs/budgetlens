export interface FoiDeskEntry {
  mdaKeywords: string[];
  ministryTitle: string;
  foiOfficerRole: string;
  addressLines: string[];
  oversightCommittees: string[];
}

export const FOI_ACT_2011_CLAUSES = [
  {
    section: 'Section 1(1)–(3)',
    title: 'Unconditional Right of Access (No Specific Interest Required)',
    summary:
      'Establishes the enforceable right of any person to access or request information in the custody or possession of any public official, agency, or institution. Under Section 1(2), an applicant need NOT demonstrate any specific interest in the information applied for.',
  },
  {
    section: 'Section 2(3)(d)(v)',
    title: 'Proactive Disclosure of Contracts & Public Funds',
    summary:
      'Obligates every public institution to maintain and proactively publish contracts, details of contractors, financial transactions, and revenue/expenditure records involving public funds.',
  },
  {
    section: 'Section 4(a)–(b)',
    title: '7-Working-Day Mandatory Response Window',
    summary:
      'Mandates the public institution to furnish the requested records or issue a written notice of denial (specifying the exact statutory exemption) within 7 days of receipt. Only one extension of up to 7 additional days is permitted under Section 6 for exceptionally voluminous records.',
  },
  {
    section: 'Section 5(1)–(2)',
    title: '3-Working-Day Transfer Duty',
    summary:
      'If another public institution holds or has a greater interest in the record, the receiving institution must formally transfer the application within 3 days and notify the applicant in writing.',
  },
  {
    section: 'Section 7(1)–(5)',
    title: 'Deemed Denial & ₦500,000 Criminal Penalty',
    summary:
      'Failure to respond within the statutory period constitutes a deemed refusal. Under Section 7(5), wrongful denial of access is a criminal offence liable on conviction to a fine of ₦500,000.',
  },
  {
    section: 'Section 8',
    title: 'Limitation of Fees & Public-Interest Electronic Copies',
    summary:
      'Fees are strictly limited to standard duplication and transcription costs; electronic delivery (PDF/spreadsheet) incurs negligible cost and may be waived in the public interest.',
  },
  {
    section: 'Section 9 & Section 10',
    title: 'Record-Keeping Duty & Destruction Offence (Min. 1-Year Imprisonment)',
    summary:
      'Requires accurate, properly organized public records. Under Section 10, willful destruction, alteration, or falsification of any requested record is a criminal offence punishable by a minimum of 1 year imprisonment.',
  },
  {
    section: 'Sections 20, 21 & 25',
    title: '30-Day Judicial Review & Summary Court Compulsion',
    summary:
      'Authorizes application to the Federal High Court or State High Court within 30 days of denial or deemed refusal for summary hearing (Section 21) and a mandatory order compelling disclosure where the public interest outweighs any claimed exemption (Section 25).',
  },
] as const;

export const COMPLEMENTARY_NIGERIAN_LAWS = [
  {
    statute: 'Constitution of the Federal Republic of Nigeria 1999 (as altered)',
    sections: 'Sections 15(5), 80, 81 & 85',
    summary:
      'Mandates the State to abolish all corrupt practices and abuse of power (s.15(5)), anchors federal appropriations to the Consolidated Revenue Fund (ss.80–81), and vests constitutional audit authority in the Auditor-General for the Federation (s.85).',
  },
  {
    statute: 'Public Procurement Act, 2007 (PPA 2007)',
    sections: 'Sections 16, 19, 24, 25, 32 & 38',
    summary:
      'Requires open competitive bidding, public advertisement of contract awards, Bureau of Public Procurement (BPP) Certificate of "No Objection", and mandatory preservation of complete procurement records for at least ten (10) years.',
  },
  {
    statute: 'Fiscal Responsibility Act, 2007 (FRA 2007)',
    sections: 'Sections 25–30, 48–50 & 51',
    summary:
      'Mandates transparent, value-for-money execution and quarterly budget implementation reporting. Crucially, Section 51 confers legal standing on any citizen to enforce compliance with the Act by prerogative orders in court.',
  },
  {
    statute: 'FOI Act 2011 (AGF Oversight)',
    sections: 'Section 29(1)–(8)',
    summary:
      'Compels every public institution to submit an annual FOI compliance report to the Attorney-General of the Federation on or before February 1 of each year, including the number of requests received, granted, denied, and pending.',
  },
] as const;

export const FEDERAL_MDA_FOI_DIRECTORY: FoiDeskEntry[] = [
  {
    mdaKeywords: ['works', 'highway', 'ferma', 'housing', 'urban'],
    ministryTitle: 'Federal Ministry of Works & Housing',
    foiOfficerRole: 'The Permanent Secretary / Head of FOI Desk Unit',
    addressLines: ['Federal Ministry of Works Headquarters', 'Mabushi, Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Works', 'House Committee on Works', 'Public Accounts Committee (PAC)'],
  },
  {
    mdaKeywords: ['health', 'hospital', 'medical', 'nhis', 'nphcda', 'nafdac'],
    ministryTitle: 'Federal Ministry of Health & Social Welfare',
    foiOfficerRole: 'The Permanent Secretary / FOI Desk Officer',
    addressLines: ['New Federal Secretariat Complex, Phase III', 'Central Business District, Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Health (Secondary & Tertiary)', 'House Committee on Healthcare Services'],
  },
  {
    mdaKeywords: ['education', 'university', 'polytechnic', 'college', 'ubec', 'tetfund'],
    ministryTitle: 'Federal Ministry of Education',
    foiOfficerRole: 'The Permanent Secretary / FOI Compliance Desk',
    addressLines: ['Federal Secretariat Complex, Phase III', 'Shehu Shagari Way, Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Tertiary Institutions & TETFUND', 'House Committee on Basic Education & Services'],
  },
  {
    mdaKeywords: ['water', 'borehole', 'river basin', 'dam', 'irrigation'],
    ministryTitle: 'Federal Ministry of Water Resources & Sanitation',
    foiOfficerRole: 'The Permanent Secretary / FOI Desk Officer',
    addressLines: ['Area 1, Garki', 'Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Water Resources', 'House Committee on Water Resources'],
  },
  {
    mdaKeywords: ['power', 'transmission', 'rural electrification', 'energy', 'solar'],
    ministryTitle: 'Federal Ministry of Power',
    foiOfficerRole: 'The Permanent Secretary / FOI Desk Officer',
    addressLines: ['Power House, Plot 14 Zambezi Crescent', 'Maitama, Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Power', 'House Committee on Power'],
  },
  {
    mdaKeywords: ['agric', 'food', 'rural development', 'fisheries', 'livestock'],
    ministryTitle: 'Federal Ministry of Agriculture & Food Security',
    foiOfficerRole: 'The Permanent Secretary / FOI Desk Officer',
    addressLines: ['FCDA Secretariat, Area 11, Garki', 'Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Agriculture Production Services', 'House Committee on Agricultural Colleges & Institutions'],
  },
  {
    mdaKeywords: ['interior', 'police', 'defence', 'defense', 'security', 'correctional', 'immigration'],
    ministryTitle: 'Federal Ministry of Interior / Defence Oversight Desk',
    foiOfficerRole: 'The Permanent Secretary / FOI Desk Officer',
    addressLines: ['Block F, Old Federal Secretariat, Area 1, Garki', 'Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Interior', 'House Committee on National Security & Intelligence', 'Public Accounts Committee (PAC)'],
  },
  {
    mdaKeywords: ['finance', 'budget', 'economic planning', 'customs', 'firs', 'service wide'],
    ministryTitle: 'Federal Ministry of Finance, Budget & Economic Planning',
    foiOfficerRole: 'The Permanent Secretary / FOI Desk Officer',
    addressLines: ['Ahmadu Bello Way, Central Business District', 'Abuja, FCT'],
    oversightCommittees: ['Senate Committee on Appropriations', 'House Committee on Appropriations', 'Public Accounts Committee (PAC)'],
  },
];

export const DEFAULT_NASS_OVERSIGHT_COMMITTEES = [
  'Chairman, Senate Committee on Appropriations',
  'Chairman, House of Representatives Committee on Appropriations',
  'Chairman, Senate & House Public Accounts Committees (PAC)',
];

export function resolveFoiDeskForMda(mdaName: string): FoiDeskEntry {
  const lower = (mdaName || '').toLowerCase();
  const matched = FEDERAL_MDA_FOI_DIRECTORY.find((entry) =>
    entry.mdaKeywords.some((kw) => lower.includes(kw))
  );
  if (matched) return matched;
  return {
    mdaKeywords: [],
    ministryTitle: mdaName || 'Federal Ministry / Executing MDA',
    foiOfficerRole: 'The Permanent Secretary / Freedom of Information (FOI) Desk Officer',
    addressLines: ['Federal Secretariat Complex', 'Central Business District, Abuja, FCT'],
    oversightCommittees: DEFAULT_NASS_OVERSIGHT_COMMITTEES,
  };
}

/**
 * Calculates the 7-working-day statutory deadline under FOI Act 2011 §4(a),
 * skipping Saturdays and Sundays cleanly.
 */
export function calculateFoiStatutoryDeadline(
  submittedDate: Date = new Date(),
  workingDays = 7
): { submittedIso: string; deadlineIso: string; deadlineFormatted: string } {
  const start = new Date(Date.UTC(submittedDate.getUTCFullYear(), submittedDate.getUTCMonth(), submittedDate.getUTCDate()));
  const cursor = new Date(start.getTime());
  let remaining = Math.max(1, workingDays);
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  const submittedIso = start.toISOString().slice(0, 10);
  const deadlineIso = cursor.toISOString().slice(0, 10);
  const deadlineFormatted = cursor.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return { submittedIso, deadlineIso, deadlineFormatted };
}
