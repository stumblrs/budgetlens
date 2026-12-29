/**
 * Centralized BudgetLens PDF Design System.
 *
 * Every PDF generated anywhere in BudgetLens inherits its page geometry,
 * typography, color palette, brand header, KPI cards, table styling,
 * provenance box, and running header/footer chrome from this module.
 *
 * Update tokens here once to restyle every exported PDF globally.
 */

export type RgbColor = readonly [number, number, number];

export type PdfAccentPreset = 'emerald' | 'amber' | 'slate';

export interface PdfAccentTokens {
  primary: RgbColor;
  eyebrowText: RgbColor;
  softBg: RgbColor;
  softBorder: RgbColor;
  softHeading: RgbColor;
  softText: RgbColor;
}

export const PDF_ACCENTS: Record<PdfAccentPreset, PdfAccentTokens> = {
  emerald: {
    primary: [5, 150, 105],       // #059669
    eyebrowText: [110, 231, 183], // #6ee7b7
    softBg: [236, 253, 245],      // #ecfdf5
    softBorder: [167, 243, 208],  // #a7f3d0
    softHeading: [4, 120, 87],    // #047857
    softText: [6, 95, 70],        // #065f46
  },
  amber: {
    primary: [180, 83, 9],        // #b45309
    eyebrowText: [253, 230, 138], // #fde68a
    softBg: [255, 251, 235],      // #fffbeb
    softBorder: [252, 211, 77],   // #fcd34d
    softHeading: [146, 64, 14],   // #92400e
    softText: [120, 53, 15],      // #78350f
  },
  slate: {
    primary: [51, 65, 85],        // #334155
    eyebrowText: [203, 213, 225], // #cbd5e1
    softBg: [248, 250, 252],      // #f8fafc
    softBorder: [203, 213, 225],  // #cbd5e1
    softHeading: [15, 23, 42],    // #0f172a
    softText: [51, 65, 85],       // #334155
  },
};

export const PDF_THEME = {
  brand: {
    name: 'BUDGETLENS',
    fullName: 'BudgetLens Civic Fiscal Observatory',
    defaultEyebrow: 'BUDGETLENS CIVIC FISCAL OBSERVATORY | VERIFIED SCHEDULE DOSSIER',
    provenanceHeading: 'SOURCE PROVENANCE & CITATION RECORD',
  },
  page: {
    format: 'a4' as const,
    unit: 'pt' as const,
    margin: 36,
    continuationTopMargin: 52, // Reserves space for running header on pages 2+
    bottomSafeMargin: 48,
    footerLineOffset: 30,
    footerTextOffset: 18,
    tableBottomMargin: 44,
    radius: 4,
  },
  colors: {
    obsidian: [9, 16, 23] as RgbColor,        // #091017 Hero header background
    headerSub: [203, 213, 225] as RgbColor,   // #cbd5e1 Hero subtitle text
    white: [255, 255, 255] as RgbColor,
    inkPrimary: [15, 23, 42] as RgbColor,     // #0f172a Headings & table header
    inkBody: [30, 41, 59] as RgbColor,        // #1e293b Body & table cells
    inkSecondary: [51, 65, 85] as RgbColor,   // #334155 Metadata & bullets
    inkMuted: [82, 96, 117] as RgbColor,      // #526075 KPI labels
    inkCaption: [100, 116, 139] as RgbColor,  // #64748b Footers & captions
    surfaceLight: [248, 250, 252] as RgbColor,// #f8fafc Meta strip & alt rows
    surfaceWarm: [245, 244, 240] as RgbColor, // #f5f4f0 KPI cards
    border: [203, 213, 225] as RgbColor,      // #cbd5e1 Card borders
    borderSubtle: [226, 232, 240] as RgbColor,// #e2e8f0 Gridlines & dividers
    badgeBg: [30, 41, 59] as RgbColor,        // #1e293b Header brand badge
  },
  fonts: {
    family: 'helvetica' as const,
    eyebrow: 7.5,
    title: 14.5,
    subtitle: 9,
    meta: 8,
    kpiLabel: 7,
    kpiValue: 11,
    kpiSubtext: 7,
    narrative: 9,
    sectionHeading: 10.5,
    body: 8.5,
    caption: 8,
    table: 7.8,
    provenanceHeading: 7.8,
    provenanceBody: 7.5,
    runningHeader: 7.2,
    footer: 7.5,
  },
  defaultAccent: 'emerald' as PdfAccentPreset,
} as const;

export interface PdfLayoutContext {
  doc: any;
  pageWidth: number;
  pageHeight: number;
  margin: number;
  contentWidth: number;
  accent: PdfAccentTokens;
  timestamp: string;
  sanitize: (input: string | number | null | undefined) => string;
}

