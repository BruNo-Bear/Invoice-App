import React, { useEffect, useState } from 'react';
import { Check, Download, RotateCcw, Upload } from 'lucide-react';
import { processLogoUpload } from '../lib/logoUtils';
import { generateDocumentPdf } from '../lib/pdfGenerator';
import { updateCompanyBranding } from '../services/firestoreService';
import {
  BRAND_PALETTE_PRESETS,
  DEFAULT_BRANDING,
  formatDocNumber,
  todayIsoDate,
  type BrandingSettings,
  type CompanyProfile,
  type DocType,
  type EditableLineItem,
  type LogoPreset,
} from '../types/billing';
import { CompanyMark } from './CompanyMark';
import { DocumentPreview } from './DocumentPreview';

interface BrandingStudioProps {
  uid: string;
  company: CompanyProfile;
}

const SAMPLE_ITEMS: EditableLineItem[] = [
  {
    id: 'sample-1',
    description: 'Brand Architecture & Design System',
    details: 'Typography specification, colour tokens, and executive guidelines',
    quantity: 1,
    unitPrice: 18500,
    taxable: true,
  },
  {
    id: 'sample-2',
    description: 'Custom Client Portal Implementation',
    details: 'Responsive dashboard and automated EFT billing workflows',
    quantity: 24,
    unitPrice: 1250,
    taxable: true,
  },
  {
    id: 'sample-3',
    description: 'Production Deployment & QA Audit',
    details: 'Cross-browser verification and launch support',
    quantity: 1,
    unitPrice: 4500,
    taxable: false,
  },
];

