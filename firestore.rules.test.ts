/**
 * Phase 0 Security Rules Verification Spec ("Dirty Dozen" Payload Assertions)
 * Verifies data invariants and schema boundaries declared in firebase-blueprint.json.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  payload: Record<string, unknown>;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Identity Spoofing: create article with mismatched authorId',
    collection: '/articles/art_spoof',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { authorId: 'victim_uid', title: 'Spoofed Headline' },
  },
  {
    id: 'DD-02',
    description: 'Shadow Update: inject ghost field isVerified during article update',
    collection: '/articles/art_1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { title: 'Updated', isVerified: true },
  },
  {
    id: 'DD-03',
    description: 'Unverified Email Write: email_verified=false creating article',
    collection: '/articles/art_unverified',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { title: 'Unverified Post', status: 'published' },
  },
  {
    id: 'DD-04',
    description: 'Email Spoofing Admin Bypass: admin email with email_verified=false',
    collection: '/articles/art_1',
    operation: 'delete',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { tokenEmail: 's.dadir2015@gmail.com', emailVerified: false },
  },
  {
    id: 'DD-05',
    description: 'Draft Scraping List Query: unauthenticated list without status==published',
    collection: '/articles',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { where: [] },
  },
  {
    id: 'DD-06',
    description: 'ID Poisoning: oversized 1500-char document ID',
    collection: `/articles/${'a'.repeat(1500)}`,
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { title: 'Poison ID' },
  },
  {
    id: 'DD-07',
    description: 'Orphan Comment Create: parent article does not exist',
    collection: '/articles/missing_parent/comments/c_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { articleId: 'missing_parent', body: 'Orphan comment' },
  },
  {
    id: 'DD-08',
    description: 'Non-Atomic Like Inflation: jumping likesCount by +500 directly',
    collection: '/articles/art_1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { likesCount: 500 },
  },
  {
    id: 'DD-09',
    description: 'Immortal Field Tampering: modifying createdAt after creation',
    collection: '/articles/art_1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-10',
    description: 'Self-Assigned Admin Role: creating user profile with role=admin',
    collection: '/users/attacker_uid',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', role: 'admin' },
  },
  {
    id: 'DD-11',
    description: 'Cross-User Bookmark Theft: reading another user bookmarks',
    collection: '/users/victim_uid/bookmarks/art_1',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { requesterUid: 'attacker_uid' },
  },
  {
    id: 'DD-12',
    description: 'Client Timestamp Forgery: backdated createdAt != request.time',
    collection: '/articles/art_backdate',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    payload: { createdAt: '2022-05-01T00:00:00Z' },
  },
];
