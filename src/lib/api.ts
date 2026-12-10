import type {
  BusinessAnalysis,
  ExecutionPlan,
  FunderListing,
  FunderMatch,
  InvestorProfile,
  InvestorStartupMatch,
  MarketSnapshot,
  MarketSuggestion,
  PartnerMatch,
  PlanTask,
  StartupProfile,
  TaskAssistantMessage,
  TaskEvidence,
} from '../types.ts';

async function apiRequest<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body !== undefined ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const aiApi = {
  uploadFile: (dataUrl: string, fileName: string) =>
    apiRequest<{ fileUrl: string; fileName: string }>('/api/upload', { dataUrl, fileName }),

  suggestMarkets: (startup: StartupProfile) =>
    apiRequest<{ suggestions: MarketSuggestion[] }>('/api/ai/suggest-markets', { startup }),

  generateMarketSnapshot: (startup: StartupProfile, marketId: string) =>
    apiRequest<{ snapshot: MarketSnapshot }>('/api/ai/market-snapshot', { startup, marketId }),

  generateBusinessAnalysis: (
    startup: StartupProfile,
    marketId: string,
    snapshot?: MarketSnapshot
  ) =>
    apiRequest<{ analysis: BusinessAnalysis }>('/api/ai/business-analysis', {
      startup,
      marketId,
      snapshot,
    }),

  generatePlan: (startup: StartupProfile, marketId: string, durationDays: number) =>
    apiRequest<{ plan: ExecutionPlan }>('/api/ai/generate-plan', {
      startup,
      marketId,
      durationDays,
    }),

  adaptPlan: (startup: StartupProfile, completedTask: PlanTask, evidence: TaskEvidence) =>
    apiRequest<{
      adaptation: {
        explanation: string;
        changesSummary: string[];
        updatedTasks: Array<Partial<PlanTask> & { id: string }>;
      };
    }>('/api/ai/adapt-plan', { startup, completedTask, evidence }),

  askTaskAssistant: (
    startup: StartupProfile,
    task: PlanTask,
    question: string,
    history: TaskAssistantMessage[]
  ) =>
    apiRequest<{ reply: string }>('/api/ai/task-chat', {
      startup,
      task,
      question,
      history,
    }),

  matchFunders: (startup: StartupProfile, funders: FunderListing[]) =>
    apiRequest<{ matches: FunderMatch[] }>('/api/ai/match-funders', { startup, funders }),

  matchPartners: (startup: StartupProfile, candidates: StartupProfile[]) =>
    apiRequest<{ matches: PartnerMatch[] }>('/api/ai/match-partners', { startup, candidates }),

  matchStartupsForInvestor: (investorProfile: InvestorProfile, startups: StartupProfile[]) =>
    apiRequest<{ matches: InvestorStartupMatch[] }>('/api/ai/investor-matches', {
      investorProfile,
      startups,
    }),
};

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export async function requestBrowserNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

export function triggerTestNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}
