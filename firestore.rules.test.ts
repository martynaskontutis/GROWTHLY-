/**
 * Phase 0 Security Test Specification for FirstHundred Firestore Rules.
 * Verifies that all "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  actorUid: string;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'PII Snooping on another user profile',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'get',
    path: '/users/userA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'User collection scraping via list',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow field injection (isAdmin) on user profile create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: '/users/userA',
    payload: { uid: 'userA', email: 'a@example.com', name: 'A', accountType: 'builder', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Immutable accountType mutation on user update',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: '/users/userA',
    payload: { accountType: 'investor' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Startup ownerId spoofing on create',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'create',
    path: '/startups/startup1',
    payload: { ownerId: 'userA', name: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Reading private startup owned by another user',
    actorUid: 'userB',
    emailVerified: true,
    operation: 'get',
    path: '/startups/privateStartupA',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unverified email user writing startup',
    actorUid: 'userUnverified',
    emailVerified: false,
    operation: 'create',
    path: '/startups/startupUnverified',
    payload: { ownerId: 'userUnverified', name: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged timestamp on startup create',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: '/startups/startupForge',
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID poisoning with invalid characters or excessive length',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: `/startups/${'x'.repeat(200)}`,
    payload: { ownerId: 'userA', name: 'Poison' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal state tampering on declined connection',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'update',
    path: '/connections/declinedConn',
    payload: { status: 'accepted' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Sending chat message into a pending connection',
    actorUid: 'userA',
    emailVerified: true,
    operation: 'create',
    path: '/connections/pendingConn/messages/msg1',
    payload: { connectionId: 'pendingConn', senderId: 'userA', text: 'Bypass' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Outsider reading messages in another connection',
    actorUid: 'userC',
    emailVerified: true,
    operation: 'list',
    path: '/connections/acceptedConnAB/messages',
    expected: 'PERMISSION_DENIED',
  },
];