export function resolvePdfAccent(preset?: PdfAccentPreset): PdfAccentTokens {
  return PDF_ACCENTS[preset || PDF_THEME.defaultAccent] || PDF_ACCENTS.emerald;
}

export function ensurePdfSpace(
  ctx: PdfLayoutContext,
  neededPt: number,
  currentY: number
): number {
  if (currentY + neededPt <= ctx.pageHeight - PDF_THEME.page.bottomSafeMargin) {
    return currentY;
  }
  ctx.doc.addPage();
  return PDF_THEME.page.continuationTopMargin;
}

/** Branded Obsidian hero banner with unified accent bar and BudgetLens pill badge. */
export function drawPdfDocumentHeader(
  ctx: PdfLayoutContext,
  opts: { eyebrow?: string; title: string; subtitle?: string }
): number {
  const { doc, margin, contentWidth, accent, sanitize } = ctx;
  const { colors, fonts, brand } = PDF_THEME;

  const eyebrowText = sanitize(opts.eyebrow || brand.defaultEyebrow);
  const titleText = sanitize(opts.title);
  const subtitleText = opts.subtitle ? sanitize(opts.subtitle) : '';

  const badgeW = 74;
  const textMaxW = contentWidth - 24 - badgeW - 10;

  doc.setFont(fonts.family, 'bold');
  doc.setFontSize(fonts.title + 0.5);
  const titleLines: string[] = doc.splitTextToSize(titleText, textMaxW);

  doc.setFont(fonts.family, 'normal');
  doc.setFontSize(fonts.subtitle + 0.5);
  const subtitleLines: string[] = subtitleText
    ? doc.splitTextToSize(subtitleText, contentWidth - 24)
    : [];

  const headerHeight =
    26 +
    titleLines.length * 18 +
    (subtitleLines.length ? subtitleLines.length * 12 + 4 : 0) +
    16;

  // Background + top accent bar
  doc.setFillColor(...colors.obsidian);
  doc.rect(margin, margin, contentWidth, headerHeight, 'F');
  doc.setFillColor(...accent.primary);
  doc.rect(margin, margin, contentWidth, 4, 'F');

  // Unified BudgetLens wordmark pill (top-right inside banner)
  const badgeX = margin + contentWidth - badgeW - 12;
  const badgeY = margin + 12;
  doc.setFillColor(...colors.badgeBg);
  doc.setDrawColor(...accent.primary);
  doc.setLineWidth(0.75);
  doc.roundedRect(badgeX, badgeY, badgeW, 15, 3, 3, 'FD');
  doc.setFont(fonts.family, 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...accent.eyebrowText);
  doc.text(brand.name, badgeX + badgeW / 2, badgeY + 10, { align: 'center' });

  // Eyebrow
  doc.setFont(fonts.family, 'bold');
  doc.setFontSize(fonts.eyebrow);
  doc.setTextColor(...accent.eyebrowText);
  doc.text(eyebrowText, margin + 12, margin + 17);

  // Title
  doc.setFontSize(fonts.title);
  doc.setTextColor(...colors.white);
  let cursorY = margin + 34;
  doc.text(titleLines, margin + 12, cursorY);
  cursorY += titleLines.length * 17;

  // Subtitle
  if (subtitleLines.length > 0) {
    doc.setFont(fonts.family, 'normal');
    doc.setFontSize(fonts.subtitle);
    doc.setTextColor(...colors.headerSub);
    doc.text(subtitleLines, margin + 12, cursorY + 2);
  }

  return margin + headerHeight + 12;
}

/** Compact metadata strip directly beneath the hero banner. */
export function drawPdfMetadataStrip(
  ctx: PdfLayoutContext,
  metadata: Array<{ label: string; value: string }>,
  yStart: number
): number {
  const { doc, margin, contentWidth, sanitize } = ctx;
  const { colors, fonts, page } = PDF_THEME;
  if (!metadata.length) return yStart;

  const metaString = sanitize(
    metadata.map((m) => `${m.label}: ${m.value}`).join('   |   ')
  );
  doc.setFont(fonts.family, 'normal');
  doc.setFontSize(fonts.meta);
  const metaLines: string[] = doc.splitTextToSize(metaString, contentWidth - 16);
  const boxH = Math.max(22, metaLines.length * 11 + 10);
  const y = ensurePdfSpace(ctx, boxH + 8, yStart);

  doc.setFillColor(...colors.surfaceLight);
  doc.setDrawColor(...colors.border);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, contentWidth, boxH, page.radius, page.radius, 'FD');
  doc.setTextColor(...colors.inkSecondary);
  doc.text(metaLines, margin + 8, y + 14);
  return y + boxH + 12;
}

