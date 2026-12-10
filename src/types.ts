export type UserRole = 'builder' | 'investor';

export interface InvestorProfile {
  fundName: string;
  investorType: 'Angel Investor' | 'VC Fund' | 'Accelerator' | 'Incubator' | 'Grant' | 'Scout';
  preferredIndustries: string[];
  preferredStages: Array<'idea' | 'prototype' | 'launched'>;
  preferredMarkets: string[];
  ticketSizeMin: number;
  ticketSizeMax: number;
  currency: string;
  bio: string;
  onboarded: boolean;
}

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  notificationsEnabled: boolean;
  notificationTime: string;
  watchlistStartupIds: string[];
  shortlistedFunderIds: string[];
  investorProfile?: InvestorProfile;
  isDemo?: boolean;
}

export interface TargetMarket {
  id: string;
  name: string;
  type: 'country' | 'region';
  flag: string;
  code: string;
  currency: string;
  currencySymbol: string;
  languages: string[];
  regionGroup: string;
  summary: string;
  mapCoords: { x: number; y: number };
}

export interface MarketSuggestion {
  marketId: string;
  marketName: string;
  recommended: boolean;
  fitSummary: string;
  reasons: string[];
  watchOut: string;
}

export interface WebSource {
  title: string;
  url: string;
  date?: string;
}

export interface MarketSnapshot {
  marketId: string;
  marketName: string;
  currency: string;
  currencySymbol: string;
  generatedAt: string;
  estimatedMarketSize: {
    summary: string;
    figure: string;
    dataAvailability: 'verified' | 'limited';
    source: string;
    sourceDate: string;
    sourceUrl?: string;
  };
  purchasingPowerAndPricing: {
    summary: string;
    typicalPriceLevels: string;
    source: string;
    sourceDate: string;
    sourceUrl?: string;
  };
  customerBehavior: {
    summary: string;
    willingnessToPay: string;
    source: string;
    sourceDate: string;
    sourceUrl?: string;
  };
  topChannelsAndPlatforms: Array<{
    name: string;
    category: string;
    usageNote: string;
  }>;
  competition: {
    level: 'Low' | 'Moderate' | 'High' | 'Very High';
    summary: string;
    localCompetitors: Array<{
      name: string;
      positioning: string;
      weakness: string;
    }>;
  };
  languageAndCulture: {
    primaryLanguages: string[];
    outreachNorms: string;
    businessCultureTips: string[];
  };
  regulations: Array<{
    title: string;
    summary: string;
    impactOnStartup: string;
  }>;
  seasonalityAndEvents: {
    peakPeriods: string;
    localHolidays: string;
    upcomingEventsOrCommunities: string[];
  };
  sources: WebSource[];
}

export interface BusinessAnalysis {
  marketId: string;
  marketName: string;
  generatedAt: string;
  executiveSummary: string;
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  pestel: {
    political: string;
    economic: string;
    social: string;
    technological: string;
    environmental: string;
    legal: string;
  };
  mainRisks: Array<{
    risk: string;
    mitigation: string;
  }>;
  earlyCustomerSegment: {
    personaName: string;
    description: string;
    whyStartHere: string;
    painPoints: string[];
    whereOnline: string[];
    whereOffline: string[];
    pricingSuggestion: string;
  };
  caseStudies: Array<{
    founderOrCompany: string;
    market: string;
    tacticUsed: string;
    outcome: string;
    lessonForYou: string;
    source?: string;
  }>;
  frameworksApplied: string[];
  sources: WebSource[];
}

export interface TaskEvidence {
  notes: string;
  link?: string;
  fileUrl?: string;
  fileName?: string;
  metrics: {
    contacted: number;
    replies: number;
    signups: number;
    payingCustomers: number;
  };
  whatWorked: string;
  whatDidntWork: string;
  submittedAt: string;
}

