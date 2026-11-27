import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

const app = initializeApp();

const db = getFirestore(app, 'ai-studio-2e30a2dd-fca1-425c-bc7b-1e2e0430e556');
const anthropicApiKey = defineSecret('ANTHROPIC_API_KEY');
const maxPromptLength = 4000;
const requestsPerMinute = 10;
const rateWindowMs = 60_000;

interface ClaudeTextBlock {
  type: 'text';
  text: string;
}

function extractText(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null || !('content' in payload)) {
    throw new HttpsError('internal', 'Claude returned an unexpected response.');
  }

  const content = (payload as { content: unknown }).content;
  if (!Array.isArray(content)) {
    throw new HttpsError('internal', 'Claude returned an unexpected response.');
  }

  const text = content
    .filter(
      (block): block is ClaudeTextBlock =>
        typeof block === 'object' &&
        block !== null &&
        'type' in block &&
        block.type === 'text' &&
        'text' in block &&
        typeof block.text === 'string'
    )
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!text) {
    throw new HttpsError('internal', 'Claude returned an empty draft.');
  }
  return text;
}

async function consumeRateLimit(uid: string): Promise<void> {
  const now = Date.now();
  const usageRef = db.collection('_claudeUsage').doc(uid);
  const allowed = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(usageRef);
    const windowStartedAt = snapshot.get('windowStartedAt');
    const count = snapshot.get('count');

    if (
      typeof windowStartedAt !== 'number' ||
      typeof count !== 'number' ||
      now < windowStartedAt ||
      now - windowStartedAt >= rateWindowMs
    ) {
      transaction.set(usageRef, { windowStartedAt: now, count: 1 });
      return true;
    }

    if (count >= requestsPerMinute) return false;
    transaction.update(usageRef, { count: count + 1 });
    return true;
  });

  if (!allowed) {
    throw new HttpsError('resource-exhausted', 'You have reached the Claude request limit. Try again in a minute.');
  }
}

export const draftWithClaude = onCall(
  {
    region: 'us-central1',
    secrets: [anthropicApiKey],
    timeoutSeconds: 60,
  },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in to use the Claude assistant.');
    }
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError('permission-denied', 'Verify your email address to use the Claude assistant.');
    }

    const rawPrompt =
      typeof request.data?.prompt === 'string' ? request.data.prompt.trim() : '';
    if (!rawPrompt) {
      throw new HttpsError('invalid-argument', 'Enter a prompt for Claude.');
    }
    if (rawPrompt.length > maxPromptLength) {
      throw new HttpsError('invalid-argument', `Prompts must be ${maxPromptLength} characters or fewer.`);
    }

    await consumeRateLimit(request.auth.uid);

    let response: Response;
    try {
      response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'anthropic-version': '2023-06-01',
          'x-api-key': anthropicApiKey.value(),
        },
        body: JSON.stringify({
          model: 'claude-sonnet-5-5',
          max_tokens: 1200,
          system:
            'You are Vellum’s invoice and quotation writing assistant. Draft clear, professional business text based only on the user’s prompt. Do not invent prices, taxes, dates, payment terms, company details, or client details; mark missing facts with square-bracket placeholders. Do not claim to provide legal or tax advice. Return only the draft text.',
          messages: [{ role: 'user', content: rawPrompt }],
        }),
      });
    } catch (error) {
      logger.error('Could not reach the Claude API.', error);
      throw new HttpsError('unavailable', 'Could not reach Claude. Please try again.');
    }

    if (!response.ok) {
      logger.error('Claude API returned an unsuccessful status.', { status: response.status });
      if (response.status === 429) {
        throw new HttpsError('resource-exhausted', 'Claude is temporarily rate-limited. Please try again shortly.');
      }
      if (response.status === 401 || response.status === 403) {
        throw new HttpsError('failed-precondition', 'The Claude API key is invalid or does not have access.');
      }
      if (response.status >= 500) {
        throw new HttpsError('unavailable', 'Claude is temporarily unavailable. Please try again.');
      }
      throw new HttpsError('failed-precondition', 'Claude could not process this request. Check the function configuration.');
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (error) {
      logger.error('Claude API returned invalid JSON.', error);
      throw new HttpsError('internal', 'Claude returned an invalid response.');
    }

    return { text: extractText(payload) };
  }
);
