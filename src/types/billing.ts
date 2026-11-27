import type { Timestamp } from 'firebase/firestore';

export type DocType = 'invoice' | 'quote';

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'void';
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'converted';
export type DocumentStatus = InvoiceStatus | QuoteStatus;

export type DiscountType = 'none' | 'percent' | 'fixed';
export type LogoPreset = 'custom' | 'monogram' | 'geometric' | 'arch' | 'ledger';

export interface BrandingSettings {
  primaryColor: string;
  accentColor: string;
  surfaceStyle: 'clean' | 'tinted' | 'bordered';
  templateLayout: 'editorial' | 'modern' | 'compact';
  fontStyle: 'sans' | 'serif' | 'mono';
  headerAlignment: 'left' | 'split' | 'centered';
  showLogo: boolean;
  showTaxId: boolean;
  showBankDetails: boolean;
  showWatermarkStatus: boolean;
}

export type MemberRole = 'controller' | 'manager';

export interface CompanyProfile {
  id: string;
  ownerId: string;
  ownerEmail: string;
  authorizedEmails: string[];
  name: string;
  tagline: string;
  email: string;
  phone: string;
  website: string;
  taxId: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  currency: string;
  defaultTaxRate: number;
  invoicePrefix: string;
  quotePrefix: string;
  nextInvoiceNumber: number;
  nextQuoteNumber: number;
  paymentTerms: string;
  bankDetails: string;
  footerNote: string;
  logoDataUrl: string;
  logoPreset: LogoPreset;
  branding: BrandingSettings;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CompanyMember {
  id: string;
  ownerId: string;
  companyId: string;
  name: string;
  email: string;
  role: MemberRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ClientRecord {
  id: string;
  ownerId: string;
  companyOwnerId: string;
  companyId: string;
  authorizedEmails: string[];
  name: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  taxId: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BillingDocument {
  id: string;
  ownerId: string;
  companyOwnerId: string;
  companyId: string;
  authorizedEmails: string[];
  clientId: string;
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
  taxRate: number;
  discountType: DiscountType;
  discountValue: number;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  notes: string;
  terms: string;
  convertedInvoiceId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DocumentItem {
  id: string;
  ownerId: string;
  companyOwnerId: string;
  authorizedEmails: string[];
  documentId: string;
  description: string;
  details: string;
  quantity: number;
  unitPrice: number;
  taxable: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface EditableLineItem {
  id: string;
  description: string;
  details: string;
  quantity: number;
  unitPrice: number;
  taxable: boolean;
}

/**
 * Limits synchronized verbatim with firebase-blueprint.json & firestore.rules
 */
export const BLUEPRINT_LIMITS = {
  NAME_MAX: 120,
  TAGLINE_MAX: 160,
  EMAIL_MAX: 120,
  PHONE_MAX: 40,
  WEBSITE_MAX: 160,
  TAX_ID_MAX: 64,
  ADDRESS_LINE_MAX: 160,
  CLIENT_ADDRESS_MAX: 300,
  CITY_STATE_COUNTRY_MAX: 80,
  POSTAL_MAX: 32,
  PREFIX_MAX: 16,
  TERMS_BANK_MAX: 500,
  FOOTER_MAX: 300,
  LOGO_DATA_URL_MAX: 220000,
  DOC_NUMBER_MAX: 32,
  NOTES_TERMS_DOC_MAX: 1000,
  ITEM_DESC_MAX: 240,
  ITEM_DETAILS_MAX: 500,
  HEX_PATTERN: /^#[0-9A-Fa-f]{6}$/,
  CURRENCY_PATTERN: /^[A-Z]{3,6}$/,
  ISO_DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export const DEFAULT_BRANDING: BrandingSettings = {
  primaryColor: '#0F172A',
  accentColor: '#1D4ED8',
  surfaceStyle: 'clean',
  templateLayout: 'editorial',
  fontStyle: 'sans',
  headerAlignment: 'split',
  showLogo: true,
  showTaxId: true,
  showBankDetails: true,
  showWatermarkStatus: true,
};

export const BRAND_PALETTE_PRESETS: Array<{
  label: string;
  primaryColor: string;
  accentColor: string;
}> = [
  { label: 'Obsidian & Cobalt', primaryColor: '#0F172A', accentColor: '#1D4ED8' },
  { label: 'Graphite & Emerald', primaryColor: '#18181B', accentColor: '#047857' },
  { label: 'Slate & Amber', primaryColor: '#1E293B', accentColor: '#B45309' },
  { label: 'Navy & Crimson', primaryColor: '#0C1E3E', accentColor: '#BE123C' },
  { label: 'Charcoal & Teal', primaryColor: '#27272A', accentColor: '#0F766E' },
  { label: 'Midnight & Indigo', primaryColor: '#111827', accentColor: '#4338CA' },
];

export const CURRENCY_OPTIONS = [
  { code: 'ZAR', label: 'ZAR — South African Rand (R)' },
  { code: 'USD', label: 'USD — US Dollar ($)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'GBP', label: 'GBP — British Pound (£)' },
  { code: 'CAD', label: 'CAD — Canadian Dollar ($)' },
  { code: 'AUD', label: 'AUD — Australian Dollar ($)' },
  { code: 'SGD', label: 'SGD — Singapore Dollar ($)' },
  { code: 'INR', label: 'INR — Indian Rupee (₹)' },
  { code: 'JPY', label: 'JPY — Japanese Yen (¥)' },
  { code: 'CHF', label: 'CHF — Swiss Franc (CHF)' },
];

export const STATUS_DISPLAY: Record<
  DocumentStatus,
  { label: string; textClass: string; dotClass: string }
> = {
  draft: { label: 'Draft', textClass: 'text-slate-600', dotClass: 'bg-slate-400' },
  sent: { label: 'Sent', textClass: 'text-blue-700', dotClass: 'bg-blue-600' },
  paid: { label: 'Paid', textClass: 'text-emerald-700', dotClass: 'bg-emerald-600' },
  overdue: { label: 'Overdue', textClass: 'text-rose-700', dotClass: 'bg-rose-600' },
  void: { label: 'Void', textClass: 'text-slate-400 line-through', dotClass: 'bg-slate-300' },
  accepted: { label: 'Accepted', textClass: 'text-emerald-700', dotClass: 'bg-emerald-600' },
  declined: { label: 'Declined', textClass: 'text-rose-700', dotClass: 'bg-rose-600' },
  converted: { label: 'Converted', textClass: 'text-indigo-700', dotClass: 'bg-indigo-600' },
};

export function formatMoney(amount: number, currency = 'ZAR'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (currency === 'ZAR') {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safeAmount);
    return `R ${formatted}`;
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'ZAR',
      minimumFractionDigits: currency === 'JPY' ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `${currency} ${safeAmount.toFixed(2)}`;
  }
}

export function calculateDocumentTotals(
  items: Pick<EditableLineItem, 'quantity' | 'unitPrice' | 'taxable'>[],
  taxRate: number,
  discountType: DiscountType,
  discountValue: number
): {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
} {
  const subtotal = items.reduce((sum, item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    return sum + qty * price;
  }, 0);

  const taxableSubtotal = items.reduce((sum, item) => {
    if (!item.taxable) return sum;
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    return sum + qty * price;
  }, 0);

  let discountAmount = 0;
  const safeDiscountVal = Math.max(0, Number(discountValue) || 0);
  if (discountType === 'percent') {
    discountAmount = subtotal * (Math.min(100, safeDiscountVal) / 100);
  } else if (discountType === 'fixed') {
    discountAmount = Math.min(subtotal, safeDiscountVal);
  }

  const discountRatio = subtotal > 0 ? Math.max(0, (subtotal - discountAmount) / subtotal) : 1;
  const safeTaxRate = Math.max(0, Math.min(100, Number(taxRate) || 0));
  const taxAmount = taxableSubtotal * discountRatio * (safeTaxRate / 100);
  const total = Math.max(0, subtotal - discountAmount + taxAmount);

  return {
    subtotal: Number(subtotal.toFixed(2)),
    discountAmount: Number(discountAmount.toFixed(2)),
    taxAmount: Number(taxAmount.toFixed(2)),
    total: Number(total.toFixed(2)),
  };
}

export function clampStr(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

export function todayIsoDate(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDocNumber(prefix: string, num: number): string {
  const cleanPrefix = (prefix || 'DOC-').slice(0, 16);
  const padded = String(Math.max(1, Math.floor(num))).padStart(4, '0');
  return `${cleanPrefix}${padded}`.slice(0, 32);
}