/** Unified KPI summary card grid (up to 4 cards per row). */
export function drawPdfKpiGrid(
  ctx: PdfLayoutContext,
  kpis: Array<{ label: string; value: string; subtext?: string }>,
  yStart: number
): number {
  const { doc, margin, contentWidth, accent, sanitize } = ctx;
  const { colors, fonts, page } = PDF_THEME;
  if (!kpis.length) return yStart;

  let y = yStart;
  const cols = Math.min(4, Math.max(1, kpis.length));
  const gap = 8;
  const cardW = (contentWidth - gap * (cols - 1)) / cols;
  const cardH = 50;

  for (let i = 0; i < kpis.length; i += cols) {
    y = ensurePdfSpace(ctx, cardH + 10, y);
    const chunk = kpis.slice(i, i + cols);
    chunk.forEach((kpi, idx) => {
      const x = margin + idx * (cardW + gap);
      doc.setFillColor(...colors.surfaceWarm);
      doc.setDrawColor(...colors.border);
      doc.setLineWidth(0.5);
      doc.roundedRect(x, y, cardW, cardH, page.radius, page.radius, 'FD');

      // Subtle top accent line inside each KPI card
      doc.setFillColor(...accent.primary);
      doc.rect(x + 1, y, cardW - 2, 2.2, 'F');

      doc.setFont(fonts.family, 'bold');
      doc.setFontSize(fonts.kpiLabel);
      doc.setTextColor(...colors.inkMuted);
      const lbl = doc.splitTextToSize(sanitize(kpi.label).toUpperCase(), cardW - 12)[0] || '';
      doc.text(lbl, x + 7, y + 14);

      doc.setFont(fonts.family, 'bold');
      doc.setFontSize(fonts.kpiValue);
      doc.setTextColor(...colors.inkPrimary);
      const val = doc.splitTextToSize(sanitize(kpi.value), cardW - 12)[0] || '';
      doc.text(val, x + 7, y + 30);

      if (kpi.subtext) {
        doc.setFont(fonts.family, 'normal');
        doc.setFontSize(fonts.kpiSubtext);
        doc.setTextColor(...colors.inkCaption);
        const sub = doc.splitTextToSize(sanitize(kpi.subtext), cardW - 12)[0] || '';
        doc.text(sub, x + 7, y + 42);
      }
    });
    y += cardH + 10;
  }

  return y + 2;
}

/** Accent-bordered narrative summary block. */
export function drawPdfNarrativeBox(
  ctx: PdfLayoutContext,
  narrative: string,
  yStart: number
): number {
  const { doc, margin, contentWidth, accent, sanitize } = ctx;
  const { colors, fonts } = PDF_THEME;
  if (!narrative.trim()) return yStart;

  doc.setFont(fonts.family, 'normal');
  doc.setFontSize(fonts.narrative);
  const narLines: string[] = doc.splitTextToSize(sanitize(narrative), contentWidth - 16);
  const boxH = narLines.length * 12 + 14;
  const y = ensurePdfSpace(ctx, boxH + 8, yStart);

  doc.setFillColor(...colors.surfaceLight);
  doc.setDrawColor(...colors.borderSubtle);
  doc.setLineWidth(0.5);
  doc.rect(margin, y, contentWidth, boxH, 'FD');
  doc.setFillColor(...accent.primary);
  doc.rect(margin, y, 3, boxH, 'F');
  doc.setTextColor(...colors.inkBody);
  doc.text(narLines, margin + 10, y + 14);
  return y + boxH + 12;
}

/** Unified section heading with small leading accent bar. */
export function drawPdfSectionHeading(
  ctx: PdfLayoutContext,
  heading: string,
  yStart: number,
  gapAfter = 12
): number {
  const { doc, margin, accent, sanitize } = ctx;
  const { colors, fonts } = PDF_THEME;

  const y = ensurePdfSpace(ctx, 38, yStart);
  doc.setFillColor(...accent.primary);
  doc.rect(margin, y - 8, 3, 10, 'F');
  doc.setFont(fonts.family, 'bold');
  doc.setFontSize(fonts.sectionHeading);
  doc.setTextColor(...colors.inkPrimary);
  doc.text(sanitize(heading), margin + 7, y);
  return y + gapAfter;
}

/** Unified bullet block. */
export function drawPdfBulletBlock(
  ctx: PdfLayoutContext,
  block: { heading: string; items: string[] },
  yStart: number
): number {
  const { doc, margin, contentWidth, sanitize } = ctx;
  const { colors, fonts } = PDF_THEME;
  if (!block.items.length) return yStart;

  let y = drawPdfSectionHeading(ctx, block.heading, yStart, 14);
  doc.setFont(fonts.family, 'normal');
  doc.setFontSize(fonts.body);
  doc.setTextColor(...colors.inkSecondary);
  for (const item of block.items) {
    const itemLines: string[] = doc.splitTextToSize(`- ${sanitize(item)}`, contentWidth - 10);
    y = ensurePdfSpace(ctx, itemLines.length * 11 + 4, y);
    doc.text(itemLines, margin + 6, y);
    y += itemLines.length * 11 + 3;
  }
  return y + 8;
}