export const BrandingStudio: React.FC<BrandingStudioProps> = ({ uid, company }) => {
  const isOwner = company.ownerId === uid;
  const [branding, setBranding] = useState<BrandingSettings>(company.branding);
  const [logoDataUrl, setLogoDataUrl] = useState<string>(company.logoDataUrl);
  const [logoPreset, setLogoPreset] = useState<LogoPreset>(company.logoPreset);
  const [previewDocType, setPreviewDocType] = useState<DocType>('invoice');
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBranding(company.branding);
    setLogoDataUrl(company.logoDataUrl);
    setLogoPreset(company.logoPreset);
    setError(null);
  }, [company]);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const processed = await processLogoUpload(file);
      setLogoDataUrl(processed);
      setLogoPreset('custom');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload logo.');
    }
  };

  const handleSave = async () => {
    if (!isOwner) return;
    setSaving(true);
    setError(null);
    try {
      await updateCompanyBranding(company.id, branding, logoDataUrl, logoPreset);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportSamplePdf = async () => {
    setExporting(true);
    try {
      const previewCompany: CompanyProfile = {
        ...company,
        branding,
        logoDataUrl,
        logoPreset,
      };
      await generateDocumentPdf({
        company: previewCompany,
        docType: previewDocType,
        docNumber:
          previewDocType === 'invoice'
            ? formatDocNumber(company.invoicePrefix, company.nextInvoiceNumber)
            : formatDocNumber(company.quotePrefix, company.nextQuoteNumber),
        status: previewDocType === 'invoice' ? 'sent' : 'draft',
        issueDate: todayIsoDate(),
        dueDate: todayIsoDate(30),
        currency: company.currency,
        clientName: 'Table Mountain Logistics (Pty) Ltd',
        clientEmail: 'accounts@tmlogistics.co.za',
        clientPhone: '+27 21 555 0192',
        clientAddress: '14 Bree Street, Foreshore\nCape Town, 8001, South Africa',
        clientTaxId: 'VAT 4850192834',
        items: SAMPLE_ITEMS,
        taxRate: company.defaultTaxRate,
        discountType: 'none',
        discountValue: 0,
        notes: 'Thank you for partnering with us on this engagement.',
        terms: company.paymentTerms,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
      {/* Left Controls Pane */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {/* Logo & Emblem */}
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Logo &amp; Brand Mark</h2>
            <button
              type="button"
              onClick={() => {
                setBranding(DEFAULT_BRANDING);
                setError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Style
            </button>
          </div>

          <div className="flex items-center gap-4">
            <CompanyMark
              name={company.name}
              logoDataUrl={logoDataUrl}
              logoPreset={logoPreset}
              primaryColor={branding.primaryColor}
              accentColor={branding.accentColor}
              size="lg"
            />
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Custom
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFile}
                  className="hidden"
                />
              </label>
              {(['monogram', 'geometric', 'arch', 'ledger'] as LogoPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setLogoPreset(preset);
                    setLogoDataUrl('');
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border capitalize cursor-pointer transition-colors ${
                    logoPreset === preset
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Palette & Custom Hex Colors */}
        <div className="p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Color System</h3>
          <div className="grid grid-cols-3 gap-2">
            {BRAND_PALETTE_PRESETS.map((preset) => {
              const active =
                branding.primaryColor.toUpperCase() === preset.primaryColor.toUpperCase() &&
                branding.accentColor.toUpperCase() === preset.accentColor.toUpperCase();
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setBranding((prev) => ({
                      ...prev,
                      primaryColor: preset.primaryColor,
                      accentColor: preset.accentColor,
                    }))
                  }
                  className={`p-2 text-left rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-4 h-4 rounded-sm shrink-0"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span
                      className="w-4 h-4 rounded-sm shrink-0"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                  </div>
                  <span className="mt-1.5 block text-[11px] font-medium text-slate-700 truncate">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Primary Brand Color
              </label>
              <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <input
                  type="color"
                  value={branding.primaryColor}
                  onChange={(e) =>
                    setBranding((prev) => ({
                      ...prev,
                      primaryColor: e.target.value.toUpperCase(),
                    }))
                  }
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={branding.primaryColor}
                  onChange={(e) =>
                    setBranding((prev) => ({ ...prev, primaryColor: e.target.value }))
                  }
                  className="w-full text-xs font-mono uppercase focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Accent Color
              </label>
              <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5">
                <input
                  type="color"
                  value={branding.accentColor}
                  onChange={(e) =>
                    setBranding((prev) => ({
                      ...prev,
                      accentColor: e.target.value.toUpperCase(),
                    }))
                  }
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={branding.accentColor}
                  onChange={(e) =>
                    setBranding((prev) => ({ ...prev, accentColor: e.target.value }))
                  }
                  className="w-full text-xs font-mono uppercase focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Layout, Surface & Typography */}
        <div className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Template Layout
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['editorial', 'modern', 'compact'] as const).map((layout) => (
                <button
                  key={layout}
                  type="button"
                  onClick={() => setBranding((prev) => ({ ...prev, templateLayout: layout }))}
                  className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                    branding.templateLayout === layout
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {layout}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">Surface Style</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['clean', 'tinted', 'bordered'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setBranding((prev) => ({ ...prev, surfaceStyle: style }))}
                  className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                    branding.surfaceStyle === style
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">Typography</label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['sans', 'serif', 'mono'] as const).map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => setBranding((prev) => ({ ...prev, fontStyle: font }))}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                      branding.fontStyle === font
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Header Alignment
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['split', 'left', 'centered'] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => setBranding((prev) => ({ ...prev, headerAlignment: align }))}
                    className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                      branding.headerAlignment === align
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Visibility Toggles */}
        <div className="p-6 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Document Elements</h3>
          {[
            { key: 'showLogo' as const, label: 'Display company logo in document header' },
            { key: 'showTaxId' as const, label: 'Show Tax / VAT / EIN registration ID' },
            { key: 'showBankDetails' as const, label: 'Include bank & wire instructions' },
            { key: 'showWatermarkStatus' as const, label: 'Show status label on document' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 py-1 cursor-pointer"
            >
              <span className="text-xs text-slate-700">{item.label}</span>
              <input
                type="checkbox"
                checked={branding[item.key]}
                onChange={(e) =>
                  setBranding((prev) => ({ ...prev, [item.key]: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
              />
            </label>
          ))}
        </div>

        {/* Footer Save */}
        <div className="px-6 py-4 bg-slate-50/80 rounded-b-xl flex flex-wrap items-center justify-between gap-3">
          <div>
            {error && <span className="text-xs text-rose-700">{error}</span>}
            {!isOwner && !error && (
              <span className="text-xs text-slate-500">
                Only the company owner ({company.ownerEmail}) can save branding updates.
              </span>
            )}
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <Check className="w-3.5 h-3.5" />
                Branding saved
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isOwner}
            className="px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? 'Saving...' : isOwner ? 'Save Branding Settings' : 'Owner Only'}
          </button>
        </div>
      </div>

      {/* Right Live Document Preview */}
      <div className="xl:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setPreviewDocType('invoice')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                previewDocType === 'invoice'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Invoice Preview
            </button>
            <button
              type="button"
              onClick={() => setPreviewDocType('quote')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                previewDocType === 'quote'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Quotation Preview
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportSamplePdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Generating PDF...' : 'Download Sample PDF'}
          </button>
        </div>

        <DocumentPreview
          company={company}
          brandingOverride={branding}
          logoOverride={logoDataUrl}
          logoPresetOverride={logoPreset}
          docType={previewDocType}
          docNumber={
            previewDocType === 'invoice'
              ? formatDocNumber(company.invoicePrefix, company.nextInvoiceNumber)
              : formatDocNumber(company.quotePrefix, company.nextQuoteNumber)
          }
          status={previewDocType === 'invoice' ? 'sent' : 'draft'}
          issueDate={todayIsoDate()}
          dueDate={todayIsoDate(30)}
          currency={company.currency}
          clientName="Table Mountain Logistics (Pty) Ltd"
          clientEmail="accounts@tmlogistics.co.za"
          clientPhone="+27 21 555 0192"
          clientAddress={'14 Bree Street, Foreshore\nCape Town, 8001, South Africa'}
          clientTaxId="VAT 4850192834"
          items={SAMPLE_ITEMS}
          taxRate={company.defaultTaxRate}
          discountType="none"
          discountValue={0}
          notes="Thank you for partnering with us on this engagement."
          terms={company.paymentTerms}
          compactScale
        />
      </div>
    </div>
  );
};
