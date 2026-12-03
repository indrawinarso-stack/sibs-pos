# Firestore Security Specification — Sistem Kasir SIBS Mart

## 1. Data Invariants
1. **Store Root**: `/stores/{storeId}` can only be created or modified by the verified store owner (`amanstore231@gmail.com`). `ownerUid`, `ownerEmail`, and `createdAt` are immutable after creation. Cashier terminal lock credentials are stored only as a salted SHA-256 digest (`cashierPassSalt`, `cashierPassHash`), never plaintext.
2. **Master Gate & Multi-Device Access**: Products, held carts, transactions, and stock logs under `/stores/{storeId}` require the caller to be email-verified (`email_verified == true`) and listed in the parent store's `staffEmails` (or be the verified store owner).
3. **No Orphaned Writes**: Every subcollection write validates `exists(/stores/{storeId})` and `isValidId()` on both `storeId` and the document ID.
4. **Strict Payload Keys & Bounds**: Every create and update invokes `isValid[Entity](incoming())` checking required keys, `hasOnly` allowed keys (including `itemCode` on `Product`), numeric bounds (`>= 0`), enum values, and string `.size()` limits.
5. **Server Timestamps**: `createdAt` and `updatedAt` must equal `request.time`.
6. **Query Enforcement Without `get()` in `allow list`**: Every `allow list` rule evaluates `resource.data.staffEmails` (or verified owner email) directly without `get()`/`exists()` calls.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write**: `request.auth == null` on `/stores/sibs-mart-main/products`.
2. **Unverified email**: `request.auth.token.email_verified == false` claiming `amanstore231@gmail.com`.
3. **Shadow field on product create**: Adding `{ isAdmin: true }` to a product payload.
4. **Oversized document ID**: Creating `/stores/sibs-mart-main/products/${'a'.repeat(200)}`.
5. **Invalid document ID characters**: Creating product with ID `prod/../../etc`.
6. **Negative stock / negative price**: Creating product with `stock: -5` or `sellPrice: -1000`.
7. **Invalid category enum**: Creating product with `category: "Elektronik"`.
8. **Spoofed timestamp**: Creating product with client timestamp instead of `request.time`.
9. **Cashier email spoofing on transaction**: Creating transaction with `cashierEmail: "other@gmail.com"` while signed in as `kasir@gmail.com`.
10. **Immutable field tampering on update**: Updating `createdAt` or `ownerUid` on `/stores/sibs-mart-main`.
11. **Non-admin staff modifying `staffEmails` or cashier lock hash**: Staff member attempting to modify `staffEmails` or `cashierPassHash` on `/stores/sibs-mart-main`.
12. **Blanket list query by non-member**: Signed-in user outside `staffEmails` running `list` on `/stores/sibs-mart-main/products`.
