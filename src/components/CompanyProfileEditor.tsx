import React, { useEffect, useState } from 'react';
import { Check, Lock, Plus, Trash2, Upload, UserPlus } from 'lucide-react';
import { processLogoUpload } from '../lib/logoUtils';
import { deleteCompanyProfile, updateCompanyDetails } from '../services/firestoreService';
import {
  BRAND_PALETTE_PRESETS,
  CURRENCY_OPTIONS,
  type CompanyProfile,
  type LogoPreset,
} from '../types/billing';
import { CompanyMark } from './CompanyMark';

interface CompanyProfileEditorProps {
  uid: string;
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  onSelectCompany: (id: string) => void;
  onCreateNewProfile: () => void;
  onManageTeam: () => void;
}

export const CompanyProfileEditor: React.FC<CompanyProfileEditorProps> = ({
  uid,
  companies,
  activeCompany,
  onSelectCompany,
  onCreateNewProfile,
  onManageTeam,
}) => {
  const isOwner = activeCompany.ownerId === uid;
  const [name, setName] = useState(activeCompany.name);
  const [tagline, setTagline] = useState(activeCompany.tagline);
  const [email, setEmail] = useState(activeCompany.email);
  const [phone, setPhone] = useState(activeCompany.phone);
  const [website, setWebsite] = useState(activeCompany.website);
  const [taxId, setTaxId] = useState(activeCompany.taxId);
  const [addressLine1, setAddressLine1] = useState(activeCompany.addressLine1);
  const [addressLine2, setAddressLine2] = useState(activeCompany.addressLine2);
  const [city, setCity] = useState(activeCompany.city);
  const [state, setState] = useState(activeCompany.state);
  const [postalCode, setPostalCode] = useState(activeCompany.postalCode);
  const [country, setCountry] = useState(activeCompany.country);
  const [currency, setCurrency] = useState(activeCompany.currency);
  const [defaultTaxRate, setDefaultTaxRate] = useState(activeCompany.defaultTaxRate);
  const [invoicePrefix, setInvoicePrefix] = useState(activeCompany.invoicePrefix);
  const [quotePrefix, setQuotePrefix] = useState(activeCompany.quotePrefix);
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState(activeCompany.nextInvoiceNumber);
  const [nextQuoteNumber, setNextQuoteNumber] = useState(activeCompany.nextQuoteNumber);
  const [paymentTerms, setPaymentTerms] = useState(activeCompany.paymentTerms);
  const [bankDetails, setBankDetails] = useState(activeCompany.bankDetails);
  const [footerNote, setFooterNote] = useState(activeCompany.footerNote);
  const [logoDataUrl, setLogoDataUrl] = useState(activeCompany.logoDataUrl);
  const [logoPreset, setLogoPreset] = useState<LogoPreset>(activeCompany.logoPreset);
  const [primaryColor, setPrimaryColor] = useState(activeCompany.branding.primaryColor);
  const [accentColor, setAccentColor] = useState(activeCompany.branding.accentColor);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setName(activeCompany.name);
    setTagline(activeCompany.tagline);
    setEmail(activeCompany.email);
    setPhone(activeCompany.phone);
    setWebsite(activeCompany.website);
    setTaxId(activeCompany.taxId);
    setAddressLine1(activeCompany.addressLine1);
    setAddressLine2(activeCompany.addressLine2);
    setCity(activeCompany.city);
    setState(activeCompany.state);
    setPostalCode(activeCompany.postalCode);
    setCountry(activeCompany.country);
    setCurrency(activeCompany.currency);
    setDefaultTaxRate(activeCompany.defaultTaxRate);
    setInvoicePrefix(activeCompany.invoicePrefix);
    setQuotePrefix(activeCompany.quotePrefix);
    setNextInvoiceNumber(activeCompany.nextInvoiceNumber);
    setNextQuoteNumber(activeCompany.nextQuoteNumber);
    setPaymentTerms(activeCompany.paymentTerms);
    setBankDetails(activeCompany.bankDetails);
    setFooterNote(activeCompany.footerNote);
    setLogoDataUrl(activeCompany.logoDataUrl);
    setLogoPreset(activeCompany.logoPreset);
    setPrimaryColor(activeCompany.branding.primaryColor);
    setAccentColor(activeCompany.branding.accentColor);
    setConfirmDelete(false);
    setError(null);
  }, [activeCompany]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    if (!name.trim()) {
      setError('Company name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateCompanyDetails(activeCompany.id, {
        name,
        tagline,
        email,
        phone,
        website,
        taxId,
        addressLine1,
        addressLine2,
        city,
        state,
        postalCode,
        country,
        currency,
        defaultTaxRate,
        invoicePrefix,
        quotePrefix,
        nextInvoiceNumber,
        nextQuoteNumber,
        paymentTerms,
        bankDetails,
        footerNote,
        logoDataUrl,
        logoPreset,
        branding: {
          ...activeCompany.branding,
          primaryColor,
          accentColor,
        },
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (companies.length <= 1) return;
    setSaving(true);
    try {
      await deleteCompanyProfile(activeCompany.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Multi-Company Profile Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {companies.map((c) => {
            const isSelected = c.id === activeCompany.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCompany(c.id)}
                className={`inline-flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <CompanyMark
                  name={c.name}
                  logoDataUrl={c.logoDataUrl}
                  logoPreset={c.logoPreset}
                  primaryColor={c.branding.primaryColor}
                  accentColor={c.branding.accentColor}
                  size="sm"
                />
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onManageTeam}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Manage Invoice Controllers ({(activeCompany.authorizedEmails || [activeCompany.ownerEmail]).length})
          </button>

          <button
            type="button"
            onClick={onCreateNewProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Company Profile
          </button>
        </div>
      </div>

      {!isOwner && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3 text-xs text-amber-900">
          <Lock className="w-4 h-4 shrink-0 text-amber-700" />
          <span>
            You are viewing this company as an authorized invoice controller. Only the company owner ({activeCompany.ownerEmail}) can modify legal settings or add team users.
          </span>
        </div>
      )}

      {/* Main Editable Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
      >
        <fieldset disabled={!isOwner} className="divide-y divide-slate-200 disabled:opacity-85">
        {/* Logo & Brand Color Picker */}
        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 flex items-start gap-5">
            <CompanyMark
              name={name || activeCompany.name}
              logoDataUrl={logoDataUrl}
              logoPreset={logoPreset}
              primaryColor={primaryColor}
              accentColor={accentColor}
              size="xl"
            />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Company Logo &amp; Mark</h2>
              <p className="mt-1 text-xs text-slate-500">
                Upload a PNG, JPG, WebP, or SVG logo, or choose a crisp geometric emblem.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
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

          <div className="lg:col-span-5 space-y-3 lg:border-l lg:border-slate-200 lg:pl-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Primary Brand Color</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Applied to headers, totals, and generated PDF documents.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5 flex-1">
                <input
                  type="color"
                  aria-label="Primary Brand Color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent p-0 shrink-0"
                />
                <input
                  type="text"
                  aria-label="Primary Brand Color Hex"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-full text-xs font-mono uppercase focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {BRAND_PALETTE_PRESETS.slice(0, 4).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    title={p.label}
                    onClick={() => {
                      setPrimaryColor(p.primaryColor);
                      setAccentColor(p.accentColor);
                    }}
                    className={`w-6 h-6 rounded-md border cursor-pointer ${
                      primaryColor.toUpperCase() === p.primaryColor.toUpperCase()
                        ? 'ring-2 ring-slate-900 ring-offset-1 border-white'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: p.primaryColor }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Legal & Contact Details */}
        <div className="p-6 sm:p-8 space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Business &amp; Contact Information
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Printed in the header of every invoice, quotation, and exported PDF.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Legal Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tagline / Subtitle
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Optional descriptor under company name"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Billing Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Website</label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.co.za"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                VAT / Tax / CIPC Reg Number
              </label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="e.g. VAT 4120284910"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Registered Address */}
        <div className="p-6 sm:p-8 space-y-5">
          <h3 className="text-sm font-semibold text-slate-900">Business Address</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Street Address Line 1
              </label>
              <input
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Address Line 2 (Suite / Floor)
              </label>
              <input
                type="text"
                value={addressLine2}
                onChange={(e) => setAddressLine2(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                State / Province
              </label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Postal Code</label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Billing Defaults & Payment Instructions */}
        <div className="p-6 sm:p-8 space-y-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Document Numbering, Tax &amp; Payment Defaults
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Tax Rate (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={defaultTaxRate}
                onChange={(e) => setDefaultTaxRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="hidden sm:block" />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Invoice Prefix
              </label>
              <input
                type="text"
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Next Invoice #
              </label>
              <input
                type="number"
                min={1}
                value={nextInvoiceNumber}
                onChange={(e) => setNextInvoiceNumber(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="hidden sm:block" />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Quote Prefix</label>
              <input
                type="text"
                value={quotePrefix}
                onChange={(e) => setQuotePrefix(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Next Quote #</label>
              <input
                type="number"
                min={1}
                value={nextQuoteNumber}
                onChange={(e) => setNextQuoteNumber(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Payment Terms
              </label>
              <textarea
                rows={3}
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="Net 30 — Payment due within 30 days."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bank / EFT Instructions
              </label>
              <textarea
                rows={3}
                value={bankDetails}
                onChange={(e) => setBankDetails(e.target.value)}
                placeholder="Bank (e.g. FNB / Standard Bank), Account #, Branch Code"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Document Footer Note
              </label>
              <input
                type="text"
                value={footerNote}
                onChange={(e) => setFooterNote(e.target.value)}
                placeholder="Thank you for your business."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>
        </div>
        </fieldset>

        {/* Save Bar */}
        <div className="px-6 sm:px-8 py-4 bg-slate-50/80 rounded-b-xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isOwner && companies.length > 1 &&
              (!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-800 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Profile
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-rose-700 font-medium">Confirm delete?</span>
                  <button
                    type="button"
                    onClick={handleDeleteProfile}
                    disabled={saving}
                    className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 rounded-md hover:bg-rose-700 cursor-pointer"
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-md cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            {error && <span className="text-xs text-rose-700">{error}</span>}
          </div>

          <div className="flex items-center gap-3">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <Check className="w-3.5 h-3.5" />
                Saved to cloud
              </span>
            )}
            <button
              type="submit"
              disabled={saving || !isOwner}
              className="px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : isOwner ? 'Save Company Settings' : 'Owner Only'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
