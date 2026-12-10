import type { User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEMO_STARTUPS } from '../data/demoData.ts';
import type {
  BusinessAnalysis,
  ChatMessage,
  ConnectionRequest,
  ExecutionPlan,
  InvestorProfile,
  MarketSnapshot,
  MarketSuggestion,
  PlanAdaptation,
  PlanTask,
  PublicProfileSettings,
  StartupProfile,
  TaskEvidence,
  UserAccount,
  UserRole,
} from '../types.ts';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  appendLocalMessage,
  getLocalStartup,
  isLocalId,
  listLocalConnections,
  listLocalPublicStartups,
  saveLocalConnections,
  saveLocalStartup,
  saveLocalUser,
  subscribeLocalMessages,
} from './localStore.ts';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    // Preserve Firestore FieldValue sentinels (serverTimestamp, deleteField, etc.)
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined && v !== null) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampString(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function optionalString(val: string | undefined, maxLen: number): string | undefined {
  const cleaned = (val || '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : undefined;
}

function clampStringArray(arr: string[] | undefined, maxItems: number, maxLen = 120): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => String(s || '').trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function mapUserDoc(uid: string, data: Record<string, unknown>): UserAccount {
  return {
    id: uid,
    email: String(data.email || ''),
    name: String(data.name || 'Founder'),
    role: data.accountType === 'investor' ? 'investor' : 'builder',
    notificationsEnabled: Boolean(data.notificationsEnabled),
    notificationTime: String(data.notificationTime || '09:00'),
    watchlistStartupIds: Array.isArray(data.watchlistStartupIds)
      ? (data.watchlistStartupIds as string[])
      : [],
    shortlistedFunderIds: Array.isArray(data.shortlistedFunderIds)
      ? (data.shortlistedFunderIds as string[])
      : [],
    investorProfile: data.investorProfile as InvestorProfile | undefined,
    createdAt: toIsoString(data.createdAt),
  };
}

function mapStartupDoc(id: string, data: Record<string, unknown>): StartupProfile {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Founder'),
    isDemo: false,
    name: String(data.name || ''),
    ideaDescription: String(data.ideaDescription || ''),
    offeringType:
      data.offeringType === 'service' || data.offeringType === 'both'
        ? data.offeringType
        : 'product',
    targetAudience: String(data.targetAudience || ''),
    industry: String(data.industry || 'B2B SaaS'),
    founderCountry: String(data.founderCountry || 'Lithuania'),
    founderCity: String(data.founderCity || ''),
    stage:
      data.stage === 'prototype' || data.stage === 'launched' ? data.stage : 'idea',
    budgetAmount: Number(data.budgetAmount) || 0,
    budgetLabel: String(data.budgetLabel || '€0 (Zero budget)'),
    currentProgress: String(data.currentProgress || ''),
    actionsTaken: String(data.actionsTaken || ''),
    challenges: String(data.challenges || ''),
    goals: Array.isArray(data.goals) ? (data.goals as string[]) : ['First 100 customers'],
    customerGoal: Number(data.customerGoal) || 100,
    teamSize: String(data.teamSize || 'Solo founder'),
    teamSkills: String(data.teamSkills || ''),
    hoursPerDay: Number(data.hoursPerDay) || 2,
    websiteUrl: typeof data.websiteUrl === 'string' ? data.websiteUrl : undefined,
    pitchDeckUrl: typeof data.pitchDeckUrl === 'string' ? data.pitchDeckUrl : undefined,
    pitchDeckName: typeof data.pitchDeckName === 'string' ? data.pitchDeckName : undefined,
    targetMarketId: String(data.targetMarketId || 'lithuania'),
    targetMarketName: String(data.targetMarketName || 'Lithuania'),
    marketSuggestions: Array.isArray(data.marketSuggestions)
      ? (data.marketSuggestions as MarketSuggestion[])
      : undefined,
    marketSnapshot: data.marketSnapshot as MarketSnapshot | undefined,
    businessAnalysis: data.businessAnalysis as BusinessAnalysis | undefined,
    plan: data.plan as ExecutionPlan | undefined,
    customersWon: Number(data.customersWon) || 0,
    leadsContacted: Number(data.leadsContacted) || 0,
    repliesReceived: Number(data.repliesReceived) || 0,
    signupsCount: Number(data.signupsCount) || 0,
    streakDays: Number(data.streakDays) || 0,
    channelsTested: Array.isArray(data.channelsTested)
      ? (data.channelsTested as string[])
      : [],
    publicSettings: (data.publicSettings as PublicProfileSettings) || {
      isPublic: true,
      showAnalysis: true,
      showEvidenceTimeline: true,
      showMetrics: true,
      showBudget: true,
    },
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function defaultInvestorProfile(displayName: string): InvestorProfile {
  return {
    fundName: `${displayName} Capital`,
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

// ==================== USER PROFILE ====================

export async function getOrCreateUserProfile(
  fbUser: FirebaseUser,
  preferredRole?: UserRole
): Promise<UserAccount> {
  const path = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (snap.exists()) {
    const existing = mapUserDoc(fbUser.uid, snap.data() as Record<string, unknown>);
    if (preferredRole && preferredRole !== existing.role) {
      return switchUserAccountType(fbUser.uid, preferredRole, existing);
    }
    return existing;
  }

  const role: UserRole = preferredRole || 'builder';
  const cleanName = clampString(fbUser.displayName || fbUser.email?.split('@')[0] || 'Founder', 120) || 'Founder';
  const cleanEmail = clampString(fbUser.email || `${fbUser.uid}@user.local`, 254);

  const payload: Record<string, unknown> = {
    uid: fbUser.uid,
    email: cleanEmail,
    name: cleanName,
    accountType: role,
    notificationsEnabled: false,
    notificationTime: '09:00',
    watchlistStartupIds: [],
    shortlistedFunderIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (role === 'investor') {
    payload.investorProfile = defaultInvestorProfile(cleanName);
  }

  try {
    await setDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  return {
    id: fbUser.uid,
    email: cleanEmail,
    name: cleanName,
    role,
    notificationsEnabled: false,
    notificationTime: '09:00',
    watchlistStartupIds: [],
    shortlistedFunderIds: [],
    investorProfile: role === 'investor' ? (payload.investorProfile as InvestorProfile) : undefined,
    createdAt: new Date().toISOString(),
  };
}

export async function switchUserAccountType(
  uid: string,
  nextRole: UserRole,
  currentUser: UserAccount
): Promise<UserAccount> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const updatePayload: Record<string, unknown> = {
    accountType: nextRole,
    updatedAt: serverTimestamp(),
  };

  const nextInvestorProfile =
    nextRole === 'investor'
      ? currentUser.investorProfile || defaultInvestorProfile(currentUser.name)
      : currentUser.investorProfile;

  if (isLocalId(uid) || !auth.currentUser) {
    return saveLocalUser({
      ...currentUser,
      role: nextRole,
      investorProfile: nextInvestorProfile,
    });
  }

  if (nextInvestorProfile) {
    updatePayload.investorProfile = stripUndefinedDeep(nextInvestorProfile);
  }

  try {
    await updateDoc(ref, updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    ...currentUser,
    role: nextRole,
    investorProfile: nextInvestorProfile,
  };
}

export async function updateUserPreferences(
  uid: string,
  currentUser: UserAccount,
  patch: Partial<
    Pick<
      UserAccount,
      'name' | 'notificationsEnabled' | 'notificationTime' | 'watchlistStartupIds' | 'shortlistedFunderIds'
    >
  >
): Promise<UserAccount> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.name !== undefined) {
    updatePayload.name = clampString(patch.name, 120) || currentUser.name;
  }
  if (patch.notificationsEnabled !== undefined) {
    updatePayload.notificationsEnabled = Boolean(patch.notificationsEnabled);
  }
  if (patch.notificationTime !== undefined) {
    updatePayload.notificationTime = clampString(patch.notificationTime, 10) || '09:00';
  }
  if (patch.watchlistStartupIds !== undefined) {
    updatePayload.watchlistStartupIds = clampStringArray(patch.watchlistStartupIds, 50, 128);
  }
  if (patch.shortlistedFunderIds !== undefined) {
    updatePayload.shortlistedFunderIds = clampStringArray(patch.shortlistedFunderIds, 50, 128);
  }

  if (isLocalId(uid) || !auth.currentUser) {
    return saveLocalUser({
      ...currentUser,
      ...patch,
    });
  }

  try {
    await updateDoc(ref, updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    ...currentUser,
    ...patch,
  };
}

export async function updateInvestorThesis(
  uid: string,
  currentUser: UserAccount,
  investorProfile: InvestorProfile
): Promise<UserAccount> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanProfile = stripUndefinedDeep(investorProfile);

  if (isLocalId(uid) || !auth.currentUser) {
    return saveLocalUser({
      ...currentUser,
      investorProfile: cleanProfile,
    });
  }

  try {
    await updateDoc(ref, {
      investorProfile: cleanProfile,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    ...currentUser,
    investorProfile: cleanProfile,
  };
}

// ==================== STARTUPS ====================

export async function getMyStartup(uid: string): Promise<StartupProfile | null> {
  if (isLocalId(uid) || !auth.currentUser) {
    return getLocalStartup();
  }
  const path = 'startups';
  try {
    const q = query(collection(db, 'startups'), where('ownerId', '==', uid), limit(5));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const first = snap.docs[0];
    return mapStartupDoc(first.id, first.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveStartupBrief(
  uid: string,
  ownerName: string,
  brief: Partial<StartupProfile>,
  existing?: StartupProfile | null
): Promise<StartupProfile> {
  const safeName = clampString(brief.name || existing?.name || 'Untitled Venture', 120) || 'Untitled Venture';
  const safeIdea = clampString(brief.ideaDescription || existing?.ideaDescription || 'Early-stage startup idea', 3000) || 'Early-stage startup idea';
  const safeAudience = clampString(brief.targetAudience ?? existing?.targetAudience ?? '', 1000);
  const safeIndustry = clampString(brief.industry || existing?.industry || 'B2B SaaS', 100) || 'B2B SaaS';
  const safeCountry = clampString(brief.founderCountry || existing?.founderCountry || 'Lithuania', 100) || 'Lithuania';
  const safeCity = clampString(brief.founderCity ?? existing?.founderCity ?? '', 100);
  const safeOffering =
    brief.offeringType === 'service' || brief.offeringType === 'both'
      ? brief.offeringType
      : existing?.offeringType || 'product';
  const safeStage =
    brief.stage === 'prototype' || brief.stage === 'launched'
      ? brief.stage
      : brief.stage === 'idea'
      ? 'idea'
      : existing?.stage || 'idea';
  const safeBudgetAmount = Math.min(10000000, Math.max(0, Number(brief.budgetAmount ?? existing?.budgetAmount ?? 0) || 0));
  const safeBudgetLabel = clampString(brief.budgetLabel || existing?.budgetLabel || '€0 (Zero budget)', 60) || '€0 (Zero budget)';
  const safeGoals = clampStringArray(brief.goals ?? existing?.goals ?? ['First 100 customers'], 12, 120);
  const safeCustomerGoal = Math.min(100000, Math.max(1, Number(brief.customerGoal ?? existing?.customerGoal ?? 100) || 100));
  const safeTeamSize = clampString(brief.teamSize || existing?.teamSize || 'Solo founder', 80) || 'Solo founder';
  const safeHours = Math.min(24, Math.max(0.5, Number(brief.hoursPerDay ?? existing?.hoursPerDay ?? 2) || 2));

  const optProgress = optionalString(brief.currentProgress ?? existing?.currentProgress, 2000);
  const optActions = optionalString(brief.actionsTaken ?? existing?.actionsTaken, 2000);
  const optChallenges = optionalString(brief.challenges ?? existing?.challenges, 2000);
  const optSkills = optionalString(brief.teamSkills ?? existing?.teamSkills, 600);
  const optWebsite = optionalString(brief.websiteUrl ?? existing?.websiteUrl, 500);
  const optDeckUrl = optionalString(brief.pitchDeckUrl ?? existing?.pitchDeckUrl, 500);
  const optDeckName = optionalString(brief.pitchDeckName ?? existing?.pitchDeckName, 160);

  if (isLocalId(uid) || !auth.currentUser) {
    const nowIso = new Date().toISOString();
    const localStartup: StartupProfile = {
      id: existing?.id || `local-startup-${Date.now().toString(36)}`,
      ownerId: uid,
      ownerName: clampString(ownerName, 120) || 'Founder',
      isDemo: false,
      name: safeName,
      ideaDescription: safeIdea,
      offeringType: safeOffering,
      targetAudience: safeAudience,
      industry: safeIndustry,
      founderCountry: safeCountry,
      founderCity: safeCity,
      stage: safeStage,
      budgetAmount: safeBudgetAmount,
      budgetLabel: safeBudgetLabel,
      currentProgress: optProgress || '',
      actionsTaken: optActions || '',
      challenges: optChallenges || '',
      goals: safeGoals.length > 0 ? safeGoals : ['First 100 customers'],
      customerGoal: safeCustomerGoal,
      teamSize: safeTeamSize,
      teamSkills: optSkills || '',
      hoursPerDay: safeHours,
      websiteUrl: optWebsite,
      pitchDeckUrl: optDeckUrl,
      pitchDeckName: optDeckName,
      targetMarketId: clampString(brief.targetMarketId || existing?.targetMarketId || 'lithuania', 64) || 'lithuania',
      targetMarketName: clampString(brief.targetMarketName || existing?.targetMarketName || 'Lithuania', 100) || 'Lithuania',
      marketSuggestions: existing?.marketSuggestions,
      marketSnapshot: existing?.marketSnapshot,
      businessAnalysis: existing?.businessAnalysis,
      plan: existing?.plan,
      customersWon: existing?.customersWon || 0,
      leadsContacted: existing?.leadsContacted || 0,
      repliesReceived: existing?.repliesReceived || 0,
      signupsCount: existing?.signupsCount || 0,
      streakDays: existing?.streakDays || 0,
      channelsTested: existing?.channelsTested || [],
      publicSettings: existing?.publicSettings || {
        isPublic: true,
        showAnalysis: true,
        showEvidenceTimeline: true,
        showMetrics: true,
        showBudget: true,
      },
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    return saveLocalStartup(localStartup);
  }

  if (existing && !existing.isDemo) {
    const path = `startups/${existing.id}`;
    const ref = doc(db, 'startups', existing.id);
    const nextMarketId =
      clampString(brief.targetMarketId || existing.targetMarketId || 'lithuania', 64) || 'lithuania';
    const nextMarketName =
      clampString(brief.targetMarketName || existing.targetMarketName || 'Lithuania', 100) ||
      'Lithuania';
    const updatePayload: Record<string, unknown> = {
      ownerName: clampString(ownerName, 120) || 'Founder',
      name: safeName,
      ideaDescription: safeIdea,
      offeringType: safeOffering,
      targetAudience: safeAudience,
      industry: safeIndustry,
      founderCountry: safeCountry,
      founderCity: safeCity,
      targetMarketId: nextMarketId,
      targetMarketName: nextMarketName,
      stage: safeStage,
      budgetAmount: safeBudgetAmount,
      budgetLabel: safeBudgetLabel,
      goals: safeGoals.length > 0 ? safeGoals : ['First 100 customers'],
      customerGoal: safeCustomerGoal,
      teamSize: safeTeamSize,
      hoursPerDay: safeHours,
      currentProgress: optProgress ?? deleteField(),
      actionsTaken: optActions ?? deleteField(),
      challenges: optChallenges ?? deleteField(),
      teamSkills: optSkills ?? deleteField(),
      websiteUrl: optWebsite ?? deleteField(),
      pitchDeckUrl: optDeckUrl ?? deleteField(),
      pitchDeckName: optDeckName ?? deleteField(),
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(ref, updatePayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }

    return {
      ...existing,
      ownerName: clampString(ownerName, 120) || 'Founder',
      name: safeName,
      ideaDescription: safeIdea,
      offeringType: safeOffering,
      targetAudience: safeAudience,
      industry: safeIndustry,
      founderCountry: safeCountry,
      founderCity: safeCity,
      targetMarketId: nextMarketId,
      targetMarketName: nextMarketName,
      stage: safeStage,
      budgetAmount: safeBudgetAmount,
      budgetLabel: safeBudgetLabel,
      currentProgress: optProgress || '',
      actionsTaken: optActions || '',
      challenges: optChallenges || '',
      goals: safeGoals.length > 0 ? safeGoals : ['First 100 customers'],
      customerGoal: safeCustomerGoal,
      teamSize: safeTeamSize,
      teamSkills: optSkills || '',
      hoursPerDay: safeHours,
      websiteUrl: optWebsite,
      pitchDeckUrl: optDeckUrl,
      pitchDeckName: optDeckName,
      updatedAt: new Date().toISOString(),
    };
  }

  const targetMarketId = clampString(brief.targetMarketId || 'lithuania', 64) || 'lithuania';
  const targetMarketName = clampString(brief.targetMarketName || 'Lithuania', 100) || 'Lithuania';
  const publicSettings: PublicProfileSettings = {
    isPublic: true,
    showAnalysis: true,
    showEvidenceTimeline: true,
    showMetrics: true,
    showBudget: true,
  };

  const createPayload: Record<string, unknown> = stripUndefinedDeep({
    ownerId: uid,
    ownerName: clampString(ownerName, 120) || 'Founder',
    name: safeName,
    ideaDescription: safeIdea,
    offeringType: safeOffering,
    targetAudience: safeAudience,
    industry: safeIndustry,
    founderCountry: safeCountry,
    founderCity: safeCity,
    stage: safeStage,
    budgetAmount: safeBudgetAmount,
    budgetLabel: safeBudgetLabel,
    currentProgress: optProgress,
    actionsTaken: optActions,
    challenges: optChallenges,
    goals: safeGoals.length > 0 ? safeGoals : ['First 100 customers'],
    customerGoal: safeCustomerGoal,
    teamSize: safeTeamSize,
    teamSkills: optSkills,
    hoursPerDay: safeHours,
    websiteUrl: optWebsite,
    pitchDeckUrl: optDeckUrl,
    pitchDeckName: optDeckName,
    targetMarketId,
    targetMarketName,
    customersWon: 0,
    leadsContacted: 0,
    repliesReceived: 0,
    signupsCount: 0,
    streakDays: 0,
    channelsTested: [],
    publicSettings,
    isPublic: true,
  });
  createPayload.createdAt = serverTimestamp();
  createPayload.updatedAt = serverTimestamp();

  let newDocRef;
  try {
    newDocRef = await addDoc(collection(db, 'startups'), createPayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'startups');
  }

  return {
    id: newDocRef.id,
    ownerId: uid,
    ownerName: clampString(ownerName, 120) || 'Founder',
    isDemo: false,
    name: safeName,
    ideaDescription: safeIdea,
    offeringType: safeOffering,
    targetAudience: safeAudience,
    industry: safeIndustry,
    founderCountry: safeCountry,
    founderCity: safeCity,
    stage: safeStage,
    budgetAmount: safeBudgetAmount,
    budgetLabel: safeBudgetLabel,
    currentProgress: optProgress || '',
    actionsTaken: optActions || '',
    challenges: optChallenges || '',
    goals: safeGoals.length > 0 ? safeGoals : ['First 100 customers'],
    customerGoal: safeCustomerGoal,
    teamSize: safeTeamSize,
    teamSkills: optSkills || '',
    hoursPerDay: safeHours,
    websiteUrl: optWebsite,
    pitchDeckUrl: optDeckUrl,
    pitchDeckName: optDeckName,
    targetMarketId,
    targetMarketName,
    customersWon: 0,
    leadsContacted: 0,
    repliesReceived: 0,
    signupsCount: 0,
    streakDays: 0,
    channelsTested: [],
    publicSettings,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function updateStartupMarketAndAi(
  startup: StartupProfile,
  patch: {
    targetMarketId?: string;
    targetMarketName?: string;
    marketSuggestions?: MarketSuggestion[];
    marketSnapshot?: MarketSnapshot | null;
    businessAnalysis?: BusinessAnalysis | null;
    plan?: ExecutionPlan | null;
  }
): Promise<StartupProfile> {
  const path = `startups/${startup.id}`;
  const ref = doc(db, 'startups', startup.id);
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.targetMarketId !== undefined) {
    updatePayload.targetMarketId = clampString(patch.targetMarketId, 64) || 'lithuania';
  }
  if (patch.targetMarketName !== undefined) {
    updatePayload.targetMarketName = clampString(patch.targetMarketName, 100) || 'Lithuania';
  }
  if (patch.marketSuggestions !== undefined) {
    updatePayload.marketSuggestions = stripUndefinedDeep(patch.marketSuggestions.slice(0, 5));
  }
  if (patch.marketSnapshot === null) {
    updatePayload.marketSnapshot = deleteField();
  } else if (patch.marketSnapshot !== undefined) {
    updatePayload.marketSnapshot = stripUndefinedDeep(patch.marketSnapshot);
  }
  if (patch.businessAnalysis === null) {
    updatePayload.businessAnalysis = deleteField();
  } else if (patch.businessAnalysis !== undefined) {
    updatePayload.businessAnalysis = stripUndefinedDeep(patch.businessAnalysis);
  }
  if (patch.plan === null) {
    updatePayload.plan = deleteField();
  } else if (patch.plan !== undefined) {
    updatePayload.plan = stripUndefinedDeep(patch.plan);
  }

  const nextStartup: StartupProfile = {
    ...startup,
    targetMarketId: patch.targetMarketId ?? startup.targetMarketId,
    targetMarketName: patch.targetMarketName ?? startup.targetMarketName,
    marketSuggestions: patch.marketSuggestions ?? startup.marketSuggestions,
    marketSnapshot:
      patch.marketSnapshot === null
        ? undefined
        : patch.marketSnapshot ?? startup.marketSnapshot,
    businessAnalysis:
      patch.businessAnalysis === null
        ? undefined
        : patch.businessAnalysis ?? startup.businessAnalysis,
    plan: patch.plan === null ? undefined : patch.plan ?? startup.plan,
    updatedAt: new Date().toISOString(),
  };

  if (isLocalId(startup.id) || isLocalId(startup.ownerId) || !auth.currentUser) {
    return saveLocalStartup(nextStartup);
  }

  try {
    await updateDoc(ref, updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return nextStartup;
}

export async function saveCompletedTaskAndAdaptation(
  startup: StartupProfile,
  taskId: string,
  evidence: TaskEvidence,
  adaptationResult?: {
    explanation: string;
    changesSummary: string[];
    updatedTasks: Array<Partial<PlanTask> & { id: string }>;
  }
): Promise<{ startup: StartupProfile; adaptation?: PlanAdaptation }> {
  if (!startup.plan) {
    throw new Error('No active execution plan found.');
  }

  const nowIso = new Date().toISOString();
  let completedTask: PlanTask | undefined;

  let nextTasks: PlanTask[] = startup.plan.tasks.map((t) => {
    if (t.id === taskId) {
      const updated: PlanTask = {
        ...t,
        status: 'completed',
        completedAt: nowIso,
        evidence,
      };
      completedTask = updated;
      return updated;
    }
    return t;
  });

  if (!completedTask) {
    throw new Error('Task not found in plan.');
  }

  let adaptationEntry: PlanAdaptation | undefined;
  if (adaptationResult && adaptationResult.explanation) {
    const updateMap = new Map(adaptationResult.updatedTasks.map((u) => [u.id, u]));
    nextTasks = nextTasks.map((t) => {
      const mod = updateMap.get(t.id);
      if (!mod || t.status === 'completed') return t;
      return {
        ...t,
        title: mod.title || t.title,
        whyItMatters: mod.whyItMatters || t.whyItMatters,
        instructions:
          Array.isArray(mod.instructions) && mod.instructions.length > 0
            ? mod.instructions
            : t.instructions,
        whereToLook:
          Array.isArray(mod.whereToLook) && mod.whereToLook.length > 0
            ? mod.whereToLook
            : t.whereToLook,
        outreachScript: mod.outreachScript || t.outreachScript,
        channel: mod.channel || t.channel,
        adaptedNote: mod.adaptedNote || 'Adapted based on your latest result',
      };
    });

    adaptationEntry = {
      id: `adapt-${Date.now().toString(36)}`,
      date: nowIso,
      triggerTaskTitle: completedTask.title,
      explanation: adaptationResult.explanation,
      changesSummary: adaptationResult.changesSummary || [],
    };
  }

  const nextPlan: ExecutionPlan = {
    ...startup.plan,
    tasks: nextTasks,
    adaptationHistory: adaptationEntry
      ? [adaptationEntry, ...startup.plan.adaptationHistory]
      : startup.plan.adaptationHistory,
    updatedAt: nowIso,
  };

  // Recompute cumulative metrics from completed tasks
  let customersWon = 0;
  let leadsContacted = 0;
  let repliesReceived = 0;
  let signupsCount = 0;
  const channelSet = new Set<string>(startup.channelsTested || []);

  for (const t of nextTasks) {
    if (t.status === 'completed' && t.evidence) {
      customersWon += Number(t.evidence.metrics.payingCustomers) || 0;
      leadsContacted += Number(t.evidence.metrics.contacted) || 0;
      repliesReceived += Number(t.evidence.metrics.replies) || 0;
      signupsCount += Number(t.evidence.metrics.signups) || 0;
      if (t.channel) channelSet.add(t.channel.slice(0, 80));
    }
  }

  const completedCount = nextTasks.filter((t) => t.status === 'completed').length;
  const streakDays = Math.max(startup.streakDays, completedCount);
  const channelsTested = Array.from(channelSet).slice(0, 50);

  const path = `startups/${startup.id}`;
  const ref = doc(db, 'startups', startup.id);

  const nextStartup: StartupProfile = {
    ...startup,
    plan: nextPlan,
    customersWon,
    leadsContacted,
    repliesReceived,
    signupsCount,
    streakDays,
    channelsTested,
    updatedAt: nowIso,
  };

  if (isLocalId(startup.id) || isLocalId(startup.ownerId) || !auth.currentUser) {
    saveLocalStartup(nextStartup);
    return { startup: nextStartup, adaptation: adaptationEntry };
  }

  try {
    await updateDoc(ref, {
      plan: stripUndefinedDeep(nextPlan),
      customersWon,
      leadsContacted,
      repliesReceived,
      signupsCount,
      streakDays,
      channelsTested,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return {
    startup: nextStartup,
    adaptation: adaptationEntry,
  };
}

export async function updateStartupVisibility(
  startup: StartupProfile,
  publicSettings: PublicProfileSettings
): Promise<StartupProfile> {
  const path = `startups/${startup.id}`;
  const ref = doc(db, 'startups', startup.id);
  const cleanSettings = stripUndefinedDeep(publicSettings);

  const nextStartup: StartupProfile = {
    ...startup,
    publicSettings: cleanSettings,
    updatedAt: new Date().toISOString(),
  };

  if (isLocalId(startup.id) || isLocalId(startup.ownerId) || !auth.currentUser) {
    return saveLocalStartup(nextStartup);
  }

  try {
    await updateDoc(ref, {
      publicSettings: cleanSettings,
      isPublic: Boolean(cleanSettings.isPublic),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  return nextStartup;
}

export async function listPublicStartups(): Promise<StartupProfile[]> {
  if (!auth.currentUser) {
    return listLocalPublicStartups();
  }
  const path = 'startups';
  try {
    const q = query(collection(db, 'startups'), where('isPublic', '==', true), limit(50));
    const snap = await getDocs(q);
    const liveStartups = snap.docs.map((d) => mapStartupDoc(d.id, d.data() as Record<string, unknown>));
    return [...liveStartups, ...DEMO_STARTUPS];
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// ==================== CONNECTIONS & MESSAGING ====================

export async function listMyConnections(uid: string): Promise<ConnectionRequest[]> {
  if (isLocalId(uid) || !auth.currentUser) {
    return listLocalConnections();
  }
  const path = 'connections';
  try {
    const q = query(
      collection(db, 'connections'),
      where('participantIds', 'array-contains', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          fromUserId: String(data.fromUserId || ''),
          fromName: String(data.fromName || ''),
          fromRole: data.fromRole === 'investor' ? 'investor' : 'builder',
          fromStartupId: typeof data.fromStartupId === 'string' ? data.fromStartupId : undefined,
          fromStartupName: typeof data.fromStartupName === 'string' ? data.fromStartupName : undefined,
          toUserId: String(data.toUserId || ''),
          toName: String(data.toName || ''),
          toStartupId: typeof data.toStartupId === 'string' ? data.toStartupId : undefined,
          toStartupName: typeof data.toStartupName === 'string' ? data.toStartupName : undefined,
          type: data.type === 'investor_interest' ? 'investor_interest' : 'partner_request',
          status:
            data.status === 'accepted' || data.status === 'declined' ? data.status : 'pending',
          message: String(data.message || ''),
          createdAt: toIsoString(data.createdAt),
        } satisfies ConnectionRequest;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createConnectionRequest(params: {
  fromUser: UserAccount;
  fromStartup?: StartupProfile | null;
  toUserId: string;
  toName: string;
  toStartupId?: string;
  toStartupName?: string;
  type: 'investor_interest' | 'partner_request';
  message: string;
  isDemoTarget: boolean;
}): Promise<ConnectionRequest> {
  const status: 'pending' | 'accepted' = params.isDemoTarget ? 'accepted' : 'pending';
  const cleanMsg = clampString(params.message, 1000) || 'Hi! Would love to connect.';

  if (isLocalId(params.fromUser.id) || !auth.currentUser) {
    const nowIso = new Date().toISOString();
    const localConn: ConnectionRequest = {
      id: `local-conn-${Date.now().toString(36)}`,
      fromUserId: params.fromUser.id,
      fromName: params.fromUser.name,
      fromRole: params.fromUser.role,
      fromStartupId: params.fromStartup?.id,
      fromStartupName: params.fromStartup?.name,
      toUserId: params.toUserId,
      toName: params.toName,
      toStartupId: params.toStartupId,
      toStartupName: params.toStartupName,
      type: params.type,
      status: 'accepted',
      message: cleanMsg,
      createdAt: nowIso,
    };
    const existing = listLocalConnections();
    saveLocalConnections([localConn, ...existing]);
    appendLocalMessage(localConn.id, {
      id: `local-msg-${Date.now().toString(36)}`,
      connectionId: localConn.id,
      senderId: params.fromUser.id,
      senderName: params.fromUser.name,
      senderRole: params.fromUser.role,
      text: cleanMsg,
      createdAt: nowIso,
    });
    return localConn;
  }

  const payload: Record<string, unknown> = stripUndefinedDeep({
    fromUserId: params.fromUser.id,
    fromName: clampString(params.fromUser.name, 120) || 'Founder',
    fromRole: params.fromUser.role,
    fromStartupId: optionalString(params.fromStartup?.id, 128),
    fromStartupName: optionalString(params.fromStartup?.name, 120),
    toUserId: clampString(params.toUserId, 128),
    toName: clampString(params.toName, 120) || 'Founder',
    toStartupId: optionalString(params.toStartupId, 128),
    toStartupName: optionalString(params.toStartupName, 120),
    participantIds: [params.fromUser.id, clampString(params.toUserId, 128)],
    type: params.type,
    status,
    message: cleanMsg,
    isDemoTarget: Boolean(params.isDemoTarget),
  });
  payload.createdAt = serverTimestamp();
  payload.updatedAt = serverTimestamp();

  let docRef;
  try {
    docRef = await addDoc(collection(db, 'connections'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'connections');
  }

  // If immediately accepted (demo target), also seed the opening message into the thread
  if (status === 'accepted') {
    try {
      await addDoc(collection(db, 'connections', docRef.id, 'messages'), {
        connectionId: docRef.id,
        senderId: params.fromUser.id,
        senderName: clampString(params.fromUser.name, 120) || 'Founder',
        senderRole: params.fromUser.role,
        text: cleanMsg,
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if initial echo message fails
    }
  }

  return {
    id: docRef.id,
    fromUserId: params.fromUser.id,
    fromName: params.fromUser.name,
    fromRole: params.fromUser.role,
    fromStartupId: params.fromStartup?.id,
    fromStartupName: params.fromStartup?.name,
    toUserId: params.toUserId,
    toName: params.toName,
    toStartupId: params.toStartupId,
    toStartupName: params.toStartupName,
    type: params.type,
    status,
    message: cleanMsg,
    createdAt: new Date().toISOString(),
  };
}

export async function respondToConnectionRequest(
  connectionId: string,
  status: 'accepted' | 'declined'
): Promise<void> {
  if (isLocalId(connectionId) || !auth.currentUser) {
    const next = listLocalConnections().map((c) => (c.id === connectionId ? { ...c, status } : c));
    saveLocalConnections(next);
    return;
  }
  const path = `connections/${connectionId}`;
  try {
    await updateDoc(doc(db, 'connections', connectionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeToConnectionMessages(
  connectionId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (isLocalId(connectionId) || !auth.currentUser) {
    return subscribeLocalMessages(connectionId, onMessages);
  }
  const path = `connections/${connectionId}/messages`;
  const q = query(
    collection(db, 'connections', connectionId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs: ChatMessage[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          connectionId,
          senderId: String(data.senderId || ''),
          senderName: String(data.senderName || ''),
          senderRole: data.senderRole === 'investor' ? 'investor' : 'builder',
          text: String(data.text || ''),
          createdAt: toIsoString(data.createdAt),
        };
      });
      onMessages(msgs);
    },
    (err) => {
      console.error('Messages listener error:', err);
      onError?.(err);
    }
  );
}

export async function sendConnectionMessage(
  connectionId: string,
  sender: UserAccount,
  text: string
): Promise<void> {
  const cleanText = clampString(text, 2000);
  if (!cleanText) return;

  if (isLocalId(connectionId) || isLocalId(sender.id) || !auth.currentUser) {
    appendLocalMessage(connectionId, {
      id: `local-msg-${Date.now().toString(36)}`,
      connectionId,
      senderId: sender.id,
      senderName: sender.name,
      senderRole: sender.role,
      text: cleanText,
      createdAt: new Date().toISOString(),
    });
    return;
  }

  const path = `connections/${connectionId}/messages`;
  try {
    await addDoc(collection(db, 'connections', connectionId, 'messages'), {
      connectionId,
      senderId: sender.id,
      senderName: clampString(sender.name, 120) || 'User',
      senderRole: sender.role,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
