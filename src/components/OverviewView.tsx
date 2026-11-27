import React, { useMemo, useState } from 'react';
import { ArrowRight, Download, FilePlus2, Palette, Settings2, UserPlus } from 'lucide-react';
import { generateDocumentPdf } from '../lib/pdfGenerator';
import { fetchDocumentItems } from '../services/firestoreService';
import {
  formatMoney,
  STATUS_DISPLAY,
  type BillingDocument,
  type ClientRecord,
  type CompanyProfile,
  type DocType,
} from '../types/billing';
import { CompanyMark } from './CompanyMark';

interface OverviewViewProps {
  uid: string;
  userEmail: string;
  company: CompanyProfile;
  documents: BillingDocument[];
  clients: ClientRecord[];
  onCreateDocument: (type: DocType) => void;
  onEditDocument: (doc: BillingDocument) => void;
  onNavigate: (tab: 'company' | 'branding' | 'invoices' | 'quotes' | 'clients' | 'team') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  uid,
  userEmail,
  company,
  documents,
  clients,
  onCreateDocument,
  onEditDocument,
  onNavigate,
}) => {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const metrics = useMemo(() => {
    let outstanding = 0;
    let paid = 0;
    let openQuotes = 0;
    let openQuoteCount = 0;

    for (const d of documents) {
      if (d.docType === 'invoice') {
        if (d.status === 'paid') {
          paid += d.total;
        } else if (d.status === 'sent' || d.status === 'overdue' || d.status === 'draft') {
          outstanding += d.total;
        }
      } else if (d.docType === 'quote') {
        if (d.status === 'draft' || d.status === 'sent' || d.status === 'accepted') {
          openQuotes += d.total;
          openQuoteCount += 1;
        }
      }
    }

    return { outstanding, paid, openQuotes, openQuoteCount };
  }, [documents]);

  const recentDocs = useMemo(() => documents.slice(0, 6), [documents]);

  const handleQuickPdf = async (docItem: BillingDocument) => {
    setDownloadingId(docItem.id);
    try {
      const items = await fetchDocumentItems(
        uid,
        userEmail,
        docItem.companyOwnerId || company.ownerId,
        docItem.id
      );
      await generateDocumentPdf({
        company,
        docType: docItem.docType,
        docNumber: docItem.docNumber,
        status: docItem.status,
        issueDate: docItem.issueDate,
        dueDate: docItem.dueDate,
        currency: docItem.currency,
        clientName: docItem.clientName,
        clientEmail: docItem.clientEmail,
        clientPhone: docItem.clientPhone,
        clientAddress: docItem.clientAddress,
        clientTaxId: docItem.clientTaxId,
        items,
        taxRate: docItem.taxRate,
        discountType: docItem.discountType,
        discountValue: docItem.discountValue,
        notes: docItem.notes,
        terms: docItem.terms,
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Outstanding Invoices</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(metrics.outstanding, company.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Draft, sent, and overdue balances</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatMoney(metrics.paid, company.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400">Paid invoices across this profile</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Open Quotations</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatMoney(metrics.openQuotes, company.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            {metrics.openQuoteCount} active proposal{metrics.openQuoteCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Saved Clients</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {clients.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="hover:text-slate-700 underline underline-offset-2 cursor-pointer"
            >
              Manage directory
            </button>
          </p>
        </div>
      </div>

      {/* Active Company Identity & Branding Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <CompanyMark
            name={company.name}
            logoDataUrl={company.logoDataUrl}
            logoPreset={company.logoPreset}
            primaryColor={company.branding.primaryColor}
            accentColor={company.branding.accentColor}
            size="lg"
          />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {company.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {[
                company.email,
                company.taxId ? `Tax ID ${company.taxId}` : '',
                `${company.currency} · ${company.defaultTaxRate}% default tax`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <span
                  className="w-3 h-3 rounded-xs border border-slate-200 inline-block"
                  style={{ backgroundColor: company.branding.primaryColor }}
                />
                {company.branding.primaryColor}
              </span>
              <span className="text-slate-300">/</span>
              <span className="capitalize">{company.branding.templateLayout} layout</span>
              <span className="text-slate-300">/</span>
              <span className="capitalize">{company.branding.fontStyle} type</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('team')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Team Access ({(company.authorizedEmails || [company.ownerEmail]).length})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('company')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Settings2 className="w-3.5 h-3.5" />
            Edit Company Details
          </button>
          <button
            type="button"
            onClick={() => onNavigate('branding')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5" />
            Customize Branding
          </button>
        </div>
      </div>

      {/* Recent Documents Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Invoices &amp; Quotations</h3>
            <p className="text-xs text-slate-500">Latest billing activity for {company.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCreateDocument('quote')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Quote
            </button>
            <button
              type="button"
              onClick={() => onCreateDocument('invoice')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              New Invoice
            </button>
          </div>
        </div>

        {recentDocs.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">No documents issued yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Create your first invoice or quotation to generate a branded PDF.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-6">Number</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Issued</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-6 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-sm">
                {recentDocs.map((docItem) => {
                  const st = STATUS_DISPLAY[docItem.status];
                  return (
                    <tr key={docItem.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        <button
                          type="button"
                          onClick={() => onEditDocument(docItem)}
                          className="hover:underline cursor-pointer"
                        >
                          {docItem.docNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 capitalize">
                        {docItem.docType === 'invoice' ? 'Invoice' : 'Quotation'}
                      </td>
                      <td className="py-3 px-4 text-sm font-medium text-slate-900">
                        {docItem.clientName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {docItem.issueDate}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs font-medium ${st.textClass}`}>{st.label}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatMoney(docItem.total, docItem.currency)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          disabled={downloadingId === docItem.id}
                          onClick={() => handleQuickPdf(docItem)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {documents.length > 6 && (
          <div className="px-6 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-end gap-4 text-xs font-medium">
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              All Invoices <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('quotes')}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              All Quotations <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
