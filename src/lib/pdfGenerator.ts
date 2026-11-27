import { jsPDF } from 'jspdf';
import {
  calculateDocumentTotals,
  formatMoney,
  STATUS_DISPLAY,
  type CompanyProfile,
  type DiscountType,
  type DocType,
  type DocumentStatus,
  type EditableLineItem,
} from '../types/billing';

export interface PdfGenerationInput {
  company: CompanyProfile;
  docType: DocType;
  docNumber: string;
  status: DocumentStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  clientName: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  clientTaxId?: string;
  items: EditableLineItem[];
  taxRate: number;
  discountType: DiscountType;
  discountValue: number;
  notes?: string;
  terms?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#0F172A').replace('#', '');
  if (clean.length !== 6) return [15, 23, 42];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return [15, 23, 42];
  return [r, g, b];
}

function blendWithWhite([r, g, b]: [number, number, number], ratio: number): [number, number, number] {
  return [
    Math.round(255 - (255 - r) * ratio),
    Math.round(255 - (255 - g) * ratio),
    Math.round(255 - (255 - b) * ratio),
  ];
}

async function resolveRasterLogoDataUrl(
  logoDataUrl: string
): Promise<{ dataUrl: string; format: 'PNG' | 'JPEG'; aspect: number } | null> {
  if (!logoDataUrl) return null;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load logo image for PDF'));
      el.src = logoDataUrl;
    });

    const aspect = img.width > 0 && img.height > 0 ? img.width / img.height : 1;

    if (logoDataUrl.startsWith('data:image/jpeg') || logoDataUrl.startsWith('data:image/jpg')) {
      return { dataUrl: logoDataUrl, format: 'JPEG', aspect };
    }
    if (logoDataUrl.startsWith('data:image/png')) {
      return { dataUrl: logoDataUrl, format: 'PNG', aspect };
    }

    // Rasterize SVG or WebP cleanly onto a PNG canvas for jsPDF
    const canvas = document.createElement('canvas');
    const targetW = Math.max(120, Math.min(400, img.width || 240));
    const targetH = Math.max(40, Math.round(targetW / aspect));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return { dataUrl: canvas.toDataURL('image/png'), format: 'PNG', aspect };
  } catch {
    return null;
  }
}

/**
 * Generates and downloads a branded PDF invoice or quotation using jsPDF.
 * Dynamically pulls company logo, address, tax ID, bank details, and brand colors
 * from the stored CompanyProfile state, with itemized billing and totals.
 */
