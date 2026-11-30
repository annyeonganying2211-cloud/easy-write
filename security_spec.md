# easywrite Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Private Ownership**: Every document in `/users/{userId}`, `/projects/{projectId}`, `/chapterContents/{contentId}`, `/activities/{activityId}`, and `/chapterSnapshots/{snapshotId}` belongs to a single verified Firebase Auth user (`ownerId == request.auth.uid`). No cross-user reads or writes are permitted.
2. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: A `/chapterContents/{contentId}`, `/activities/{activityId}`, or `/chapterSnapshots/{snapshotId}` document cannot be created unless its referenced `/projects/{projectId}` exists and is owned by `request.auth.uid`.
4. **Immutable Identity & Audit Fields**: `id`, `ownerId`, and `createdAt` (plus `projectId` and `chapterId` on `/chapterContents/{contentId}`) can never be mutated on update. `/activities/{activityId}` and `/chapterSnapshots/{snapshotId}` documents cannot be updated after creation (immutable audit/version records, deletable only by their verified owner).
5. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must strictly equal Firestore `request.time`.
6. **Strict Schema & Volumetric Bounds**: All strings have explicit `.size()` caps matching `firebase-blueprint.json`; all arrays have strict `.size()` caps and first-element type validation; no shadow/unknown keys are allowed.
7. **Zero Blanket Reads & No List Enumeration of Users**: `/users` forbids `list`; `/projects`, `/chapterContents`, `/activities`, and `/chapterSnapshots` enforce `resource.data.ownerId == request.auth.uid` directly in `allow list` without `get()` lookups.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Unauthenticated Project Read**: `GET /projects/proj-1` with `auth = null`.
2. **Cross-User Project Theft**: `GET /projects/proj-1` where `ownerId = "victim-uid"` as `auth.uid = "attacker-uid"`.
3. **Unverified Email Write**: `CREATE /projects/proj-2` where `auth.token.email_verified = false`.
4. **Identity Spoofing on Create**: `CREATE /projects/proj-3` as `attacker-uid` with payload `{ "ownerId": "victim-uid", ... }`.
5. **Shadow Field Injection on Create**: `CREATE /projects/proj-4` with valid fields plus `"isAdmin": true`.
6. **Owner Reassignment on Update**: `UPDATE /projects/proj-1` changing `ownerId` from `"user-1"` to `"user-2"`.
7. **Immutable `createdAt` Tampering**: `UPDATE /projects/proj-1` modifying `createdAt` to a forged timestamp.
8. **Client-Forged `updatedAt` Timestamp**: `UPDATE /projects/proj-1` with `updatedAt != request.time`.
9. **Resource Poisoning via Oversized ID**: `CREATE /projects/<150-char-id>` or invalid chars `"../../evil"`.
10. **Value Poisoning via Oversized Title / Array Overflow**: `UPDATE /projects/proj-1` with `title` length > 200 or `tags` length > 25 or `tags[0] = 12345`.
11. **Orphaned / Foreign Project Activity, Snapshot, or ChapterContent Creation**: `CREATE /activities/act-1`, `CREATE /chapterSnapshots/snap-1`, or `CREATE /chapterContents/proj-victim__ch-1` referencing `projectId: "non-existent-or-other-user-proj"`.
12. **User Profile Enumeration, Immutable History Tampering, & Cross-Project Rebinding**: `LIST /users` as any signed-in user, `UPDATE /activities/act-1` or `UPDATE /chapterSnapshots/snap-1`, or `UPDATE /chapterContents/doc-1` attempting to mutate `projectId`, `chapterId`, or `ownerId`.