/** Unified jspdf-autotable style object inherited by all tables. */
export function getPdfAutoTableTheme(
  accent: PdfAccentTokens,
  rightAlignColumns: number[] = []
) {
  const { colors, fonts, page } = PDF_THEME;
  const columnStyles: Record<number, { halign?: 'right' | 'left' }> = {};
  for (const idx of rightAlignColumns) {
    columnStyles[idx] = { halign: 'right' };
  }
  return {
    margin: {
      top: page.continuationTopMargin,
      left: page.margin,
      right: page.margin,
      bottom: page.tableBottomMargin,
    },
    theme: 'grid' as const,
    showHead: 'everyPage' as const,
    styles: {
      font: fonts.family,
      fontSize: fonts.table,
      cellPadding: 4.5,
      textColor: [...colors.inkBody],
      lineColor: [...colors.borderSubtle],
      lineWidth: 0.5,
      overflow: 'linebreak' as const,
    },
    headStyles: {
      fillColor: [...colors.inkPrimary],
      textColor: [...colors.white],
      fontStyle: 'bold' as const,
      fontSize: fonts.table,
      lineColor: [...accent.primary],
    },
    alternateRowStyles: {
      fillColor: [...colors.surfaceLight],
    },
    columnStyles,
  };
}

/** Unified provenance & citation footer box. */
export function drawPdfProvenanceBox(
  ctx: PdfLayoutContext,
  lines: string[],
  yStart: number
): number {
  const { doc, margin, contentWidth, accent, sanitize } = ctx;
  const { fonts, page, brand } = PDF_THEME;
  if (!lines.length) return yStart;

  doc.setFont(fonts.family, 'normal');
  doc.setFontSize(fonts.provenanceBody + 0.1);
  const wrapped = doc.splitTextToSize(sanitize(lines.join('\n')), contentWidth - 16);
  const pHeight = wrapped.length * 10 + 20;
  const y = ensurePdfSpace(ctx, pHeight + 8, yStart);

  doc.setFillColor(...accent.softBg);
  doc.setDrawColor(...accent.softBorder);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y, contentWidth, pHeight, page.radius, page.radius, 'FD');

  doc.setFont(fonts.family, 'bold');
  doc.setFontSize(fonts.provenanceHeading);
  doc.setTextColor(...accent.softHeading);
  doc.text(brand.provenanceHeading, margin + 8, y + 12);

  doc.setFont(fonts.family, 'normal');
  doc.setFontSize(fonts.provenanceBody);
  doc.setTextColor(...accent.softText);
  doc.text(wrapped, margin + 8, y + 23);

  return y + pHeight + 8;
}

/**
 * Stamps unified running chrome onto every page:
 * - Pages 2+: subtle running header with short document title + BUDGETLENS mark
 * - All pages: thin divider + observatory citation + "Page X of Y"
 */
export function drawPdfRunningChrome(
  ctx: PdfLayoutContext,
  docTitle: string
): void {
  const { doc, pageWidth, pageHeight, margin, accent, timestamp, sanitize } = ctx;
  const { colors, fonts, page, brand } = PDF_THEME;

  const shortTitleRaw = sanitize(docTitle);
  const shortTitle =
    shortTitleRaw.length > 84 ? `${shortTitleRaw.slice(0, 81)}...` : shortTitleRaw;

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);

    // Running header on continuation pages (page 2+)
    if (p > 1) {
      doc.setFillColor(...accent.primary);
      doc.rect(margin, 18, 12, 2.2, 'F');
      doc.setFont(fonts.family, 'bold');
      doc.setFontSize(fonts.runningHeader);
      doc.setTextColor(...colors.inkPrimary);
      doc.text(brand.name, margin + 16, 21);

      doc.setFont(fonts.family, 'normal');
      doc.setTextColor(...colors.inkCaption);
      doc.text(shortTitle, pageWidth - margin, 21, { align: 'right' });

      doc.setDrawColor(...colors.borderSubtle);
      doc.setLineWidth(0.5);
      doc.line(margin, 28, pageWidth - margin, 28);
    }

    // Running footer on every page
    doc.setDrawColor(...colors.borderSubtle);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - page.footerLineOffset, pageWidth - margin, pageHeight - page.footerLineOffset);

    doc.setFont(fonts.family, 'normal');
    doc.setFontSize(fonts.footer);
    doc.setTextColor(...colors.inkCaption);
    doc.text(
      sanitize(`${brand.fullName} | Generated ${timestamp}`),
      margin,
      pageHeight - page.footerTextOffset
    );
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - page.footerTextOffset, {
      align: 'right',
    });
  }
}