export async function generateDocumentPdf(input: PdfGenerationInput): Promise<jsPDF> {
  const {
    company,
    docType,
    docNumber,
    status,
    issueDate,
    dueDate,
    currency,
    clientName,
    clientEmail = '',
    clientPhone = '',
    clientAddress = '',
    clientTaxId = '',
    items,
    taxRate,
    discountType,
    discountValue,
    notes = '',
    terms = '',
  } = input;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;

  const branding = company.branding;
  const primaryRgb = hexToRgb(branding.primaryColor);
  const accentRgb = hexToRgb(branding.accentColor);
  const tintRgb = blendWithWhite(primaryRgb, 0.06);
  const pdfFont =
    branding.fontStyle === 'serif'
      ? 'times'
      : branding.fontStyle === 'mono'
        ? 'courier'
        : 'helvetica';

  const totals = calculateDocumentTotals(items, taxRate, discountType, discountValue);

  // Optional top accent bar for modern layout
  let cursorY = margin;
  if (branding.templateLayout === 'modern') {
    pdf.setFillColor(...primaryRgb);
    pdf.rect(0, 0, pageWidth * 0.65, 3.2, 'F');
    pdf.setFillColor(...accentRgb);
    pdf.rect(pageWidth * 0.65, 0, pageWidth * 0.35, 3.2, 'F');
    cursorY = margin + 2;
  }

  // Optional tinted header surface
  const headerTopY = cursorY - 4;
  if (branding.surfaceStyle === 'tinted') {
    pdf.setFillColor(...tintRgb);
    pdf.rect(margin - 2, headerTopY, contentWidth + 4, 46, 'F');
  }

  // Logo + Company Details (Left)
  let logoOffsetX = margin;
  if (branding.showLogo) {
    const raster =
      company.logoPreset === 'custom' && company.logoDataUrl
        ? await resolveRasterLogoDataUrl(company.logoDataUrl)
        : null;

    if (raster) {
      const boxH = 14;
      const boxW = Math.min(34, Math.max(12, boxH * raster.aspect));
      pdf.addImage(raster.dataUrl, raster.format, margin, cursorY, boxW, boxH);
      logoOffsetX = margin + boxW + 5;
    } else {
      // Draw crisp monogram emblem in primary brand color
      pdf.setFillColor(...primaryRgb);
      pdf.roundedRect(margin, cursorY, 13, 13, 2, 2, 'F');
      const initials =
        (company.name || 'CO')
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() || '')
          .join('') || 'CO';
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(11);
      pdf.setTextColor(255, 255, 255);
      pdf.text(initials, margin + 6.5, cursorY + 8.3, { align: 'center' });
      logoOffsetX = margin + 17;
    }
  }

  // Company Identity Text
  pdf.setFont(pdfFont, 'bold');
  pdf.setFontSize(15);
  pdf.setTextColor(...primaryRgb);
  pdf.text(company.name || 'Company Name', logoOffsetX, cursorY + 4.5);

  let leftY = cursorY + 9;
  pdf.setFont(pdfFont, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(100, 116, 139);

  if (company.tagline) {
    pdf.text(company.tagline, logoOffsetX, leftY);
    leftY += 4.2;
  }

  const addressLines = [
    company.addressLine1,
    company.addressLine2,
    [company.city, company.state, company.postalCode].filter(Boolean).join(', '),
    company.country,
  ].filter(Boolean);

  pdf.setTextColor(71, 85, 105);
  for (const line of addressLines) {
    pdf.text(line, logoOffsetX, leftY);
    leftY += 4;
  }

  const contactLine = [company.email, company.phone, company.website].filter(Boolean).join('  ·  ');
  if (contactLine) {
    const wrappedContact = pdf.splitTextToSize(contactLine, 92) as string[];
    pdf.text(wrappedContact, logoOffsetX, leftY);
    leftY += wrappedContact.length * 4;
  }

  if (branding.showTaxId && company.taxId) {
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Tax ID: ${company.taxId}`, logoOffsetX, leftY);
    leftY += 4;
  }

  // Document Title & Metadata (Right)
  const rightX = pageWidth - margin;
  pdf.setFont(pdfFont, 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(...accentRgb);
  pdf.text(docType === 'invoice' ? 'INVOICE' : 'QUOTATION', rightX, cursorY + 3.5, {
    align: 'right',
  });

  pdf.setFontSize(18);
  pdf.setTextColor(15, 23, 42);
  pdf.text(docNumber, rightX, cursorY + 11, { align: 'right' });

  pdf.setFont(pdfFont, 'normal');
  pdf.setFontSize(8.5);
  let rightY = cursorY + 17.5;
  const dueLabel = docType === 'invoice' ? 'Due Date' : 'Valid Until';
  pdf.setTextColor(100, 116, 139);
  pdf.text(`Issued: `, rightX - 24, rightY, { align: 'right' });
  pdf.setTextColor(15, 23, 42);
  pdf.text(issueDate, rightX, rightY, { align: 'right' });

  rightY += 4.5;
  pdf.setTextColor(100, 116, 139);
  pdf.text(`${dueLabel}: `, rightX - 24, rightY, { align: 'right' });
  pdf.setTextColor(15, 23, 42);
  pdf.text(dueDate, rightX, rightY, { align: 'right' });

  if (branding.showWatermarkStatus) {
    rightY += 4.5;
    pdf.setTextColor(100, 116, 139);
    pdf.text('Status: ', rightX - 24, rightY, { align: 'right' });
    pdf.setFont(pdfFont, 'bold');
    pdf.setTextColor(...primaryRgb);
    pdf.text(STATUS_DISPLAY[status].label, rightX, rightY, { align: 'right' });
    pdf.setFont(pdfFont, 'normal');
  }

  cursorY = Math.max(leftY, rightY) + 6;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.3);
  pdf.line(margin, cursorY, pageWidth - margin, cursorY);
  cursorY += 8;

  // Bill To & Total Highlight
  pdf.setFont(pdfFont, 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(docType === 'invoice' ? 'BILL TO' : 'PREPARED FOR', margin, cursorY);
  pdf.text(docType === 'invoice' ? 'AMOUNT DUE' : 'QUOTED TOTAL', rightX, cursorY, {
    align: 'right',
  });

  cursorY += 5;
  pdf.setFont(pdfFont, 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text(clientName || 'Client', margin, cursorY);

  pdf.setFontSize(16);
  pdf.setTextColor(...primaryRgb);
  pdf.text(formatMoney(totals.total, currency), rightX, cursorY + 1, { align: 'right' });

  let clientY = cursorY + 5;
  pdf.setFont(pdfFont, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);

  if (clientAddress) {
    const addrLines = pdf.splitTextToSize(clientAddress, 95) as string[];
    pdf.text(addrLines, margin, clientY);
    clientY += addrLines.length * 4;
  }
  const clientContact = [clientEmail, clientPhone].filter(Boolean).join('  ·  ');
  if (clientContact) {
    pdf.text(clientContact, margin, clientY);
    clientY += 4;
  }
  if (clientTaxId) {
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`Tax ID: ${clientTaxId}`, margin, clientY);
    clientY += 4;
  }

  cursorY = Math.max(clientY, cursorY + 10) + 7;

  // Line Items Table Header
  const colDescX = margin + 2;
  const colQtyX = margin + contentWidth - 62;
  const colPriceX = margin + contentWidth - 32;
  const colAmountX = pageWidth - margin - 2;

  const drawTableHeader = (y: number) => {
    pdf.setFillColor(...(branding.surfaceStyle === 'tinted' ? tintRgb : ([248, 250, 252] as [number, number, number])));
    pdf.rect(margin, y, contentWidth, 8, 'F');
    pdf.setDrawColor(...primaryRgb);
    pdf.setLineWidth(0.35);
    pdf.line(margin, y + 8, pageWidth - margin, y + 8);

    pdf.setFont(pdfFont, 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(71, 85, 105);
    pdf.text('DESCRIPTION', colDescX, y + 5.3);
    pdf.text('QTY', colQtyX, y + 5.3, { align: 'right' });
    pdf.text('UNIT PRICE', colPriceX, y + 5.3, { align: 'right' });
    pdf.text('AMOUNT', colAmountX, y + 5.3, { align: 'right' });
    return y + 12;
  };

  cursorY = drawTableHeader(cursorY);

  // Render Line Items with Page Break Protection
  for (const item of items) {
    const descLines = pdf.splitTextToSize(item.description || 'Item', contentWidth - 78) as string[];
    const detailLines = item.details
      ? (pdf.splitTextToSize(item.details, contentWidth - 78) as string[])
      : [];
    const rowHeight = descLines.length * 4.4 + detailLines.length * 3.8 + 5;

    if (cursorY + rowHeight > pageHeight - 55) {
      pdf.addPage();
      cursorY = drawTableHeader(margin);
    }

    pdf.setFont(pdfFont, 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(descLines, colDescX, cursorY);

    const qty = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    const lineAmount = qty * unitPrice;

    pdf.setFont(pdfFont, 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(51, 65, 85);
    pdf.text(String(qty), colQtyX, cursorY, { align: 'right' });
    pdf.text(formatMoney(unitPrice, currency), colPriceX, cursorY, { align: 'right' });

    pdf.setFont(pdfFont, 'bold');
    pdf.setTextColor(15, 23, 42);
    pdf.text(formatMoney(lineAmount, currency), colAmountX, cursorY, { align: 'right' });

    let rowBottomY = cursorY + descLines.length * 4.4;
    if (detailLines.length > 0) {
      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(detailLines, colDescX, rowBottomY);
      rowBottomY += detailLines.length * 3.8;
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.2);
    pdf.line(margin, rowBottomY + 2, pageWidth - margin, rowBottomY + 2);
    cursorY = rowBottomY + 6;
  }

  // Totals Summary Box
  if (cursorY + 42 > pageHeight - 30) {
    pdf.addPage();
    cursorY = margin;
  }

  cursorY += 3;
  const summaryWidth = 74;
  const summaryX = pageWidth - margin - summaryWidth;
  const summaryBoxHeight = totals.discountAmount > 0 ? 33 : 27;

  pdf.setFillColor(...(branding.surfaceStyle === 'tinted' ? tintRgb : ([248, 250, 252] as [number, number, number])));
  pdf.roundedRect(summaryX, cursorY, summaryWidth, summaryBoxHeight, 2, 2, 'F');
  if (branding.surfaceStyle === 'bordered') {
    pdf.setDrawColor(203, 213, 225);
    pdf.roundedRect(summaryX, cursorY, summaryWidth, summaryBoxHeight, 2, 2, 'S');
  }

  let sumY = cursorY + 6.5;
  pdf.setFont(pdfFont, 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Subtotal', summaryX + 4, sumY);
  pdf.text(formatMoney(totals.subtotal, currency), pageWidth - margin - 4, sumY, {
    align: 'right',
  });

  if (totals.discountAmount > 0) {
    sumY += 5.5;
    const discountLabel =
      discountType === 'percent' ? `Discount (${discountValue}%)` : 'Discount';
    pdf.text(discountLabel, summaryX + 4, sumY);
    pdf.setTextColor(4, 120, 87);
    pdf.text(`-${formatMoney(totals.discountAmount, currency)}`, pageWidth - margin - 4, sumY, {
      align: 'right',
    });
    pdf.setTextColor(71, 85, 105);
  }

  sumY += 5.5;
  pdf.text(`Tax (${taxRate}%)`, summaryX + 4, sumY);
  pdf.text(formatMoney(totals.taxAmount, currency), pageWidth - margin - 4, sumY, {
    align: 'right',
  });

  sumY += 3.5;
  pdf.setDrawColor(...primaryRgb);
  pdf.setLineWidth(0.35);
  pdf.line(summaryX + 4, sumY, pageWidth - margin - 4, sumY);

  sumY += 6;
  pdf.setFont(pdfFont, 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...primaryRgb);
  pdf.text('Total', summaryX + 4, sumY);
  pdf.text(formatMoney(totals.total, currency), pageWidth - margin - 4, sumY, {
    align: 'right',
  });

  cursorY += summaryBoxHeight + 10;

  // Notes, Terms & Bank Details
  const hasBank = branding.showBankDetails && Boolean(company.bankDetails);
  if (notes || terms || hasBank) {
    if (cursorY + 35 > pageHeight - 20) {
      pdf.addPage();
      cursorY = margin;
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.line(margin, cursorY, pageWidth - margin, cursorY);
    cursorY += 7;

    let leftFooterY = cursorY;
    let rightFooterY = cursorY;
    const colW = contentWidth / 2 - 4;

    if (notes) {
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text('NOTES', margin, leftFooterY);
      leftFooterY += 4.2;
      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(8.2);
      pdf.setTextColor(71, 85, 105);
      const noteLines = pdf.splitTextToSize(notes, colW) as string[];
      pdf.text(noteLines, margin, leftFooterY);
      leftFooterY += noteLines.length * 4 + 4;
    }

    if (terms) {
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text('PAYMENT TERMS', margin, leftFooterY);
      leftFooterY += 4.2;
      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(8.2);
      pdf.setTextColor(71, 85, 105);
      const termLines = pdf.splitTextToSize(terms, colW) as string[];
      pdf.text(termLines, margin, leftFooterY);
      leftFooterY += termLines.length * 4;
    }

    if (hasBank) {
      const bankX = margin + contentWidth / 2 + 4;
      pdf.setFont(pdfFont, 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text('PAYMENT & BANK DETAILS', bankX, rightFooterY);
      rightFooterY += 4.2;
      pdf.setFont(pdfFont, 'normal');
      pdf.setFontSize(8.2);
      pdf.setTextColor(51, 65, 85);
      const bankLines = pdf.splitTextToSize(company.bankDetails, colW) as string[];
      pdf.text(bankLines, bankX, rightFooterY);
    }
  }

  // Footer Note at bottom of page
  if (company.footerNote) {
    pdf.setFont(pdfFont, 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(148, 163, 184);
    pdf.text(company.footerNote, pageWidth / 2, pageHeight - 10, { align: 'center' });
  }

  const cleanFilename = `${docNumber || docType}.pdf`.replace(/[^a-zA-Z0-9._-]+/g, '_');
  pdf.save(cleanFilename);
  return pdf;
}

/**
 * Convenience alias for generating an invoice PDF specifically.
 */
export async function generateInvoicePdf(input: Omit<PdfGenerationInput, 'docType'>): Promise<jsPDF> {
  return generateDocumentPdf({ ...input, docType: 'invoice' });
}
