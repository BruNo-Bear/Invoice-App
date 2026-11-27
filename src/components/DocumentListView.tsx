import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Download,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { generateDocumentPdf } from '../lib/pdfGenerator';
import {
  convertQuoteToInvoice,
  deleteDocumentWithItems,
  fetchDocumentItems,
  updateDocumentStatus,
} from '../services/firestoreService';
import {
  formatMoney,
  STATUS_DISPLAY,
  type BillingDocument,
  type CompanyProfile,
  type DocType,
  type DocumentStatus,
} from '../types/billing';

interface DocumentListViewProps {
  uid: string;
  userEmail: string;
  company: CompanyProfile;
  docType: DocType;
  documents: BillingDocument[];
  onCreateNew: () => void;
  onEditDocument: (doc: BillingDocument) => void;
  onConvertedToInvoice: (newInvoiceId: string) => void;
}

export const DocumentListView: React.FC<DocumentListViewProps> = ({
  uid,
  userEmail,
  company,
  docType,
  documents,
  onCreateNew,
  onEditDocument,
  onConvertedToInvoice,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const typedDocs = useMemo(
    () => documents.filter((d) => d.docType === docType),
    [documents, docType]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return typedDocs.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.docNumber.toLowerCase().includes(q) ||
        d.clientName.toLowerCase().includes(q) ||
        d.clientEmail.toLowerCase().includes(q)
      );
    });
  }, [typedDocs, statusFilter, search]);

  const filterTabs =
    docType === 'invoice'
      ? ['all', 'draft', 'sent', 'paid', 'overdue', 'void']
      : ['all', 'draft', 'sent', 'accepted', 'declined', 'converted'];

  const handleQuickPdf = async (docItem: BillingDocument) => {
    setBusyId(docItem.id);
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
      setBusyId(null);
    }
  };

  const handleQuickConvert = async (quoteDoc: BillingDocument) => {
    setBusyId(quoteDoc.id);
    try {
      const items = await fetchDocumentItems(
        uid,
        userEmail,
        quoteDoc.companyOwnerId || company.ownerId,
        quoteDoc.id
      );
      const newInvId = await convertQuoteToInvoice(uid, company, quoteDoc, items);
      onConvertedToInvoice(newInvId);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickStatus = async (docId: string, nextStatus: DocumentStatus) => {
    setBusyId(docId);
    try {
      await updateDocumentStatus(docId, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (docId: string) => {
    setBusyId(docId);
    try {
      await deleteDocumentWithItems(
        uid,
        userEmail,
        company.ownerId,
        docId
      );
    } finally {
      setBusyId(null);
    }
  };

  const labelPlural = docType === 'invoice' ? 'invoices' : 'quotations';
  const labelSingular = docType === 'invoice' ? 'Invoice' : 'Quotation';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64 sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${labelPlural}...`}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
            {filterTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New {labelSingular}
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
            <FileText className="w-5 h-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-900">
            {typedDocs.length === 0 ? `No ${labelPlural} created yet` : `No matching ${labelPlural}`}
          </h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            {typedDocs.length === 0
              ? `Create your first branded ${labelSingular.toLowerCase()} using ${company.name}'s logo and colors.`
              : 'Try clearing your search or status filter.'}
          </p>
          {typedDocs.length === 0 && (
            <button
              type="button"
              onClick={onCreateNew}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First {labelSingular}
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">Number</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Issued</th>
                  <th className="py-3 px-4">
                    {docType === 'invoice' ? 'Due Date' : 'Valid Until'}
                  </th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 text-sm">
                {filtered.map((docItem) => {
                  const st = STATUS_DISPLAY[docItem.status];
                  const isLocked =
                    docItem.status === 'void' || docItem.status === 'converted';
                  return (
                    <tr
                      key={docItem.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        <button
                          type="button"
                          onClick={() => onEditDocument(docItem)}
                          className="hover:underline cursor-pointer"
                        >
                          {docItem.docNumber}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{docItem.clientName}</p>
                        {docItem.clientEmail && (
                          <p className="text-xs text-slate-500">{docItem.clientEmail}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {docItem.issueDate}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {docItem.dueDate}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-xs font-medium ${st.textClass}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {formatMoney(docItem.total, docItem.currency)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {docType === 'invoice' &&
                            !isLocked &&
                            docItem.status !== 'paid' && (
                              <button
                                type="button"
                                disabled={busyId === docItem.id}
                                onClick={() => handleQuickStatus(docItem.id, 'paid')}
                                className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 rounded-md hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                              >
                                Mark Paid
                              </button>
                            )}
                          {docType === 'quote' && !isLocked && (
                            <button
                              type="button"
                              disabled={busyId === docItem.id}
                              onClick={() => handleQuickConvert(docItem)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 rounded-md hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                              title="Convert to Invoice"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              To Invoice
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === docItem.id}
                            onClick={() => handleQuickPdf(docItem)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                            title="Download PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditDocument(docItem)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                            title="Open & Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === docItem.id}
                            onClick={() => handleDelete(docItem.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-700 rounded-md hover:bg-rose-50 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
