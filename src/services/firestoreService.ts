import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  calculateDocumentTotals,
  clampStr,
  DEFAULT_BRANDING,
  formatDocNumber,
  todayIsoDate,
  type BillingDocument,
  type BrandingSettings,
  type ClientRecord,
  type CompanyMember,
  type CompanyProfile,
  type DiscountType,
  type DocType,
  type DocumentItem,
  type DocumentStatus,
  type EditableLineItem,
  type LogoPreset,
  type MemberRole,
} from '../types/billing';

function sanitizeHexColor(val: string | undefined, fallback: string): string {
  const trimmed = (val ?? '').trim();
  return BLUEPRINT_LIMITS.HEX_PATTERN.test(trimmed) ? trimmed : fallback;
}

function sanitizeCurrency(val: string | undefined): string {
  const upper = (val ?? 'ZAR').trim().toUpperCase();
  return BLUEPRINT_LIMITS.CURRENCY_PATTERN.test(upper) ? upper : 'ZAR';
}

function sanitizeIsoDate(val: string | undefined, fallback: string): string {
  const trimmed = (val ?? '').trim();
  return BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function normalizeEmail(email: string): string {
  return clampStr(email, BLUEPRINT_LIMITS.EMAIL_MAX).toLowerCase();
}

export function sanitizeBranding(input: Partial<BrandingSettings> | undefined): BrandingSettings {
  return {
    primaryColor: sanitizeHexColor(input?.primaryColor, DEFAULT_BRANDING.primaryColor),
    accentColor: sanitizeHexColor(input?.accentColor, DEFAULT_BRANDING.accentColor),
    surfaceStyle:
      input?.surfaceStyle === 'tinted' || input?.surfaceStyle === 'bordered'
        ? input.surfaceStyle
        : 'clean',
    templateLayout:
      input?.templateLayout === 'modern' || input?.templateLayout === 'compact'
        ? input.templateLayout
        : 'editorial',
    fontStyle:
      input?.fontStyle === 'serif' || input?.fontStyle === 'mono' ? input.fontStyle : 'sans',
    headerAlignment:
      input?.headerAlignment === 'left' || input?.headerAlignment === 'centered'
        ? input.headerAlignment
        : 'split',
    showLogo: typeof input?.showLogo === 'boolean' ? input.showLogo : true,
    showTaxId: typeof input?.showTaxId === 'boolean' ? input.showTaxId : true,
    showBankDetails: typeof input?.showBankDetails === 'boolean' ? input.showBankDetails : true,
    showWatermarkStatus:
      typeof input?.showWatermarkStatus === 'boolean' ? input.showWatermarkStatus : true,
  };
}

function sanitizeLogoPreset(preset: LogoPreset | undefined, logoDataUrl: string): LogoPreset {
  if (preset === 'custom' && logoDataUrl.length > 0) return 'custom';
  if (
    preset === 'monogram' ||
    preset === 'geometric' ||
    preset === 'arch' ||
    preset === 'ledger'
  ) {
    return preset;
  }
  return logoDataUrl.length > 0 ? 'custom' : 'monogram';
}

export function subscribeCompanies(
  uid: string,
  userEmail: string,
  emailVerified: boolean,
  onData: (companies: CompanyProfile[]) => void
): Unsubscribe {
  const path = 'companies';
  const cleanEmail = clampStr(userEmail, BLUEPRINT_LIMITS.EMAIL_MAX);
  const ownedMap = new Map<string, CompanyProfile>();
  const sharedMap = new Map<string, CompanyProfile>();
  let ownedReady = false;
  let sharedReady = !emailVerified || !cleanEmail;

  const emitMerged = () => {
    if (!ownedReady || !sharedReady) return;
    const merged = new Map<string, CompanyProfile>();
    ownedMap.forEach((v, k) => merged.set(k, v));
    sharedMap.forEach((v, k) => {
      if (!merged.has(k)) merged.set(k, v);
    });
    const list = Array.from(merged.values()).map((c) => ({
      ...c,
      ownerEmail: c.ownerEmail || cleanEmail,
      authorizedEmails:
        Array.isArray(c.authorizedEmails) && c.authorizedEmails.length > 0
          ? c.authorizedEmails
          : [normalizeEmail(c.ownerEmail || cleanEmail)],
    }));
    list.sort((a, b) => a.name.localeCompare(b.name));
    onData(list);
  };

  const ownedQuery = query(collection(db, path), where('ownerId', '==', uid));
  const unsubOwned = onSnapshot(
    ownedQuery,
    (snapshot) => {
      ownedMap.clear();
      snapshot.docs.forEach((d) => {
        ownedMap.set(d.id, {
          id: d.id,
          ...(d.data() as Omit<CompanyProfile, 'id'>),
        });
      });
      ownedReady = true;
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  let unsubShared: Unsubscribe = () => {};
  if (emailVerified && cleanEmail) {
    const sharedQuery = query(
      collection(db, path),
      where('authorizedEmails', 'array-contains', cleanEmail)
    );
    unsubShared = onSnapshot(
      sharedQuery,
      (snapshot) => {
        sharedMap.clear();
        snapshot.docs.forEach((d) => {
          sharedMap.set(d.id, {
            id: d.id,
            ...(d.data() as Omit<CompanyProfile, 'id'>),
          });
        });
        sharedReady = true;
        emitMerged();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  }

  return () => {
    unsubOwned();
    unsubShared();
  };
}

export interface CompanyProfileInput {
  name: string;
  tagline?: string;
  email?: string;
  phone?: string;
  website?: string;
  taxId?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  currency?: string;
  defaultTaxRate?: number;
  invoicePrefix?: string;
  quotePrefix?: string;
  nextInvoiceNumber?: number;
  nextQuoteNumber?: number;
  paymentTerms?: string;
  bankDetails?: string;
  footerNote?: string;
  logoDataUrl?: string;
  logoPreset?: LogoPreset;
  branding?: Partial<BrandingSettings>;
}

export async function createCompanyProfile(
  uid: string,
  ownerEmail: string,
  input: CompanyProfileInput
): Promise<string> {
  const docRef = doc(collection(db, 'companies'));
  const path = `companies/${docRef.id}`;
  const cleanOwnerEmail = normalizeEmail(ownerEmail);
  const logoDataUrl = clampStr(input.logoDataUrl, BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX);
  const payload = {
    ownerId: uid,
    ownerEmail: cleanOwnerEmail,
    authorizedEmails: [cleanOwnerEmail],
    name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX) || 'Untitled Company',
    tagline: clampStr(input.tagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
    email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
    phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
    website: clampStr(input.website, BLUEPRINT_LIMITS.WEBSITE_MAX),
    taxId: clampStr(input.taxId, BLUEPRINT_LIMITS.TAX_ID_MAX),
    addressLine1: clampStr(input.addressLine1, BLUEPRINT_LIMITS.ADDRESS_LINE_MAX),
    addressLine2: clampStr(input.addressLine2, BLUEPRINT_LIMITS.ADDRESS_LINE_MAX),
    city: clampStr(input.city, BLUEPRINT_LIMITS.CITY_STATE_COUNTRY_MAX),
    state: clampStr(input.state, BLUEPRINT_LIMITS.CITY_STATE_COUNTRY_MAX),
    postalCode: clampStr(input.postalCode, BLUEPRINT_LIMITS.POSTAL_MAX),
    country: clampStr(input.country, BLUEPRINT_LIMITS.CITY_STATE_COUNTRY_MAX),
    currency: sanitizeCurrency(input.currency),
    defaultTaxRate: Math.max(0, Math.min(100, Number(input.defaultTaxRate) || 0)),
    invoicePrefix: clampStr(input.invoicePrefix || 'INV-', BLUEPRINT_LIMITS.PREFIX_MAX) || 'INV-',
    quotePrefix: clampStr(input.quotePrefix || 'QUO-', BLUEPRINT_LIMITS.PREFIX_MAX) || 'QUO-',
    nextInvoiceNumber: Math.max(1, Math.min(9999999, Math.floor(Number(input.nextInvoiceNumber) || 1001))),
    nextQuoteNumber: Math.max(1, Math.min(9999999, Math.floor(Number(input.nextQuoteNumber) || 1001))),
    paymentTerms: clampStr(
      input.paymentTerms ?? 'Net 30 — Payment due within 30 days of invoice date.',
      BLUEPRINT_LIMITS.TERMS_BANK_MAX
    ),
    bankDetails: clampStr(input.bankDetails, BLUEPRINT_LIMITS.TERMS_BANK_MAX),
    footerNote: clampStr(
      input.footerNote ?? 'Thank you for your business.',
      BLUEPRINT_LIMITS.FOOTER_MAX
    ),
    logoDataUrl,
    logoPreset: sanitizeLogoPreset(input.logoPreset, logoDataUrl),
    branding: sanitizeBranding(input.branding),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompanyDetails(
  companyId: string,
  input: CompanyProfileInput
): Promise<void> {
  const path = `companies/${companyId}`;
  const logoDataUrl = clampStr(input.logoDataUrl, BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX);
  const payload: Record<string, unknown> = {
    name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX) || 'Untitled Company',
    tagline: clampStr(input.tagline, BLUEPRINT_LIMITS.TAGLINE_MAX),
    email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
    phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
    website: clampStr(input.website, BLUEPRINT_LIMITS.WEBSITE_MAX),
    taxId: clampStr(input.taxId, BLUEPRINT_LIMITS.TAX_ID_MAX),
    addressLine1: clampStr(input.addressLine1, BLUEPRINT_LIMITS.ADDRESS_LINE_MAX),
    addressLine2: clampStr(input.addressLine2, BLUEPRINT_LIMITS.ADDRESS_LINE_MAX),
    city: clampStr(input.city, BLUEPRINT_LIMITS.CITY_STATE_COUNTRY_MAX),
    state: clampStr(input.state, BLUEPRINT_LIMITS.CITY_STATE_COUNTRY_MAX),
    postalCode: clampStr(input.postalCode, BLUEPRINT_LIMITS.POSTAL_MAX),
    country: clampStr(input.country, BLUEPRINT_LIMITS.CITY_STATE_COUNTRY_MAX),
    currency: sanitizeCurrency(input.currency),
    defaultTaxRate: Math.max(0, Math.min(100, Number(input.defaultTaxRate) || 0)),
    invoicePrefix: clampStr(input.invoicePrefix || 'INV-', BLUEPRINT_LIMITS.PREFIX_MAX) || 'INV-',
    quotePrefix: clampStr(input.quotePrefix || 'QUO-', BLUEPRINT_LIMITS.PREFIX_MAX) || 'QUO-',
    nextInvoiceNumber: Math.max(1, Math.min(9999999, Math.floor(Number(input.nextInvoiceNumber) || 1001))),
    nextQuoteNumber: Math.max(1, Math.min(9999999, Math.floor(Number(input.nextQuoteNumber) || 1001))),
    paymentTerms: clampStr(input.paymentTerms, BLUEPRINT_LIMITS.TERMS_BANK_MAX),
    bankDetails: clampStr(input.bankDetails, BLUEPRINT_LIMITS.TERMS_BANK_MAX),
    footerNote: clampStr(input.footerNote, BLUEPRINT_LIMITS.FOOTER_MAX),
    logoDataUrl,
    logoPreset: sanitizeLogoPreset(input.logoPreset, logoDataUrl),
    updatedAt: serverTimestamp(),
  };

  if (input.branding) {
    payload.branding = sanitizeBranding(input.branding);
  }

  try {
    await updateDoc(doc(db, 'companies', companyId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCompanyBranding(
  companyId: string,
  branding: BrandingSettings,
  logoDataUrl: string,
  logoPreset: LogoPreset
): Promise<void> {
  const path = `companies/${companyId}`;
  const cleanLogo = clampStr(logoDataUrl, BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX);
  try {
    await updateDoc(doc(db, 'companies', companyId), {
      branding: sanitizeBranding(branding),
      logoDataUrl: cleanLogo,
      logoPreset: sanitizeLogoPreset(logoPreset, cleanLogo),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCompanyProfile(companyId: string): Promise<void> {
  const path = `companies/${companyId}`;
  try {
    await deleteDoc(doc(db, 'companies', companyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Team & Invoice Controllers
// ---------------------------------------------------------------------------
export function subscribeCompanyMembers(
  uid: string,
  companyId: string,
  onData: (members: CompanyMember[]) => void
): Unsubscribe {
  const path = `companies/${companyId}/members`;
  const q = query(collection(db, path), where('ownerId', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CompanyMember, 'id'>),
      }));
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

async function syncAuthorizedEmailsAcrossCompanyRecords(
  uid: string,
  companyId: string,
  nextAuthorizedEmails: string[]
): Promise<void> {
  const refsToSync: DocumentReference[] = [];

  const clientsSnap = await getDocs(
    query(collection(db, 'clients'), where('companyOwnerId', '==', uid))
  );
  clientsSnap.forEach((d) => {
    if (d.data().companyId === companyId) {
      refsToSync.push(d.ref);
    }
  });

  const docsSnap = await getDocs(
    query(collection(db, 'documents'), where('companyOwnerId', '==', uid))
  );
  for (const docSnap of docsSnap.docs) {
    if (docSnap.data().companyId !== companyId) continue;
    refsToSync.push(docSnap.ref);
    const itemsSnap = await getDocs(
      query(
        collection(db, 'documents', docSnap.id, 'items'),
        where('companyOwnerId', '==', uid)
      )
    );
    itemsSnap.forEach((it) => refsToSync.push(it.ref));
  }

  for (let i = 0; i < refsToSync.length; i += 450) {
    const chunk = refsToSync.slice(i, i + 450);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.update(ref, {
        authorizedEmails: nextAuthorizedEmails,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

export async function addCompanyMember(
  uid: string,
  company: CompanyProfile,
  input: { name: string; email: string; role: MemberRole }
): Promise<string> {
  const cleanEmail = normalizeEmail(input.email);
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid Google email address.');
  }
  if (cleanEmail === normalizeEmail(company.ownerEmail)) {
    throw new Error('The company owner already has full invoice control.');
  }
  const currentList = company.authorizedEmails || [normalizeEmail(company.ownerEmail)];
  if (currentList.includes(cleanEmail)) {
    throw new Error('This email already has access to this company.');
  }
  if (currentList.length >= 25) {
    throw new Error('Maximum of 25 authorized users per company profile reached.');
  }

  const nextAuthorizedEmails = Array.from(new Set([...currentList, cleanEmail]));
  const memberRef = doc(collection(db, 'companies', company.id, 'members'));
  const path = `companies/${company.id}/members/${memberRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(memberRef, {
      ownerId: uid,
      companyId: company.id,
      name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX) || cleanEmail.split('@')[0],
      email: cleanEmail,
      role: input.role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'companies', company.id), {
      authorizedEmails: nextAuthorizedEmails,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await syncAuthorizedEmailsAcrossCompanyRecords(uid, company.id, nextAuthorizedEmails);
    return memberRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCompanyMember(
  companyId: string,
  memberId: string,
  input: { name: string; role: MemberRole }
): Promise<void> {
  const path = `companies/${companyId}/members/${memberId}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'members', memberId), {
      name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX) || 'Team Member',
      role: input.role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCompanyMember(
  uid: string,
  company: CompanyProfile,
  memberId: string,
  memberEmail: string
): Promise<void> {
  const cleanEmail = normalizeEmail(memberEmail);
  const ownerEmail = normalizeEmail(company.ownerEmail);
  const nextAuthorizedEmails = (company.authorizedEmails || [ownerEmail]).filter(
    (e) => e !== cleanEmail || e === ownerEmail
  );
  if (!nextAuthorizedEmails.includes(ownerEmail)) {
    nextAuthorizedEmails.unshift(ownerEmail);
  }

  const path = `companies/${company.id}/members/${memberId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'companies', company.id, 'members', memberId));
    batch.update(doc(db, 'companies', company.id), {
      authorizedEmails: nextAuthorizedEmails,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await syncAuthorizedEmailsAcrossCompanyRecords(uid, company.id, nextAuthorizedEmails);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------
export function subscribeClients(
  uid: string,
  userEmail: string,
  company: CompanyProfile,
  onData: (clients: ClientRecord[]) => void
): Unsubscribe {
  const path = 'clients';
  const cleanEmail = clampStr(userEmail, BLUEPRINT_LIMITS.EMAIL_MAX);
  const isOwner = company.ownerId === uid;

  if (isOwner) {
    const byCompanyOwner = new Map<string, ClientRecord>();
    const byCreator = new Map<string, ClientRecord>();

    const emit = () => {
      const merged = new Map<string, ClientRecord>();
      byCompanyOwner.forEach((v, k) => merged.set(k, v));
      byCreator.forEach((v, k) => {
        if (!merged.has(k)) merged.set(k, v);
      });
      const list = Array.from(merged.values()).filter((c) => c.companyId === company.id);
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    };

    const unsubA = onSnapshot(
      query(collection(db, path), where('companyOwnerId', '==', uid)),
      (snapshot) => {
        byCompanyOwner.clear();
        snapshot.docs.forEach((d) =>
          byCompanyOwner.set(d.id, { id: d.id, ...(d.data() as Omit<ClientRecord, 'id'>) })
        );
        emit();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    const unsubB = onSnapshot(
      query(collection(db, path), where('ownerId', '==', uid)),
      (snapshot) => {
        byCreator.clear();
        snapshot.docs.forEach((d) =>
          byCreator.set(d.id, { id: d.id, ...(d.data() as Omit<ClientRecord, 'id'>) })
        );
        emit();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return () => {
      unsubA();
      unsubB();
    };
  }

  const q = query(
    collection(db, path),
    where('authorizedEmails', 'array-contains', cleanEmail)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ClientRecord, 'id'>),
        }))
        .filter((c) => c.companyId === company.id);
      list.sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export interface ClientInput {
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  notes?: string;
}

export async function createClient(
  uid: string,
  company: CompanyProfile,
  input: ClientInput
): Promise<string> {
  const docRef = doc(collection(db, 'clients'));
  const path = `clients/${docRef.id}`;
  const authorizedEmails =
    company.authorizedEmails && company.authorizedEmails.length > 0
      ? company.authorizedEmails
      : [normalizeEmail(company.ownerEmail)];
  const payload = {
    ownerId: uid,
    companyOwnerId: company.ownerId,
    companyId: company.id,
    authorizedEmails,
    name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX) || 'Unnamed Client',
    contactName: clampStr(input.contactName, BLUEPRINT_LIMITS.NAME_MAX),
    email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
    phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
    address: clampStr(input.address, BLUEPRINT_LIMITS.CLIENT_ADDRESS_MAX),
    taxId: clampStr(input.taxId, BLUEPRINT_LIMITS.TAX_ID_MAX),
    notes: clampStr(input.notes, BLUEPRINT_LIMITS.TERMS_BANK_MAX),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClient(clientId: string, input: ClientInput): Promise<void> {
  const path = `clients/${clientId}`;
  const payload = {
    name: clampStr(input.name, BLUEPRINT_LIMITS.NAME_MAX) || 'Unnamed Client',
    contactName: clampStr(input.contactName, BLUEPRINT_LIMITS.NAME_MAX),
    email: clampStr(input.email, BLUEPRINT_LIMITS.EMAIL_MAX),
    phone: clampStr(input.phone, BLUEPRINT_LIMITS.PHONE_MAX),
    address: clampStr(input.address, BLUEPRINT_LIMITS.CLIENT_ADDRESS_MAX),
    taxId: clampStr(input.taxId, BLUEPRINT_LIMITS.TAX_ID_MAX),
    notes: clampStr(input.notes, BLUEPRINT_LIMITS.TERMS_BANK_MAX),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'clients', clientId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClient(clientId: string): Promise<void> {
  const path = `clients/${clientId}`;
  try {
    await deleteDoc(doc(db, 'clients', clientId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Invoices & Quotations
// ---------------------------------------------------------------------------
export function subscribeDocuments(
  uid: string,
  userEmail: string,
  company: CompanyProfile,
  onData: (docs: BillingDocument[]) => void
): Unsubscribe {
  const path = 'documents';
  const cleanEmail = clampStr(userEmail, BLUEPRINT_LIMITS.EMAIL_MAX);
  const isOwner = company.ownerId === uid;

  if (isOwner) {
    const byCompanyOwner = new Map<string, BillingDocument>();
    const byCreator = new Map<string, BillingDocument>();

    const emit = () => {
      const merged = new Map<string, BillingDocument>();
      byCompanyOwner.forEach((v, k) => merged.set(k, v));
      byCreator.forEach((v, k) => {
        if (!merged.has(k)) merged.set(k, v);
      });
      const list = Array.from(merged.values()).filter((d) => d.companyId === company.id);
      list.sort((a, b) => {
        const dateCmp = b.issueDate.localeCompare(a.issueDate);
        if (dateCmp !== 0) return dateCmp;
        return b.docNumber.localeCompare(a.docNumber);
      });
      onData(list);
    };

    const unsubA = onSnapshot(
      query(collection(db, path), where('companyOwnerId', '==', uid)),
      (snapshot) => {
        byCompanyOwner.clear();
        snapshot.docs.forEach((d) =>
          byCompanyOwner.set(d.id, { id: d.id, ...(d.data() as Omit<BillingDocument, 'id'>) })
        );
        emit();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    const unsubB = onSnapshot(
      query(collection(db, path), where('ownerId', '==', uid)),
      (snapshot) => {
        byCreator.clear();
        snapshot.docs.forEach((d) =>
          byCreator.set(d.id, { id: d.id, ...(d.data() as Omit<BillingDocument, 'id'>) })
        );
        emit();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return () => {
      unsubA();
      unsubB();
    };
  }

  const q = query(
    collection(db, path),
    where('authorizedEmails', 'array-contains', cleanEmail)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BillingDocument, 'id'>),
        }))
        .filter((d) => d.companyId === company.id);
      list.sort((a, b) => {
        const dateCmp = b.issueDate.localeCompare(a.issueDate);
        if (dateCmp !== 0) return dateCmp;
        return b.docNumber.localeCompare(a.docNumber);
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchDocumentItems(
  uid: string,
  userEmail: string,
  companyOwnerId: string,
  documentId: string
): Promise<DocumentItem[]> {
  const path = `documents/${documentId}/items`;
  const cleanEmail = clampStr(userEmail, BLUEPRINT_LIMITS.EMAIL_MAX);
  try {
    if (companyOwnerId === uid) {
      const [byCompanyOwner, byOwner] = await Promise.all([
        getDocs(query(collection(db, path), where('companyOwnerId', '==', uid))),
        getDocs(query(collection(db, path), where('ownerId', '==', uid))),
      ]);
      const merged = new Map<string, DocumentItem>();
      byCompanyOwner.docs.forEach((d) =>
        merged.set(d.id, { id: d.id, ...(d.data() as Omit<DocumentItem, 'id'>) })
      );
      byOwner.docs.forEach((d) => {
        if (!merged.has(d.id)) {
          merged.set(d.id, { id: d.id, ...(d.data() as Omit<DocumentItem, 'id'>) });
        }
      });
      const list = Array.from(merged.values());
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      return list;
    }

    const q = query(
      collection(db, path),
      where('authorizedEmails', 'array-contains', cleanEmail)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<DocumentItem, 'id'>),
    }));
    list.sort((a, b) => a.sortOrder - b.sortOrder);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveDocumentInput {
  docType: DocType;
  docNumber: string;
  status: DocumentStatus;
  issueDate: string;
  dueDate: string;
  currency: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  clientTaxId: string;
  taxRate: number;
  discountType: DiscountType;
  discountValue: number;
  notes: string;
  terms: string;
}

export async function saveDocumentWithItems(
  uid: string,
  company: CompanyProfile,
  docInput: SaveDocumentInput,
  itemsInput: EditableLineItem[],
  existingDocId?: string,
  existingItemIds: string[] = []
): Promise<string> {
  const validItems = itemsInput
    .map((item) => ({
      ...item,
      description: clampStr(item.description, BLUEPRINT_LIMITS.ITEM_DESC_MAX),
      details: clampStr(item.details, BLUEPRINT_LIMITS.ITEM_DETAILS_MAX),
      quantity: Math.max(0.01, Math.min(1000000, Number(item.quantity) || 1)),
      unitPrice: Math.max(0, Math.min(100000000, Number(item.unitPrice) || 0)),
    }))
    .filter((item) => item.description.length > 0);

  if (validItems.length === 0) {
    throw new Error('Add at least one line item with a description.');
  }

  const totals = calculateDocumentTotals(
    validItems,
    docInput.taxRate,
    docInput.discountType,
    docInput.discountValue
  );

  const authorizedEmails =
    company.authorizedEmails && company.authorizedEmails.length > 0
      ? company.authorizedEmails
      : [normalizeEmail(company.ownerEmail)];

  const isCreate = !existingDocId;
  const docRef = existingDocId
    ? doc(db, 'documents', existingDocId)
    : doc(collection(db, 'documents'));
  const targetDocId = docRef.id;
  const path = `documents/${targetDocId}`;

  const today = todayIsoDate();
  const baseFields = {
    clientId: clampStr(docInput.clientId, 128),
    docNumber: clampStr(docInput.docNumber, BLUEPRINT_LIMITS.DOC_NUMBER_MAX) || 'DOC-0001',
    status: docInput.status,
    issueDate: sanitizeIsoDate(docInput.issueDate, today),
    dueDate: sanitizeIsoDate(docInput.dueDate, today),
    currency: sanitizeCurrency(docInput.currency),
    clientName: clampStr(docInput.clientName, BLUEPRINT_LIMITS.NAME_MAX) || 'Client',
    clientEmail: clampStr(docInput.clientEmail, BLUEPRINT_LIMITS.EMAIL_MAX),
    clientPhone: clampStr(docInput.clientPhone, BLUEPRINT_LIMITS.PHONE_MAX),
    clientAddress: clampStr(docInput.clientAddress, BLUEPRINT_LIMITS.CLIENT_ADDRESS_MAX),
    clientTaxId: clampStr(docInput.clientTaxId, BLUEPRINT_LIMITS.TAX_ID_MAX),
    taxRate: Math.max(0, Math.min(100, Number(docInput.taxRate) || 0)),
    discountType: docInput.discountType,
    discountValue: Math.max(0, Number(docInput.discountValue) || 0),
    subtotal: totals.subtotal,
    taxAmount: totals.taxAmount,
    discountAmount: totals.discountAmount,
    total: totals.total,
    notes: clampStr(docInput.notes, BLUEPRINT_LIMITS.NOTES_TERMS_DOC_MAX),
    terms: clampStr(docInput.terms, BLUEPRINT_LIMITS.NOTES_TERMS_DOC_MAX),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);

    if (isCreate) {
      batch.set(docRef, {
        ownerId: uid,
        companyOwnerId: company.ownerId,
        companyId: company.id,
        authorizedEmails,
        docType: docInput.docType,
        convertedInvoiceId: '',
        ...baseFields,
        createdAt: serverTimestamp(),
      });

      if (docInput.docType === 'invoice') {
        batch.update(doc(db, 'companies', company.id), {
          nextInvoiceNumber: Math.min(9999999, company.nextInvoiceNumber + 1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'companies', company.id), {
          nextQuoteNumber: Math.min(9999999, company.nextQuoteNumber + 1),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.update(docRef, baseFields);
    }

    const existingIdSet = new Set(existingItemIds);
    const keptIds = new Set<string>();

    validItems.forEach((item, index) => {
      const isExistingItem = item.id && existingIdSet.has(item.id);
      const itemRef = isExistingItem
        ? doc(db, 'documents', targetDocId, 'items', item.id)
        : doc(collection(db, 'documents', targetDocId, 'items'));

      if (isExistingItem) {
        keptIds.add(item.id);
        batch.update(itemRef, {
          description: item.description,
          details: item.details,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxable: Boolean(item.taxable),
          sortOrder: index,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(itemRef, {
          ownerId: uid,
          companyOwnerId: company.ownerId,
          authorizedEmails,
          documentId: targetDocId,
          description: item.description,
          details: item.details,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxable: Boolean(item.taxable),
          sortOrder: index,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    for (const oldId of existingItemIds) {
      if (!keptIds.has(oldId)) {
        batch.delete(doc(db, 'documents', targetDocId, 'items', oldId));
      }
    }

    await batch.commit();
    return targetDocId;
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateDocumentStatus(
  documentId: string,
  status: DocumentStatus
): Promise<void> {
  const path = `documents/${documentId}`;
  try {
    await updateDoc(doc(db, 'documents', documentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function convertQuoteToInvoice(
  uid: string,
  company: CompanyProfile,
  quote: BillingDocument,
  items: DocumentItem[]
): Promise<string> {
  const newInvoiceRef = doc(collection(db, 'documents'));
  const newInvoiceId = newInvoiceRef.id;
  const path = `documents/${newInvoiceId}`;
  const today = todayIsoDate();
  const due = todayIsoDate(30);
  const nextNumber = formatDocNumber(company.invoicePrefix, company.nextInvoiceNumber);
  const authorizedEmails =
    company.authorizedEmails && company.authorizedEmails.length > 0
      ? company.authorizedEmails
      : [normalizeEmail(company.ownerEmail)];

  try {
    const batch = writeBatch(db);

    batch.set(newInvoiceRef, {
      ownerId: uid,
      companyOwnerId: company.ownerId,
      companyId: company.id,
      authorizedEmails,
      clientId: quote.clientId,
      docType: 'invoice',
      docNumber: nextNumber,
      status: 'draft',
      issueDate: today,
      dueDate: due,
      currency: quote.currency,
      clientName: quote.clientName,
      clientEmail: quote.clientEmail,
      clientPhone: quote.clientPhone,
      clientAddress: quote.clientAddress,
      clientTaxId: quote.clientTaxId,
      taxRate: quote.taxRate,
      discountType: quote.discountType,
      discountValue: quote.discountValue,
      subtotal: quote.subtotal,
      taxAmount: quote.taxAmount,
      discountAmount: quote.discountAmount,
      total: quote.total,
      notes: quote.notes,
      terms: company.paymentTerms || quote.terms,
      convertedInvoiceId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    items.forEach((item, idx) => {
      const itemRef = doc(collection(db, 'documents', newInvoiceId, 'items'));
      batch.set(itemRef, {
        ownerId: uid,
        companyOwnerId: company.ownerId,
        authorizedEmails,
        documentId: newInvoiceId,
        description: item.description,
        details: item.details,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        taxable: item.taxable,
        sortOrder: idx,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.update(doc(db, 'documents', quote.id), {
      status: 'converted',
      convertedInvoiceId: newInvoiceId,
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'companies', company.id), {
      nextInvoiceNumber: Math.min(9999999, company.nextInvoiceNumber + 1),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return newInvoiceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDocumentWithItems(
  uid: string,
  userEmail: string,
  companyOwnerId: string,
  documentId: string
): Promise<void> {
  const path = `documents/${documentId}`;
  try {
    const items = await fetchDocumentItems(uid, userEmail, companyOwnerId, documentId);
    const batch = writeBatch(db);
    for (const item of items) {
      batch.delete(doc(db, 'documents', documentId, 'items', item.id));
    }
    batch.delete(doc(db, 'documents', documentId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
