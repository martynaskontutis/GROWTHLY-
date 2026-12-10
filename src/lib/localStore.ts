import { DEMO_STARTUPS } from '../data/demoData.ts';
import type {
  ChatMessage,
  ConnectionRequest,
  InvestorProfile,
  StartupProfile,
  UserAccount,
  UserRole,
} from '../types.ts';

const USER_KEY = 'growthly-local-user';
const STARTUP_KEY = 'growthly-local-startup';
const CONNECTIONS_KEY = 'growthly-local-connections';
const MESSAGES_PREFIX = 'growthly-local-messages-';
const EMAIL_VAULT_KEY = 'growthly-email-vault';
const SESSION_ACTIVE_KEY = 'growthly-session-active';

interface EmailWorkspaceSnapshot {
  email: string;
  user: UserAccount;
  startup: StartupProfile | null;
  connections: ConnectionRequest[];
  messagesByConnection: Record<string, ChatMessage[]>;
  updatedAt: string;
}

const messageListeners = new Map<string, Set<(msgs: ChatMessage[]) => void>>();

export function isLocalId(id?: string | null): boolean {
  return Boolean(id && id.startsWith('local-'));
}

export function isGuestEmail(email?: string | null): boolean {
  if (!email) return true;
  const trimmed = email.trim().toLowerCase();
  return !trimmed || trimmed.endsWith('@growthly.local');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function readVault(): Record<string, EmailWorkspaceSnapshot> {
  return readJson<Record<string, EmailWorkspaceSnapshot>>(EMAIL_VAULT_KEY, {});
}

function writeVault(vault: Record<string, EmailWorkspaceSnapshot>): void {
  writeJson(EMAIL_VAULT_KEY, vault);
}

function collectCurrentMessages(connections: ConnectionRequest[]): Record<string, ChatMessage[]> {
  const result: Record<string, ChatMessage[]> = {};
  for (const conn of connections) {
    result[conn.id] = getLocalMessages(conn.id);
  }
  return result;
}

function syncActiveWorkspaceToVault(explicitUser?: UserAccount | null): void {
  const user = explicitUser ?? getStoredLocalUser();
  if (!user || isGuestEmail(user.email)) return;
  const key = normalizeEmail(user.email);
  const connections = listLocalConnections();
  const vault = readVault();
  vault[key] = {
    email: key,
    user,
    startup: getLocalStartup(),
    connections,
    messagesByConnection: collectCurrentMessages(connections),
    updatedAt: new Date().toISOString(),
  };
  writeVault(vault);
}

function defaultLocalInvestorProfile(name: string): InvestorProfile {
  return {
    fundName: `${name} Capital`,
    investorType: 'Angel Investor',
    preferredIndustries: ['B2B SaaS', 'Climate & Sustainability', 'EdTech'],
    preferredStages: ['idea', 'prototype', 'launched'],
    preferredMarkets: ['lithuania', 'baltics', 'scandinavia', 'eu'],
    ticketSizeMin: 10000,
    ticketSizeMax: 150000,
    currency: 'EUR',
    bio: 'Backing resourceful early founders who prove customer demand before raising big rounds.',
    onboarded: false,
  };
}

export function getStoredLocalUser(): UserAccount | null {
  return readJson<UserAccount | null>(USER_KEY, null);
}

export function getLocalSessionUser(): UserAccount | null {
  try {
    if (localStorage.getItem(SESSION_ACTIVE_KEY) === 'false') {
      return null;
    }
  } catch {
    // Ignore
  }
  return getStoredLocalUser();
}

export function enterLocalSession(role: UserRole): UserAccount {
  try {
    localStorage.setItem(SESSION_ACTIVE_KEY, 'true');
  } catch {
    // Ignore
  }

  const existing = getStoredLocalUser();
  if (existing) {
    const updated: UserAccount = {
      ...existing,
      role,
      investorProfile:
        role === 'investor'
          ? existing.investorProfile || defaultLocalInvestorProfile(existing.name)
          : existing.investorProfile,
    };
    writeJson(USER_KEY, updated);
    syncActiveWorkspaceToVault(updated);
    return updated;
  }

  const created: UserAccount = {
    id: 'local-guest-user',
    email: '',
    name: role === 'investor' ? 'Guest Investor' : 'Guest Founder',
    role,
    notificationsEnabled: false,
    notificationTime: '09:00',
    watchlistStartupIds: [],
    shortlistedFunderIds: [],
    investorProfile: role === 'investor' ? defaultLocalInvestorProfile('Guest Investor') : undefined,
    createdAt: new Date().toISOString(),
  };
  writeJson(USER_KEY, created);
  return created;
}

export function saveLocalUser(user: UserAccount): UserAccount {
  writeJson(USER_KEY, user);
  syncActiveWorkspaceToVault(user);
  return user;
}

export function leaveToHomeScreen(): void {
  syncActiveWorkspaceToVault();
  try {
    localStorage.setItem(SESSION_ACTIVE_KEY, 'false');
  } catch {
    // Ignore
  }
}

export function clearLocalSessionUser(): void {
  syncActiveWorkspaceToVault();
  try {
    localStorage.setItem(SESSION_ACTIVE_KEY, 'false');
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore
  }
}

export function attachEmailToLocalSession(
  rawEmail: string,
  optionalName?: string
): UserAccount {
  const email = normalizeEmail(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  const current = getStoredLocalUser() || enterLocalSession('builder');
  const trimmedName = (optionalName || '').trim();
  const isDefaultName =
    current.name === 'Guest Founder' || current.name === 'Guest Investor' || !current.name.trim();
  const fallbackName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Founder';
  const prettyFallback = fallbackName.replace(/\b\w/g, (c) => c.toUpperCase());

  const nextName = trimmedName || (isDefaultName ? prettyFallback : current.name);

  const updatedUser: UserAccount = {
    ...current,
    email,
    name: nextName,
  };

  writeJson(USER_KEY, updatedUser);
  try {
    localStorage.setItem(SESSION_ACTIVE_KEY, 'true');
  } catch {
    // Ignore
  }

  const currentStartup = getLocalStartup();
  if (currentStartup) {
    writeJson(STARTUP_KEY, {
      ...currentStartup,
      ownerName: nextName,
      updatedAt: new Date().toISOString(),
    });
  }

  syncActiveWorkspaceToVault(updatedUser);
  return updatedUser;
}

export function restoreLocalSessionByEmail(
  rawEmail: string
): { found: boolean; user?: UserAccount } {
  const email = normalizeEmail(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  const vault = readVault();
  const snapshot = vault[email];
  if (!snapshot) {
    return { found: false };
  }

  writeJson(USER_KEY, snapshot.user);
  try {
    localStorage.setItem(SESSION_ACTIVE_KEY, 'true');
  } catch {
    // Ignore
  }

  if (snapshot.startup) {
    writeJson(STARTUP_KEY, snapshot.startup);
  } else {
    try {
      localStorage.removeItem(STARTUP_KEY);
    } catch {
      // Ignore
    }
  }

  writeJson(CONNECTIONS_KEY, snapshot.connections || []);

  for (const [connId, msgs] of Object.entries(snapshot.messagesByConnection || {})) {
    writeJson(`${MESSAGES_PREFIX}${connId}`, msgs);
    const listeners = messageListeners.get(connId);
    if (listeners) {
      listeners.forEach((cb) => cb(msgs));
    }
  }

  return { found: true, user: snapshot.user };
}

export function getLocalStartup(): StartupProfile | null {
  return readJson<StartupProfile | null>(STARTUP_KEY, null);
}

export function saveLocalStartup(startup: StartupProfile): StartupProfile {
  writeJson(STARTUP_KEY, startup);
  syncActiveWorkspaceToVault();
  return startup;
}

export function listLocalPublicStartups(): StartupProfile[] {
  const mine = getLocalStartup();
  if (mine && mine.publicSettings?.isPublic !== false) {
    return [mine, ...DEMO_STARTUPS];
  }
  return [...DEMO_STARTUPS];
}

export function listLocalConnections(): ConnectionRequest[] {
  return readJson<ConnectionRequest[]>(CONNECTIONS_KEY, []);
}

export function saveLocalConnections(conns: ConnectionRequest[]): void {
  writeJson(CONNECTIONS_KEY, conns);
  syncActiveWorkspaceToVault();
}

export function getLocalMessages(connectionId: string): ChatMessage[] {
  return readJson<ChatMessage[]>(`${MESSAGES_PREFIX}${connectionId}`, []);
}

export function appendLocalMessage(connectionId: string, msg: ChatMessage): ChatMessage[] {
  const existing = getLocalMessages(connectionId);
  const next = [...existing, msg];
  writeJson(`${MESSAGES_PREFIX}${connectionId}`, next);
  syncActiveWorkspaceToVault();
  const listeners = messageListeners.get(connectionId);
  if (listeners) {
    listeners.forEach((cb) => cb(next));
  }
  return next;
}

export function subscribeLocalMessages(
  connectionId: string,
  onMessages: (msgs: ChatMessage[]) => void
): () => void {
  onMessages(getLocalMessages(connectionId));
  let set = messageListeners.get(connectionId);
  if (!set) {
    set = new Set();
    messageListeners.set(connectionId, set);
  }
  set.add(onMessages);
  return () => {
    set?.delete(onMessages);
  };
}
