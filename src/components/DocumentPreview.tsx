import React from 'react';
import {
  calculateDocumentTotals,
  formatMoney,
  STATUS_DISPLAY,
  type BrandingSettings,
  type CompanyProfile,
  type DiscountType,
  type DocType,
  type DocumentStatus,
  type EditableLineItem,
} from '../types/billing';
import { CompanyMark } from './CompanyMark';

interface DocumentPreviewProps {
  company: CompanyProfile;
  brandingOverride?: BrandingSettings;
  logoOverride?: string;
  logoPresetOverride?: CompanyProfile['logoPreset'];
  docType: DocType;
  docNumber: string;
  status: DocumentStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  clientTaxId: string;
  items: EditableLineItem[];
  taxRate: number;
  discountType: DiscountType;
  discountValue: number;
  notes: string;
  terms: string;
  compactScale?: boolean;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(15, 23, 42, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  company,
  brandingOverride,
  logoOverride,
  logoPresetOverride,
  docType,
  docNumber,
  status,
  issueDate,
  dueDate,
  currency,
  clientName,
  clientEmail,
  clientPhone,
  clientAddress,
  clientTaxId,
  items,
  taxRate,
  discountType,
  discountValue,
  notes,
  terms,
  compactScale = false,
}) => {
  const b = brandingOverride ?? company.branding;
  const logoUrl = logoOverride !== undefined ? logoOverride : company.logoDataUrl;
  const logoPreset = logoPresetOverride ?? company.logoPreset;
  const totals = calculateDocumentTotals(items, taxRate, discountType, discountValue);

  const fontClass =
    b.fontStyle === 'serif'
      ? 'font-doc-serif'
      : b.fontStyle === 'mono'
        ? 'font-doc-mono'
        : 'font-doc-sans';

  const padClass =
    b.templateLayout === 'compact'
      ? 'p-6 sm:p-8'
      : b.templateLayout === 'modern'
        ? 'p-7 sm:p-10'
        : 'p-8 sm:p-12';

  const outerBorderStyle =
    b.surfaceStyle === 'bordered'
      ? { borderColor: hexToRgba(b.primaryColor, 0.25), borderWidth: '1.5px' }
      : {};

  const tintedHeaderBg =
    b.surfaceStyle === 'tinted' ? hexToRgba(b.primaryColor, 0.045) : 'transparent';

  const statusMeta = STATUS_DISPLAY[status];
  const docLabel = docType === 'invoice' ? 'INVOICE' : 'QUOTATION';
  const dueLabel = docType === 'invoice' ? 'Due Date' : 'Valid Until';

  const companyAddressParts = [
    company.addressLine1,
    company.addressLine2,
    [company.city, company.state, company.postalCode].filter(Boolean).join(', '),
    company.country,
  ].filter(Boolean);

  return (
    <div
      className={`bg-white border border-slate-200 rounded-xl overflow-hidden text-slate-900 ${fontClass} ${
        compactScale ? 'text-[12px]' : 'text-[13px]'
      }`}
      style={outerBorderStyle}
    >
      {/* Top accent bar for modern layout */}
      {b.templateLayout === 'modern' && (
        <div
          className="h-2 w-full"
          style={{
            background: `linear-gradient(90deg, ${b.primaryColor} 0%, ${b.accentColor} 100%)`,
          }}
        />
      )}

      {/* Header Band */}
      <div
        className={`${padClass} pb-6 border-b border-slate-200/80`}
        style={{ backgroundColor: tintedHeaderBg }}
      >
        {b.headerAlignment === 'centered' ? (
          <div className="flex flex-col items-center text-center">
            {b.showLogo && (
              <div className="mb-3">
                <CompanyMark
                  name={company.name}
                  logoDataUrl={logoUrl}
                  logoPreset={logoPreset}
                  primaryColor={b.primaryColor}
                  accentColor={b.accentColor}
                  size="lg"
                />
              </div>
            )}
            <h2
              className="text-xl font-bold tracking-tight"
              style={{ color: b.primaryColor }}
            >
              {company.name}
            </h2>
            {company.tagline && (
              <p className="mt-0.5 text-xs text-slate-500">{company.tagline}</p>
            )}
            <div className="mt-2 text-xs text-slate-600 space-y-0.5">
              {companyAddressParts.length > 0 && <p>{companyAddressParts.join(' · ')}</p>}
              <p>
                {[company.email, company.phone, company.website].filter(Boolean).join(' · ')}
              </p>
              {b.showTaxId && company.taxId && (
                <p className="font-mono text-[11px] text-slate-500">Tax ID: {company.taxId}</p>
              )}
            </div>
            <div className="mt-6 pt-5 border-t border-slate-200/80 w-full flex flex-wrap items-center justify-between gap-4 text-left">
              <div>
                <p
                  className="text-xs font-semibold tracking-widest"
                  style={{ color: b.accentColor }}
                >
                  {docLabel}
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {docNumber}
                </p>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="text-slate-500 block">Issued</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {issueDate}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">{dueLabel}</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {dueDate}
                  </span>
                </div>
                {b.showWatermarkStatus && (
                  <div>
                    <span className="text-slate-500 block">Status</span>
                    <span className={`font-semibold ${statusMeta.textClass}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : b.headerAlignment === 'left' ? (
          <div className="space-y-6">
            <div className="flex items-start gap-4">
              {b.showLogo && (
                <CompanyMark
                  name={company.name}
                  logoDataUrl={logoUrl}
                  logoPreset={logoPreset}
                  primaryColor={b.primaryColor}
                  accentColor={b.accentColor}
                  size="lg"
                />
              )}
              <div>
                <h2
                  className="text-xl font-bold tracking-tight"
                  style={{ color: b.primaryColor }}
                >
                  {company.name}
                </h2>
                {company.tagline && (
                  <p className="text-xs text-slate-500 mt-0.5">{company.tagline}</p>
                )}
                <div className="mt-2 text-xs text-slate-600 space-y-0.5">
                  {companyAddressParts.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  <p>{[company.email, company.phone, company.website].filter(Boolean).join(' · ')}</p>
                  {b.showTaxId && company.taxId && (
                    <p className="font-mono text-[11px] text-slate-500">Tax ID: {company.taxId}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-4 pt-4 border-t border-slate-200/80">
              <div>
                <p
                  className="text-xs font-semibold tracking-widest"
                  style={{ color: b.accentColor }}
                >
                  {docLabel}
                </p>
                <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {docNumber}
                </p>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="text-slate-500 block">Issued</span>
                  <span className="font-mono font-medium tabular-nums">{issueDate}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">{dueLabel}</span>
                  <span className="font-mono font-medium tabular-nums">{dueDate}</span>
                </div>
                {b.showWatermarkStatus && (
                  <div>
                    <span className="text-slate-500 block">Status</span>
                    <span className={`font-semibold ${statusMeta.textClass}`}>
                      {statusMeta.label}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Split Header (Default) */
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="flex items-start gap-4">
              {b.showLogo && (
                <CompanyMark
                  name={company.name}
                  logoDataUrl={logoUrl}
                  logoPreset={logoPreset}
                  primaryColor={b.primaryColor}
                  accentColor={b.accentColor}
                  size="lg"
                />
              )}
              <div>
                <h2
                  className="text-xl font-bold tracking-tight"
                  style={{ color: b.primaryColor }}
                >
                  {company.name}
                </h2>
                {company.tagline && (
                  <p className="text-xs text-slate-500 mt-0.5">{company.tagline}</p>
                )}
                <div className="mt-2 text-xs text-slate-600 space-y-0.5 leading-relaxed">
                  {companyAddressParts.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  {(company.email || company.phone) && (
                    <p>{[company.email, company.phone].filter(Boolean).join(' · ')}</p>
                  )}
                  {company.website && <p>{company.website}</p>}
                  {b.showTaxId && company.taxId && (
                    <p className="font-mono text-[11px] text-slate-500">Tax ID: {company.taxId}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <p
                className="text-xs font-semibold tracking-widest"
                style={{ color: b.accentColor }}
              >
                {docLabel}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {docNumber}
              </p>
              <div className="mt-3 space-y-1 text-xs">
                <p className="text-slate-600">
                  <span className="text-slate-400 mr-2">Issued</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {issueDate}
                  </span>
                </p>
                <p className="text-slate-600">
                  <span className="text-slate-400 mr-2">{dueLabel}</span>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {dueDate}
                  </span>
                </p>
                {b.showWatermarkStatus && (
                  <p className="pt-1">
                    <span className="text-slate-400 mr-2">Status</span>
                    <span className={`font-semibold ${statusMeta.textClass}`}>
                      {statusMeta.label}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Body */}
      <div className={`${padClass} pt-6 space-y-8`}>
        {/* Bill To / Prepared For */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-slate-400">
              {docType === 'invoice' ? 'BILL TO' : 'PREPARED FOR'}
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900">
              {clientName || 'Select or enter client'}
            </p>
            <div className="mt-1 text-xs text-slate-600 space-y-0.5 leading-relaxed whitespace-pre-line">
              {clientAddress && <p>{clientAddress}</p>}
              {(clientEmail || clientPhone) && (
                <p>{[clientEmail, clientPhone].filter(Boolean).join(' · ')}</p>
              )}
              {clientTaxId && (
                <p className="font-mono text-[11px] text-slate-500">Tax ID: {clientTaxId}</p>
              )}
            </div>
          </div>
          <div className="sm:text-right flex flex-col sm:items-end justify-end">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400">
              {docType === 'invoice' ? 'AMOUNT DUE' : 'QUOTED TOTAL'}
            </p>
            <p
              className="mt-1 font-mono text-2xl font-bold tabular-nums"
              style={{ color: b.primaryColor }}
            >
              {formatMoney(totals.total, currency)}
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr
                className="border-b text-[11px] font-semibold text-slate-500"
                style={{
                  borderColor: hexToRgba(b.primaryColor, 0.25),
                  backgroundColor:
                    b.surfaceStyle === 'tinted' ? hexToRgba(b.primaryColor, 0.03) : 'transparent',
                }}
              >
                <th className="py-2.5 pr-4 text-left font-semibold">Description</th>
                <th className="py-2.5 px-3 text-right font-semibold w-20">Qty</th>
                <th className="py-2.5 px-3 text-right font-semibold w-28">Unit Price</th>
                <th className="py-2.5 pl-3 text-right font-semibold w-28">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                    No line items added yet.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
                  return (
                    <tr key={item.id || idx} className="align-top">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-900">
                          {item.description || 'Untitled line item'}
                        </p>
                        {item.details && (
                          <p className="mt-0.5 text-xs text-slate-500 whitespace-pre-line leading-relaxed">
                            {item.details}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {formatMoney(item.unitPrice, currency)}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatMoney(lineTotal, currency)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Totals Summary */}
        <div className="flex justify-end">
          <div
            className={`w-full sm:w-72 rounded-lg p-4 space-y-2 text-xs ${
              b.surfaceStyle === 'bordered' ? 'border border-slate-200' : ''
            }`}
            style={{
              backgroundColor:
                b.surfaceStyle === 'tinted' ? hexToRgba(b.primaryColor, 0.04) : '#F8FAFC',
            }}
          >
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatMoney(totals.subtotal, currency)}
              </span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex items-center justify-between text-slate-600">
                <span>
                  Discount
                  {discountType === 'percent' ? ` (${discountValue}%)` : ''}
                </span>
                <span className="font-mono tabular-nums text-emerald-700">
                  -{formatMoney(totals.discountAmount, currency)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-slate-600">
              <span>Tax ({taxRate}%)</span>
              <span className="font-mono tabular-nums">
                {formatMoney(totals.taxAmount, currency)}
              </span>
            </div>
            <div
              className="pt-2.5 mt-2 border-t flex items-center justify-between text-sm font-bold"
              style={{
                borderColor: hexToRgba(b.primaryColor, 0.2),
                color: b.primaryColor,
              }}
            >
              <span>Total</span>
              <span className="font-mono tabular-nums">{formatMoney(totals.total, currency)}</span>
            </div>
          </div>
        </div>

        {/* Notes, Payment Terms & Bank Details */}
        {(notes || terms || (b.showBankDetails && company.bankDetails)) && (
          <div className="pt-6 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-600">
            <div className="space-y-4">
              {notes && (
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400">NOTES</p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">{notes}</p>
                </div>
              )}
              {terms && (
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400">
                    PAYMENT TERMS
                  </p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">{terms}</p>
                </div>
              )}
            </div>

            {b.showBankDetails && company.bankDetails && (
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-slate-400">
                  PAYMENT &amp; BANK DETAILS
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-700 whitespace-pre-line leading-relaxed">
                  {company.bankDetails}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Footer Note */}
        {company.footerNote && (
          <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-500">
            {company.footerNote}
          </div>
        )}
      </div>
    </div>
  );
};
