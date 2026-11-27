import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from 'firebase/auth';
import {
  Building2,
  ChevronDown,
  FileCheck2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  Plus,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { BrandingStudio } from './components/BrandingStudio';
import { ClaudeAssistantView } from './components/ClaudeAssistantView';
import { ClientsView } from './components/ClientsView';
import { CompanyMark } from './components/CompanyMark';
import { CompanyOnboardingModal } from './components/CompanyOnboardingModal';
import { CompanyProfileEditor } from './components/CompanyProfileEditor';
import { DocumentEditorView } from './components/DocumentEditorView';
import { DocumentListView } from './components/DocumentListView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { TeamAccessView } from './components/TeamAccessView';
import { auth } from './lib/firebase';
import {
  subscribeClients,
  subscribeCompanies,
  subscribeCompanyMembers,
  subscribeDocuments,
} from './services/firestoreService';
import type {
  BillingDocument,
  ClientRecord,
  CompanyMember,
  CompanyProfile,
  DocType,
} from './types/billing';

type NavTab = 'overview' | 'invoices' | 'quotes' | 'clients' | 'team' | 'company' | 'branding' | 'assistant';

interface EditorState {
  docType: DocType;
  existingDoc: BillingDocument | null;
  prefillClient: ClientRecord | null;
}

function AppShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [companies, setCompanies] = useState<CompanyProfile[]>([]);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [activeCompanyId, setActiveCompanyId] = useState<string>('');
  const [showNewCompanyModal, setShowNewCompanyModal] = useState(false);
  const [companyMenuOpen, setCompanyMenuOpen] = useState(false);

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [documents, setDocuments] = useState<BillingDocument[]>([]);
  const [members, setMembers] = useState<CompanyMember[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [editorState, setEditorState] = useState<EditorState | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCompanies([]);
        setCompaniesLoaded(false);
        setActiveCompanyId('');
        setClients([]);
        setDocuments([]);
        setMembers([]);
        setEditorState(null);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.email) return;
    setCompaniesLoaded(false);
    const unsub = subscribeCompanies(user.uid, user.email, user.emailVerified, (list) => {
      setCompanies(list);
      setCompaniesLoaded(true);
      setActiveCompanyId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id || '';
      });
    });
    return unsub;
  }, [authReady, user]);

  const activeCompany = useMemo(
    () => companies.find((c) => c.id === activeCompanyId) || companies[0] || null,
    [companies, activeCompanyId]
  );

  useEffect(() => {
    if (!authReady || !user || !user.email || !activeCompany) {
      setClients([]);
      setDocuments([]);
      setMembers([]);
      return;
    }
    const unsubClients = subscribeClients(user.uid, user.email, activeCompany, setClients);
    const unsubDocs = subscribeDocuments(user.uid, user.email, activeCompany, setDocuments);
    const unsubMembers =
      activeCompany.ownerId === user.uid
        ? subscribeCompanyMembers(user.uid, activeCompany.id, setMembers)
        : (() => {
            setMembers([]);
            return () => {};
          })();
    return () => {
      unsubClients();
      unsubDocs();
      unsubMembers();
    };
  }, [authReady, user, activeCompany]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!user.email) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Account Email Required
          </h2>
          <p className="text-sm text-slate-600">
            Please sign in with an account that has an email address to access your company workspace.
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Return to Sign In
          </button>
        </div>
      </div>
    );
  }

  if (!companiesLoaded) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="space-y-3 text-center">
          <div className="w-8 h-8 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (companies.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F9FA]">
        <CompanyOnboardingModal
          uid={user.uid}
          userEmail={user.email}
          isFirstCompany
          onCreated={(newId) => setActiveCompanyId(newId)}
        />
      </div>
    );
  }

  const openNewDocument = (docType: DocType, prefillClient: ClientRecord | null = null) => {
    setEditorState({ docType, existingDoc: null, prefillClient });
    setActiveTab(docType === 'invoice' ? 'invoices' : 'quotes');
    setMobileMenuOpen(false);
  };

  const openExistingDocument = (docItem: BillingDocument) => {
    setEditorState({
      docType: docItem.docType,
      existingDoc: docItem,
      prefillClient: null,
    });
    setActiveTab(docItem.docType === 'invoice' ? 'invoices' : 'quotes');
    setMobileMenuOpen(false);
  };

  const handleConvertedToInvoice = (newInvoiceId: string) => {
    const found = documents.find((d) => d.id === newInvoiceId) || null;
    setActiveTab('invoices');
    if (found) {
      setEditorState({ docType: 'invoice', existingDoc: found, prefillClient: null });
    } else {
      setEditorState(null);
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'invoices', label: 'Invoices', icon: FileText },
    { id: 'quotes', label: 'Quotations', icon: FileCheck2 },
    { id: 'clients', label: 'Clients', icon: Users },
    { id: 'team', label: 'Team & Access', icon: UserPlus },
    { id: 'company', label: 'Company Profile', icon: Building2 },
    { id: 'branding', label: 'Branding Studio', icon: Palette },
    { id: 'assistant', label: 'Claude Assistant', icon: Sparkles },
  ];

  const pageTitleMap: Record<NavTab, string> = {
    overview: 'Overview',
    invoices: 'Invoices',
    quotes: 'Quotations',
    clients: 'Clients',
    team: 'Team & Invoice Controllers',
    company: 'Company Profile Settings',
    branding: 'Custom Branding Studio',
    assistant: 'Claude Assistant',
  };

  const breadcrumbSuffix = editorState
    ? `${editorState.existingDoc ? editorState.existingDoc.docNumber : `New ${editorState.docType === 'invoice' ? 'Invoice' : 'Quotation'}`}`
    : pageTitleMap[activeTab];

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (256px) */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-150 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Wordmark */}
          <div className="flex items-center justify-between">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              Vellum
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Active Company Profile Switcher */}
          {activeCompany && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setCompanyMenuOpen((v) => !v)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200/90 rounded-lg flex items-center justify-between gap-2 hover:bg-slate-100/80 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CompanyMark
                    name={activeCompany.name}
                    logoDataUrl={activeCompany.logoDataUrl}
                    logoPreset={activeCompany.logoPreset}
                    primaryColor={activeCompany.branding.primaryColor}
                    accentColor={activeCompany.branding.accentColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {activeCompany.name}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {activeCompany.currency}
                    </p>
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {companyMenuOpen && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-md z-30 py-1">
                  {companies.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveCompanyId(c.id);
                        setEditorState(null);
                        setCompanyMenuOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center gap-2.5 hover:bg-slate-50 cursor-pointer ${
                        c.id === activeCompany.id ? 'font-semibold text-slate-900 bg-slate-50' : 'text-slate-700'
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
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyMenuOpen(false);
                      setShowNewCompanyModal(true);
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New Company Profile
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Navigation */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setEditorState(null);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account Footer */}
        <div className="p-4 border-t border-slate-200 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">
              {user.displayName || 'Workspace User'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            title="Sign out"
            className="p-2 text-slate-400 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-6 lg:px-8 py-4 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 truncate hidden sm:inline">
                {activeCompany?.name}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {breadcrumbSuffix}
              </h1>
            </div>
          </div>

          {!editorState && (
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openNewDocument('quote')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                New Quotation
              </button>
              <button
                type="button"
                onClick={() => openNewDocument('invoice')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                New Invoice
              </button>
            </div>
          )}
        </header>

        {/* Active Viewport */}
        <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {!user.emailVerified && (
            <div className="no-print mb-6 bg-amber-50/70 border border-amber-200 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
              <span>
                Verify <span className="font-mono font-medium">{user.email}</span> to also receive shared team access to other companies.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sendEmailVerification(user)
                      .then(() => setVerificationSent(true))
                      .catch(() => {});
                  }}
                  className="px-3 py-1.5 font-medium bg-white border border-amber-300 rounded-md hover:bg-amber-50 cursor-pointer"
                >
                  {verificationSent ? 'Verification Sent' : 'Resend Verification Email'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await user.reload();
                    if (auth.currentUser) {
                      setUser({ ...auth.currentUser });
                    }
                  }}
                  className="px-3 py-1.5 font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Refresh Status
                </button>
              </div>
            </div>
          )}
          {activeCompany && editorState ? (
            <DocumentEditorView
              uid={user.uid}
              userEmail={user.email || ''}
              company={activeCompany}
              clients={clients}
              docType={editorState.docType}
              existingDoc={editorState.existingDoc}
              prefillClient={editorState.prefillClient}
              onBack={() => setEditorState(null)}
              onSaved={(savedId) => {
                const updated = documents.find((d) => d.id === savedId);
                if (updated) {
                  setEditorState((prev) =>
                    prev ? { ...prev, existingDoc: updated } : null
                  );
                } else {
                  setEditorState(null);
                }
              }}
              onConvertedToInvoice={handleConvertedToInvoice}
            />
          ) : activeCompany && activeTab === 'overview' ? (
            <OverviewView
              uid={user.uid}
              userEmail={user.email || ''}
              company={activeCompany}
              documents={documents}
              clients={clients}
              onCreateDocument={(t) => openNewDocument(t)}
              onEditDocument={openExistingDocument}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          ) : activeCompany && activeTab === 'invoices' ? (
            <DocumentListView
              uid={user.uid}
              userEmail={user.email || ''}
              company={activeCompany}
              docType="invoice"
              documents={documents}
              onCreateNew={() => openNewDocument('invoice')}
              onEditDocument={openExistingDocument}
              onConvertedToInvoice={handleConvertedToInvoice}
            />
          ) : activeCompany && activeTab === 'quotes' ? (
            <DocumentListView
              uid={user.uid}
              userEmail={user.email || ''}
              company={activeCompany}
              docType="quote"
              documents={documents}
              onCreateNew={() => openNewDocument('quote')}
              onEditDocument={openExistingDocument}
              onConvertedToInvoice={handleConvertedToInvoice}
            />
          ) : activeCompany && activeTab === 'clients' ? (
            <ClientsView
              uid={user.uid}
              company={activeCompany}
              clients={clients}
              onStartDocumentForClient={(client, type) => openNewDocument(type, client)}
            />
          ) : activeCompany && activeTab === 'team' ? (
            <TeamAccessView
              uid={user.uid}
              userEmail={user.email || ''}
              company={activeCompany}
              members={members}
            />
          ) : activeCompany && activeTab === 'company' ? (
            <CompanyProfileEditor
              uid={user.uid}
              companies={companies}
              activeCompany={activeCompany}
              onSelectCompany={(id) => setActiveCompanyId(id)}
              onCreateNewProfile={() => setShowNewCompanyModal(true)}
              onManageTeam={() => setActiveTab('team')}
            />
          ) : activeCompany && activeTab === 'branding' ? (
            <BrandingStudio uid={user.uid} company={activeCompany} />
          ) : activeCompany && activeTab === 'assistant' ? (
            <ClaudeAssistantView />
          ) : null}
        </main>
      </div>

      {showNewCompanyModal && (
        <CompanyOnboardingModal
          uid={user.uid}
          userEmail={user.email || ''}
          isFirstCompany={false}
          onCreated={(newId) => {
            setActiveCompanyId(newId);
            setShowNewCompanyModal(false);
          }}
          onClose={() => setShowNewCompanyModal(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
