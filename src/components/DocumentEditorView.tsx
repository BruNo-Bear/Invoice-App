import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  Download,
  Lock,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { generateDocumentPdf } from '../lib/pdfGenerator';
import {
  convertQuoteToInvoice,
  createClient,
  fetchDocumentItems,
  saveDocumentWithItems,
} from '../services/firestoreService';
import {
  calculateDocumentTotals,
  CURRENCY_OPTIONS,
  formatDocNumber,
  formatMoney,
  todayIsoDate,
  type BillingDocument,
  type ClientRecord,
  type CompanyProfile,
  type DiscountType,
  type DocType,
  type DocumentItem,
  type DocumentStatus,
  type EditableLineItem,
} from '../types/billing';
import { DocumentPreview } from './DocumentPreview';

interface DocumentEditorViewProps {
  uid: string;
  userEmail: string;
  company: CompanyProfile;
  clients: ClientRecord[];
  docType: DocType;
  existingDoc: BillingDocument | null;
  prefillClient?: ClientRecord | null;
  onBack: () => void;
  onSaved: (savedDocId: string) => void;
  onConvertedToInvoice: (newInvoiceId: string) => void;
}

export const DocumentEditorView: React.FC<DocumentEditorViewProps> = ({
  uid,
  userEmail,
  company,
  clients,
  docType,
  existingDoc,
  prefillClient,
  onBack,
  onSaved,
  onConvertedToInvoice,
}) => {
  const isTerminal =
    existingDoc?.status === 'void' || existingDoc?.status === 'converted';

  const [docNumber, setDocNumber] = useState(
    existingDoc?.docNumber ||
      (docType === 'invoice'
        ? formatDocNumber(company.invoicePrefix, company.nextInvoiceNumber)
        : formatDocNumber(company.quotePrefix, company.nextQuoteNumber))
  );
  const [status, setStatus] = useState<DocumentStatus>(existingDoc?.status || 'draft');
  const [issueDate, setIssueDate] = useState(existingDoc?.issueDate || todayIsoDate());
  const [dueDate, setDueDate] = useState(existingDoc?.dueDate || todayIsoDate(30));
  const [currency, setCurrency] = useState(existingDoc?.currency || company.currency);

  const [clientId, setClientId] = useState(
    existingDoc?.clientId || prefillClient?.id || ''
  );
  const [clientName, setClientName] = useState(
    existingDoc?.clientName || prefillClient?.name || ''
  );
  const [clientEmail, setClientEmail] = useState(
    existingDoc?.clientEmail || prefillClient?.email || ''
  );
  const [clientPhone, setClientPhone] = useState(
    existingDoc?.clientPhone || prefillClient?.phone || ''
  );
  const [clientAddress, setClientAddress] = useState(
    existingDoc?.clientAddress || prefillClient?.address || ''
  );
  const [clientTaxId, setClientTaxId] = useState(
    existingDoc?.clientTaxId || prefillClient?.taxId || ''
  );
  const [saveClientToDirectory, setSaveClientToDirectory] = useState(false);

  const [taxRate, setTaxRate] = useState(
    existingDoc ? existingDoc.taxRate : company.defaultTaxRate
  );
  const [discountType, setDiscountType] = useState<DiscountType>(
    existingDoc?.discountType || 'none'
  );
  const [discountValue, setDiscountValue] = useState(existingDoc?.discountValue || 0);
  const [notes, setNotes] = useState(existingDoc?.notes || '');
  const [terms, setTerms] = useState(
    existingDoc?.terms ?? company.paymentTerms
  );

  const [items, setItems] = useState<EditableLineItem[]>([
    { id: '', description: '', details: '', quantity: 1, unitPrice: 0, taxable: true },
  ]);
  const [existingItemIds, setExistingItemIds] = useState<string[]>([]);
  const [loadedItems, setLoadedItems] = useState<DocumentItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(Boolean(existingDoc));

  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!existingDoc) {
      setLoadingItems(false);
      return;
    }
    let cancelled = false;
    setLoadingItems(true);
    fetchDocumentItems(
      uid,
      userEmail,
      existingDoc.companyOwnerId || company.ownerId,
      existingDoc.id
    )
      .then((fetched) => {
        if (cancelled) return;
        setLoadedItems(fetched);
        setExistingItemIds(fetched.map((i) => i.id));
        if (fetched.length > 0) {
          setItems(
            fetched.map((i) => ({
              id: i.id,
              description: i.description,
              details: i.details,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
              taxable: i.taxable,
            }))
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingItems(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, userEmail, company.ownerId, existingDoc]);

  const handleSelectClient = (selectedId: string) => {
    setClientId(selectedId);
    const found = clients.find((c) => c.id === selectedId);
    if (found) {
      setClientName(found.name);
      setClientEmail(found.email);
      setClientPhone(found.phone);
      setClientAddress(found.address);
      setClientTaxId(found.taxId);
      setSaveClientToDirectory(false);
    }
  };

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      { id: '', description: '', details: '', quantity: 1, unitPrice: 0, taxable: true },
    ]);
  };

  const removeLineItem = (idx: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const updateLineItem = (idx: number, patch: Partial<EditableLineItem>) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const totals = calculateDocumentTotals(items, taxRate, discountType, discountValue);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isTerminal) return;
    if (!clientName.trim()) {
      setError('Client name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let resolvedClientId = clientId;
      if (!resolvedClientId && saveClientToDirectory) {
        resolvedClientId = await createClient(uid, company, {
          name: clientName,
          email: clientEmail,
          phone: clientPhone,
          address: clientAddress,
          taxId: clientTaxId,
        });
        setClientId(resolvedClientId);
        setSaveClientToDirectory(false);
      }

      const savedId = await saveDocumentWithItems(
        uid,
        company,
        {
          docType,
          docNumber,
          status,
          issueDate,
          dueDate,
          currency,
          clientId: resolvedClientId,
          clientName,
          clientEmail,
          clientPhone,
          clientAddress,
          clientTaxId,
          taxRate,
          discountType,
          discountValue,
          notes,
          terms,
        },
        items,
        existingDoc?.id,
        existingItemIds
      );

      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
      onSaved(savedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await generateDocumentPdf({
        company,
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
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleConvertToInvoice = async () => {
    if (!existingDoc || existingDoc.docType !== 'quote' || isTerminal) return;
    setConverting(true);
    setError(null);
    try {
      const itemsToCopy: DocumentItem[] =
        loadedItems.length > 0
          ? loadedItems
          : items.map((it, idx) => ({
              id: it.id || `temp-${idx}`,
              ownerId: uid,
              companyOwnerId: company.ownerId,
              authorizedEmails: company.authorizedEmails || [company.ownerEmail],
              documentId: existingDoc.id,
              description: it.description || 'Item',
              details: it.details,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              taxable: it.taxable,
              sortOrder: idx,
            }));
      const newInvoiceId = await convertQuoteToInvoice(
        uid,
        company,
        existingDoc,
        itemsToCopy
      );
      onConvertedToInvoice(newInvoiceId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to convert quotation.');
    } finally {
      setConverting(false);
    }
  };

  const statusOptions: DocumentStatus[] =
    docType === 'invoice'
      ? ['draft', 'sent', 'paid', 'overdue', 'void']
      : ['draft', 'sent', 'accepted', 'declined'];

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-slate-300">/</span>
          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {docNumber}
          </span>
          {isTerminal && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Lock className="w-3.5 h-3.5" />
              Locked ({existingDoc?.status})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {existingDoc && existingDoc.docType === 'quote' && !isTerminal && (
            <button
              type="button"
              onClick={handleConvertToInvoice}
              disabled={converting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              {converting ? 'Converting...' : 'Convert to Invoice'}
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? 'Generating...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* Split Editor & Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSave}
          className="no-print xl:col-span-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
        >
          {/* Metadata */}
          <div className="p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">
              {docType === 'invoice' ? 'Invoice Details' : 'Quotation Details'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Document Number
                </label>
                <input
                  type="text"
                  required
                  disabled={isTerminal}
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  disabled={isTerminal}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as DocumentStatus)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white capitalize focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                >
                  {isTerminal ? (
                    <option value={status}>{status}</option>
                  ) : (
                    statusOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Issue Date</label>
                <input
                  type="date"
                  required
                  disabled={isTerminal}
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {docType === 'invoice' ? 'Due Date' : 'Valid Until'}
                </label>
                <input
                  type="date"
                  required
                  disabled={isTerminal}
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
                <select
                  disabled={isTerminal}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Client */}
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Client Information</h3>
              {clients.length > 0 && !isTerminal && (
                <select
                  value={clientId}
                  onChange={(e) => handleSelectClient(e.target.value)}
                  className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
                >
                  <option value="">Choose saved client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  disabled={isTerminal}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Client or organization name"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  disabled={isTerminal}
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  disabled={isTerminal}
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                <textarea
                  rows={2}
                  disabled={isTerminal}
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Client Tax ID
                </label>
                <input
                  type="text"
                  disabled={isTerminal}
                  value={clientTaxId}
                  onChange={(e) => setClientTaxId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 disabled:bg-slate-50"
                />
              </div>
              {!clientId && !isTerminal && (
                <label className="flex items-center gap-2 text-xs text-slate-600 self-end pb-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveClientToDirectory}
                    onChange={(e) => setSaveClientToDirectory(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-slate-900"
                  />
                  Save client to directory
                </label>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Line Items</h3>
              {!isTerminal && (
                <button
                  type="button"
                  onClick={addLineItem}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item
                </button>
              )}
            </div>

            {loadingItems ? (
              <div className="py-6 text-xs text-slate-400">Loading line items...</div>
            ) : (
              <div className="space-y-4">
                {items.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="p-3.5 bg-slate-50/70 border border-slate-200/80 rounded-lg space-y-3"
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="text"
                        required
                        disabled={isTerminal}
                        value={item.description}
                        onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                        placeholder="Item or service description *"
                        className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                      />
                      {!isTerminal && items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLineItem(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-700 rounded-md cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      disabled={isTerminal}
                      value={item.details}
                      onChange={(e) => updateLineItem(idx, { details: e.target.value })}
                      placeholder="Optional scope or deliverables note"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    />

                    <div className="grid grid-cols-3 gap-3 items-center">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">Qty</label>
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          disabled={isTerminal}
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(idx, { quantity: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-1">Unit Price</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          disabled={isTerminal}
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateLineItem(idx, { unitPrice: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                        />
                      </div>
                      <div className="text-right pt-4">
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatMoney(
                            (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
                            currency
                          )}
                        </span>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isTerminal}
                        checked={item.taxable}
                        onChange={(e) => updateLineItem(idx, { taxable: e.target.checked })}
                        className="w-3.5 h-3.5 rounded border-slate-300"
                      />
                      Taxable item
                    </label>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tax, Discount & Notes */}
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tax Rate (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  disabled={isTerminal}
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Discount</label>
                <select
                  disabled={isTerminal}
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="none">None</option>
                  <option value="percent">Percent (%)</option>
                  <option value="fixed">Fixed ({currency})</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Discount Value
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  disabled={isTerminal || discountType === 'none'}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
              <textarea
                rows={2}
                disabled={isTerminal}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Project summary or thank-you message"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Terms
              </label>
              <textarea
                rows={2}
                disabled={isTerminal}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {/* Save Bar */}
          <div className="px-6 py-4 bg-slate-50/80 rounded-b-xl flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs">
              <span className="text-slate-500 mr-2">Computed Total:</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatMoney(totals.total, currency)}
              </span>
              {error && <p className="mt-1 text-rose-700">{error}</p>}
            </div>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
              {!isTerminal && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : existingDoc
                      ? 'Save Changes'
                      : docType === 'invoice'
                        ? 'Save Invoice'
                        : 'Save Quotation'}
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Live Branded Sheet */}
        <div className="xl:col-span-6 print-only-container">
          <DocumentPreview
            company={company}
            docType={docType}
            docNumber={docNumber}
            status={status}
            issueDate={issueDate}
            dueDate={dueDate}
            currency={currency}
            clientName={clientName}
            clientEmail={clientEmail}
            clientPhone={clientPhone}
            clientAddress={clientAddress}
            clientTaxId={clientTaxId}
            items={items}
            taxRate={taxRate}
            discountType={discountType}
            discountValue={discountValue}
            notes={notes}
            terms={terms}
          />
        </div>
      </div>
    </div>
  );
};
