import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { processLogoUpload } from '../lib/logoUtils';
import { createCompanyProfile } from '../services/firestoreService';
import {
  BRAND_PALETTE_PRESETS,
  CURRENCY_OPTIONS,
  DEFAULT_BRANDING,
  type LogoPreset,
} from '../types/billing';
import { CompanyMark } from './CompanyMark';

interface CompanyOnboardingModalProps {
  uid: string;
  userEmail: string;
  isFirstCompany: boolean;
  onCreated: (companyId: string) => void;
  onClose?: () => void;
}

export const CompanyOnboardingModal: React.FC<CompanyOnboardingModalProps> = ({
  uid,
  userEmail,
  isFirstCompany,
  onCreated,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [email, setEmail] = useState(userEmail || '');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [taxId, setTaxId] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('South Africa');
  const [currency, setCurrency] = useState('ZAR');
  const [defaultTaxRate, setDefaultTaxRate] = useState(15);
  const [stateProvince, setStateProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_BRANDING.primaryColor);
  const [accentColor, setAccentColor] = useState(DEFAULT_BRANDING.accentColor);
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [logoPreset, setLogoPreset] = useState<LogoPreset>('monogram');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const processed = await processLogoUpload(file);
      setLogoDataUrl(processed);
      setLogoPreset('custom');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process logo file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your company name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const id = await createCompanyProfile(uid, userEmail, {
        name: name.trim(),
        tagline: tagline.trim(),
        email: email.trim(),
        phone: phone.trim(),
        website: website.trim(),
        taxId: taxId.trim(),
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        state: stateProvince.trim(),
        postalCode: postalCode.trim(),
        country: country.trim(),
        currency,
        defaultTaxRate,
        bankDetails: bankDetails.trim(),
        logoDataUrl,
        logoPreset,
        branding: {
          ...DEFAULT_BRANDING,
          primaryColor,
          accentColor,
        },
      });
      onCreated(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save company profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleFillSample = () => {
    setName('Kloof & Co. Architecture (Pty) Ltd');
    setTagline('Commercial Interiors & Spatial Design');
    setEmail(userEmail || 'accounts@kloofandco.co.za');
    setPhone('+27 21 555 0148');
    setWebsite('https://kloofandco.co.za');
    setTaxId('VAT 4120284910');
    setAddressLine1('88 Kloof Street, Gardens');
    setCity('Cape Town');
    setStateProvince('Western Cape');
    setPostalCode('8001');
    setCountry('South Africa');
    setCurrency('ZAR');
    setDefaultTaxRate(15);
    setBankDetails('First National Bank (FNB)\nAccount: 62819044210\nBranch Code: 250655\nRef: Invoice Number');
    setLogoPreset('arch');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl p-6 sm:p-8 my-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              {isFirstCompany ? 'Set up your company profile' : 'Create new company profile'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Add your business details, upload a logo, and pick your brand colors. You can edit any of these later.
            </p>
          </div>
          {!isFirstCompany && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Logo & Brand Colors */}
          <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <CompanyMark
                name={name || 'Company'}
                logoDataUrl={logoDataUrl}
                logoPreset={logoPreset}
                primaryColor={primaryColor}
                accentColor={accentColor}
                size="lg"
              />
              <div>
                <p className="text-sm font-medium text-slate-900">Company Logo</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload Logo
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
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border capitalize cursor-pointer transition-colors ${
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

            <div className="flex items-center gap-2 shrink-0">
              {BRAND_PALETTE_PRESETS.slice(0, 4).map((p) => (
                <button
                  key={p.label}
                  type="button"
                  title={p.label}
                  onClick={() => {
                    setPrimaryColor(p.primaryColor);
                    setAccentColor(p.accentColor);
                  }}
                  className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer transition-transform ${
                    primaryColor === p.primaryColor && accentColor === p.accentColor
                      ? 'ring-2 ring-slate-900 ring-offset-1 scale-105'
                      : 'border-slate-300'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${p.primaryColor} 55%, ${p.accentColor} 55%)`,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Company Legal Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kloof & Co. Architecture (Pty) Ltd"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="e.g. Design & Engineering Consultancy"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Billing Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="accounts@company.co.za"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+27 21 555 0148"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                VAT / Tax / CIPC Reg ID
              </label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="e.g. VAT 4120284910"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Street Address
              </label>
              <input
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="88 Kloof Street, Gardens"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Cape Town"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="South Africa"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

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
          </div>

          {error && (
            <p className="text-sm text-rose-700" role="alert">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleFillSample}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
            >
              Fill sample studio details
            </button>

            <div className="flex items-center gap-3">
              {!isFirstCompany && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving profile...' : 'Save Company Profile'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
