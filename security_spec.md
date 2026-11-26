# Security Specification & Threat Model

## 1. Data Invariants
1. Every document in `/companies/{companyId}`, `/clients/{clientId}`, `/documents/{documentId}`, and `/documents/{documentId}/items/{itemId}` MUST carry an `ownerId` matching `request.auth.uid`.
2. Users MUST have `request.auth != null` and `request.auth.token.email_verified == true` for all reads and writes.
3. `ownerId`, `createdAt`, `companyId` (on clients and documents), `docType` (on documents), and `documentId` (on items) are immutable after creation.
4. `clients` and `documents` cannot be created unless the referenced `/companies/{companyId}` exists and is owned by `request.auth.uid`.
5. `items` cannot be created, read, updated, or deleted unless the parent `/documents/{documentId}` exists (or is created in the same batch via `existsAfter` / `getAfter`) and is owned by `request.auth.uid`.
6. Terminal state locking: Documents with `status == 'void'` or `status == 'converted'` cannot be updated or have their line items modified.
7. All `createdAt` fields on creation and `updatedAt` fields on creation/update MUST equal `request.time`.
8. Every string, number, map, and document ID variable is strictly length-bounded and pattern-validated to prevent resource poisoning and shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Company)**: Create `/companies/c1` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`. -> `PERMISSION_DENIED`.
2. **Unverified Email Bypass**: Create `/companies/c1` with valid payload when `request.auth.token.email_verified == false`. -> `PERMISSION_DENIED`.
3. **Shadow Field Injection (Company)**: Create `/companies/c1` including an extra key `isAdmin: true`. -> `PERMISSION_DENIED`.
4. **Branding Hex Injection**: Update `/companies/c1` with `branding.primaryColor: "red; background:url(...)"` instead of `^#[0-9A-Fa-f]{6}$`. -> `PERMISSION_DENIED`.
5. **Logo Payload Overflow**: Update `/companies/c1` with `logoDataUrl` > 220,000 characters. -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Create `/companies/` with document ID `id_with_$pecial_chars_or_1KB_string`. -> `PERMISSION_DENIED`.
7. **Orphaned Client Record**: Create `/clients/cl1` referencing a `companyId` owned by another user or non-existent. -> `PERMISSION_DENIED`.
8. **Cross-Tenant List Scraping**: Query `/documents` without constraining `ownerId == request.auth.uid`. -> `PERMISSION_DENIED`.
9. **Immutable Ownership Hijack**: Update `/documents/d1` changing `ownerId` or `companyId` or `docType`. -> `PERMISSION_DENIED`.
10. **Terminal State Tampering**: Update `/documents/d1` after `status` has reached `'void'` or `'converted'`. -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Create `/documents/d1` with a backdated `createdAt` or `updatedAt` != `request.time`. -> `PERMISSION_DENIED`.
12. **Line Item Parent Escape**: Create `/documents/d1/items/i1` where `data.documentId != 'd1'` or parent `/documents/d1` belongs to another user. -> `PERMISSION_DENIED`.
