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
import {
  buildLocalBusinessAnalysis,
  buildLocalExecutionPlan,
  buildLocalFunderMatches,
  buildLocalInvestorStartupMatches,
  buildLocalMarketSnapshot,
  buildLocalMarketSuggestions,
  buildLocalPartnerMatches,
  buildLocalPlanAdaptation,
  buildLocalTaskMentorReply,
} from './localStrategyEngine.ts';

async function apiRequest<T>(path: string, body?: unknown, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method: body !== undefined ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } finally {
    clearTimeout(timer);
  }
}

async function withFallback<T>(remote: () => Promise<T>, local: () => T): Promise<T> {
  try {
    return await remote();
  } catch {
    return local();
  }
}

export const aiApi = {
  uploadFile: (dataUrl: string, fileName: string) =>
    withFallback(
      () => apiRequest<{ fileUrl: string; fileName: string }>('/api/upload', { dataUrl, fileName }),
      () => ({ fileUrl: dataUrl, fileName })
    ),

  suggestMarkets: (startup: StartupProfile) =>
    withFallback(
      () => apiRequest<{ suggestions: MarketSuggestion[] }>('/api/ai/suggest-markets', { startup }),
      () => ({ suggestions: buildLocalMarketSuggestions(startup) })
    ),

  generateMarketSnapshot: (startup: StartupProfile, marketId: string) =>
    withFallback(
      () =>
        apiRequest<{ snapshot: MarketSnapshot }>('/api/ai/market-snapshot', {
          startup,
          marketId,
        }),
      () => ({ snapshot: buildLocalMarketSnapshot(startup, marketId) })
    ),

  generateBusinessAnalysis: (
    startup: StartupProfile,
    marketId: string,
    snapshot?: MarketSnapshot
  ) =>
    withFallback(
      () =>
        apiRequest<{ analysis: BusinessAnalysis }>('/api/ai/business-analysis', {
          startup,
          marketId,
          snapshot,
        }),
      () => ({ analysis: buildLocalBusinessAnalysis(startup, marketId, snapshot) })
    ),

  generatePlan: (startup: StartupProfile, marketId: string, durationDays: number) =>
    withFallback(
      async () => {
        const res = await apiRequest<{ plan: ExecutionPlan }>('/api/ai/generate-plan', {
          startup,
          marketId,
          durationDays,
        });
        if (!res.plan || !Array.isArray(res.plan.tasks) || res.plan.tasks.length === 0) {
          throw new Error('Empty plan returned');
        }
        return res;
      },
      () => ({ plan: buildLocalExecutionPlan(startup, marketId, durationDays) })
    ),

  adaptPlan: (startup: StartupProfile, completedTask: PlanTask, evidence: TaskEvidence) =>
    withFallback(
      () =>
        apiRequest<{
          adaptation: {
            explanation: string;
            changesSummary: string[];
            updatedTasks: Array<Partial<PlanTask> & { id: string }>;
          };
        }>('/api/ai/adapt-plan', { startup, completedTask, evidence }),
      () => ({ adaptation: buildLocalPlanAdaptation(startup, completedTask, evidence) })
    ),

  askTaskAssistant: (
    startup: StartupProfile,
    task: PlanTask,
    question: string,
    history: TaskAssistantMessage[]
  ) =>
    withFallback(
      () =>
        apiRequest<{ reply: string }>('/api/ai/task-chat', {
          startup,
          task,
          question,
          history,
        }),
      () => ({ reply: buildLocalTaskMentorReply(startup, task, question, history) })
    ),

  matchFunders: (startup: StartupProfile, funders: FunderListing[]) =>
    withFallback(
      () => apiRequest<{ matches: FunderMatch[] }>('/api/ai/match-funders', { startup, funders }),
      () => ({ matches: buildLocalFunderMatches(startup, funders) })
    ),

  matchPartners: (startup: StartupProfile, candidates: StartupProfile[]) =>
    withFallback(
      () =>
        apiRequest<{ matches: PartnerMatch[] }>('/api/ai/match-partners', {
          startup,
          candidates,
        }),
      () => ({ matches: buildLocalPartnerMatches(startup, candidates) })
    ),

  matchStartupsForInvestor: (investorProfile: InvestorProfile, startups: StartupProfile[]) =>
    withFallback(
      () =>
        apiRequest<{ matches: InvestorStartupMatch[] }>('/api/ai/investor-matches', {
          investorProfile,
          startups,
        }),
      () => ({ matches: buildLocalInvestorStartupMatches(investorProfile, startups) })
    ),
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