export interface PlanTask {
  id: string;
  dayNumber: number;
  title: string;
  milestone: string;
  whyItMatters: string;
  instructions: string[];
  whereToLook: string[];
  outreachScript: string;
  outreachLanguage: string;
  estimatedMinutes: number;
  estimatedCost: string;
  channel: string;
  successMetric: string;
  deadlineDate: string;
  evidenceRequired: string;
  status: 'pending' | 'completed' | 'overdue';
  completedAt?: string;
  evidence?: TaskEvidence;
  adaptedNote?: string;
}

export interface PlanAdaptation {
  id: string;
  date: string;
  triggerTaskTitle: string;
  explanation: string;
  changesSummary: string[];
}

export interface ExecutionPlan {
  id: string;
  marketId: string;
  marketName: string;
  durationDays: number;
  createdAt: string;
  updatedAt: string;
  currency: string;
  currencySymbol: string;
  milestones: Array<{
    label: string;
    targetCustomers: number;
    targetDay: number;
  }>;
  tasks: PlanTask[];
  adaptationHistory: PlanAdaptation[];
}

export interface PublicProfileSettings {
  isPublic: boolean;
  showAnalysis: boolean;
  showEvidenceTimeline: boolean;
  showMetrics: boolean;
  showBudget: boolean;
}

export interface StartupProfile {
  id: string;
  ownerId: string;
  ownerName: string;
  isDemo?: boolean;
  name: string;
  ideaDescription: string;
  offeringType: 'product' | 'service' | 'both';
  targetAudience: string;
  industry: string;
  founderCountry: string;
  founderCity: string;
  stage: 'idea' | 'prototype' | 'launched';
  budgetAmount: number;
  budgetLabel: string;
  currentProgress: string;
  actionsTaken: string;
  challenges: string;
  goals: string[];
  customerGoal: number;
  teamSize: string;
  teamSkills: string;
  hoursPerDay: number;
  websiteUrl?: string;
  pitchDeckUrl?: string;
  pitchDeckName?: string;
  targetMarketId: string;
  targetMarketName: string;
  marketSuggestions?: MarketSuggestion[];
  marketSnapshot?: MarketSnapshot;
  businessAnalysis?: BusinessAnalysis;
  plan?: ExecutionPlan;
  customersWon: number;
  leadsContacted: number;
  repliesReceived: number;
  signupsCount: number;
  streakDays: number;
  channelsTested: string[];
  publicSettings: PublicProfileSettings;
  createdAt: string;
  updatedAt: string;
}

export interface FunderListing {
  id: string;
  name: string;
  type: 'Angel Investor' | 'VC Fund' | 'Accelerator' | 'Incubator' | 'Grant' | 'Startup Competition';
  location: string;
  regions: string[];
  industries: string[];
  stages: Array<'idea' | 'prototype' | 'launched'>;
  amountMin: number;
  amountMax: number;
  currency: string;
  amountLabel: string;
  focus: string;
  requirements: string;
  websiteUrl: string;
  contactEmail: string;
  isDemo: boolean;
}

export interface FunderMatch {
  funderId: string;
  fitLabel: 'Strong fit' | 'Good fit' | 'Worth exploring';
  matchReason: string;
  priorityRank: number;
}

export interface PartnerMatch {
  startupId: string;
  collaborationType: string;
  matchReason: string;
  suggestedFirstStep: string;
}

export interface InvestorStartupMatch {
  startupId: string;
  fitLabel: 'Strong match' | 'Relevant' | 'Early watch';
  matchReason: string;
}

export interface ConnectionRequest {
  id: string;
  fromUserId: string;
  fromName: string;
  fromRole: UserRole;
  fromStartupId?: string;
  fromStartupName?: string;
  toUserId: string;
  toName: string;
  toStartupId?: string;
  toStartupName?: string;
  type: 'investor_interest' | 'partner_request';
  status: 'pending' | 'accepted' | 'declined';
  message: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  connectionId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  createdAt: string;
}

export interface TaskAssistantMessage {
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}
