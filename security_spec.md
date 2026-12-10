# FirstHundred Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **User PII Isolation**: `/users/{userId}` contains `email` and preferences. Only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, or `update` their document. `list` and `delete` are denied.
2. **Account Type Integrity**: `accountType` (`builder` or `investor`) is set once on creation and is immutable thereafter to prevent cross-role privilege changes.
3. **Startup Ownership & Public Read Gate**: Only the verified owner (`ownerId == request.auth.uid`) can create, update, or delete `/startups/{startupId}`. Other signed-in users can only `get` or `list` startups where `resource.data.isPublic == true`.
4. **Connection Participant Isolation & Terminal State Locking**: Only users listed in `participantIds` (bounded to size 2) can read/list a connection. Only `toUserId` can accept/decline a `pending` connection. Once `status` reaches `accepted` or `declined`, it is terminal and immutable.
5. **Master Gate on Messages**: `/connections/{connectionId}/messages/{messageId}` performs a `get()` on the parent `/connections/{connectionId}` document and requires the caller to be in `participantIds` (and requires `status == 'accepted'` to create messages).
6. **Temporal & Structural Integrity**: All `createdAt`/`updatedAt` timestamps must match `request.time`. All document IDs must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` characters. Every string and list has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **PII Snooping**: User B attempts `get('/users/userA')`.
2. **User Directory Scraping**: User B attempts `list('/users')`.
3. **Shadow Field Injection on User**: User A attempts to create `/users/userA` with extra ghost field `isAdmin: true`.
4. **Account Type Escalation**: User A attempts to update `/users/userA` changing `accountType` from `builder` to `investor`.
5. **Startup Owner Spoofing**: User B attempts to create `/startups/s1` with `ownerId: 'userA'`.
6. **Private Startup Leak**: User B attempts `get('/startups/private1')` where `isPublic == false`.
7. **Unverified Email Write**: Unverified user (`email_verified: false`) attempts to create a startup.
8. **Timestamp Forgery**: User A attempts to create `/startups/s1` with a backdated `createdAt` instead of `serverTimestamp()`.
9. **ID Poisoning**: User A attempts to write `/startups/a...200chars` or `/startups/bad$id!`.
10. **Connection Terminal State Tampering**: User A attempts to update an already `declined` connection back to `accepted`.
11. **Message Injection on Pending Connection**: User A attempts to create a message under `/connections/pendingConn/messages/m1`.
12. **Third-Party Chat Snooping**: User C (not in `participantIds`) attempts to read or list `/connections/connAB/messages`.
