/**
 * Phase 0 Security TDD Specification Tests for easywrite Firestore Security Rules.
 * Validates the "Dirty Dozen" adversarial payloads against the rule invariants
 * defined in security_spec.md and firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Project Read',
    operation: 'get',
    path: '/projects/proj-1',
    auth: null,
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isSignedIn()',
  },
  {
    id: 2,
    name: 'Cross-User Project Theft',
    operation: 'get',
    path: '/projects/proj-victim',
    auth: { uid: 'attacker-uid', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'existing().ownerId == request.auth.uid',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/projects/proj-unverified',
    auth: { uid: 'user-1', emailVerified: false },
    payload: { id: 'proj-unverified', ownerId: 'user-1', title: 'Draft' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerified()',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/projects/proj-spoof',
    auth: { uid: 'attacker-uid', emailVerified: true },
    payload: { id: 'proj-spoof', ownerId: 'victim-uid', title: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidProject(incoming()) -> data.ownerId == request.auth.uid',
  },
  {
    id: 5,
    name: 'Shadow Field Injection on Create',
    operation: 'create',
    path: '/projects/proj-shadow',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { id: 'proj-shadow', ownerId: 'user-1', title: 'Legit', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.keys().hasOnly([...])',
  },
  {
    id: 6,
    name: 'Owner Reassignment on Update',
    operation: 'update',
    path: '/projects/proj-1',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { ownerId: 'user-2' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().ownerId == existing().ownerId && affectedKeys().hasOnly(...)',
  },
  {
    id: 7,
    name: 'Immutable createdAt Tampering',
    operation: 'update',
    path: '/projects/proj-1',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == existing().createdAt',
  },
  {
    id: 8,
    name: 'Client-Forged updatedAt Timestamp',
    operation: 'update',
    path: '/projects/proj-1',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { title: 'Updated', updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().updatedAt == request.time',
  },
  {
    id: 9,
    name: 'Resource Poisoning via Oversized or Malformed Document ID',
    operation: 'create',
    path: `/projects/${'a'.repeat(150)}`,
    auth: { uid: 'user-1', emailVerified: true },
    payload: { id: 'a'.repeat(150), ownerId: 'user-1', title: 'Bad ID' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(projectId)',
  },
  {
    id: 10,
    name: 'Value Poisoning via Oversized Title or Invalid Tags Type',
    operation: 'update',
    path: '/projects/proj-1',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { title: 'X'.repeat(250), tags: [12345] },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidProject(incoming()) -> size() <= 200 && tags[0] is string',
  },
  {
    id: 11,
    name: 'Orphaned or Foreign Project Activity Creation',
    operation: 'create',
    path: '/activities/act-orphan',
    auth: { uid: 'attacker-uid', emailVerified: true },
    payload: { id: 'act-orphan', ownerId: 'attacker-uid', projectId: 'victim-proj' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(...) && get(...).data.ownerId == request.auth.uid',
  },
  {
    id: 12,
    name: 'User Profile Enumeration & Activity Tampering',
    operation: 'list',
    path: '/users',
    auth: { uid: 'user-1', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'users allow list: if false; activities allow update: if false;',
  },
  {
    id: 13,
    name: 'Orphaned or Foreign Project Chapter Snapshot Creation',
    operation: 'create',
    path: '/chapterSnapshots/snap-orphan',
    auth: { uid: 'attacker-uid', emailVerified: true },
    payload: { id: 'snap-orphan', ownerId: 'attacker-uid', projectId: 'victim-proj', chapterId: 'ch-1' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(...) && get(...).data.ownerId == request.auth.uid',
  },
  {
    id: 14,
    name: 'Immutable Chapter Snapshot Mutation Attempt',
    operation: 'update',
    path: '/chapterSnapshots/snap-1',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { content: 'Tampered historical draft' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'chapterSnapshots allow update: if false;',
  },
  {
    id: 15,
    name: 'Orphaned or Foreign Project ChapterContent Creation',
    operation: 'create',
    path: '/chapterContents/victim-proj__ch-1',
    auth: { uid: 'attacker-uid', emailVerified: true },
    payload: { id: 'victim-proj__ch-1', ownerId: 'attacker-uid', projectId: 'victim-proj', chapterId: 'ch-1', content: 'Injected' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'exists(...) && get(...).data.ownerId == request.auth.uid',
  },
  {
    id: 16,
    name: 'ChapterContent Cross-Project Rebinding on Update',
    operation: 'update',
    path: '/chapterContents/proj-1__ch-1',
    auth: { uid: 'user-1', emailVerified: true },
    payload: { projectId: 'proj-other', chapterId: 'ch-other', content: 'Rebound' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().projectId == existing().projectId && affectedKeys().hasOnly(...)',
  },
];
