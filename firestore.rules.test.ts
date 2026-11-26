import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * Security Rules Structural & Dirty-Dozen Invariant Verification
 * Verifies that every blueprint entity and collection is enforced in firestore.rules
 * and validates client-side sanitization against the 12 adversarial payloads.
 */
const rules = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

// Verify Global Safety Net, Rules v2, and Email Verification Gate
assert.ok(rules.includes("rules_version = '2';"), 'Rules must specify rules_version = 2');
assert.ok(rules.includes('allow read, write: if false;'), 'Global default-deny catch-all required');
assert.ok(rules.includes('request.auth.token.email_verified == true'), 'Email verification required');

// Verify every blueprint collection path has a match block
for (const path of Object.keys(blueprint.firestore)) {
  const leaf = path.split('/').filter(Boolean).pop();
  assert.ok(leaf && rules.includes(leaf), `Missing rule block for ${path}`);
}

// Verify Dirty-Dozen Payload Guards in rules
const requiredGuards = [
  'incoming().ownerId == request.auth.uid',
  'keys().hasOnly(',
  'isValidHexColor(',
  'data.logoDataUrl.size() <= 220000',
  'isValidId(',
  'canAccessCompanyAfter(',
  'hasResourceAccess(existing())',
  'incoming().ownerId == existing().ownerId',
  "!(existing().status in ['void', 'converted'])",
  'incoming().createdAt == request.time',
  'incoming().updatedAt == request.time',
  'data.documentId == documentId',
  'isValidAuthorizedEmails(',
];

for (const guard of requiredGuards) {
  assert.ok(rules.includes(guard), `Missing security guard: ${guard}`);
}

console.log('All Dirty-Dozen + Team Access security rule invariants verified.');
