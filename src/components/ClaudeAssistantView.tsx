import { useState, type FormEvent } from 'react';
import { httpsCallable } from 'firebase/functions';
import { AlertCircle, LoaderCircle, Sparkles } from 'lucide-react';
import { functions } from '../lib/firebase';

interface DraftRequest {
  prompt: string;
}

interface DraftResponse {
  text: string;
}

const draftWithClaude = httpsCallable<DraftRequest, DraftResponse>(
  functions,
  'draftWithClaude'
);

export function ClaudeAssistantView() {
  const [prompt, setPrompt] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedPrompt = prompt.trim();
    if (!cleanedPrompt || loading) return;

    setLoading(true);
    setError('');

    try {
      const result = await draftWithClaude({ prompt: cleanedPrompt });
      setDraft(result.data.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Claude could not create a draft. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div>
        <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          Claude writing assistant
        </div>
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900">
          Start with a prompt. Refine the wording.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Draft clear invoice and quotation text. Claude only receives the prompt you enter here;
          Vellum does not automatically include your company, client, or document data. API usage
          is billed through your Anthropic account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <label htmlFor="claude-prompt" className="block text-sm font-medium text-slate-800">
          What would you like Claude to draft?
        </label>
        <textarea
          id="claude-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          maxLength={4000}
          rows={6}
          placeholder="For example: Write three concise quotation line items for a small business website redesign. Do not add prices."
          className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">{prompt.length}/4000 characters</p>
          <button
            type="submit"
            disabled={!prompt.trim() || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Drafting...' : 'Create draft'}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {draft && (
        <section aria-live="polite" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h3 className="text-sm font-semibold text-slate-900">Your draft</h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{draft}</p>
          <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
            Review the draft for accuracy before using it in a document.
          </p>
        </section>
      )}
    </section>
  );
}
