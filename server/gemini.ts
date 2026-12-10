import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { getMarketById, TARGET_MARKETS } from '../src/data/markets.ts';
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
  WebSource,
} from '../src/types.ts';

const PRIMARY_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODEL = 'gemini-2.5-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGroundingSources(response: unknown): WebSource[] {
  const res = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  };
  const chunks = res?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set<string>();
  const sources: WebSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    const title = chunk.web?.title;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({
        title: title || uri,
        url: uri,
        date: new Date().toISOString().slice(0, 7),
      });
    }
  }
  return sources.slice(0, 10);
}

function tryParseJson<T>(rawText: string | undefined): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const firstBracket = candidate.indexOf('[');
  let start = -1;
  if (firstBrace !== -1 && firstBracket !== -1) {
    start = Math.min(firstBrace, firstBracket);
  } else {
    start = Math.max(firstBrace, firstBracket);
  }
  if (start < 0) return null;
  const jsonSlice = candidate.slice(start);
  const lastBrace = jsonSlice.lastIndexOf('}');
  const lastBracket = jsonSlice.lastIndexOf(']');
  const end = Math.max(lastBrace, lastBracket);
  if (end < 0) return null;
  const finalStr = jsonSlice.slice(0, end + 1);
  try {
    return JSON.parse(finalStr) as T;
  } catch {
    // Strip trailing commas before } or ] and retry parse
    try {
      const cleaned = finalStr.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(cleaned) as T;
    } catch {
      return null;
    }
  }
}

async function callModelWithFallback(
  ai: GoogleGenAI,
  contents: string,
  config: Record<string, unknown>
) {
  try {
    return await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents,
      config,
    });
  } catch {
    return await ai.models.generateContent({
      model: FALLBACK_MODEL,
      contents,
      config,
    });
  }
}

async function generateStructuredJson<T>(params: {
  prompt: string;
  useSearch?: boolean;
}): Promise<{ data: T; sources: WebSource[] }> {
  const ai = getAiClient();
  const response = await callModelWithFallback(ai, params.prompt, {
    ...(params.useSearch
      ? { tools: [{ googleSearch: {} }] }
      : { responseMimeType: 'application/json' }),
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
  });

  const sources = params.useSearch ? extractGroundingSources(response) : [];
  const parsed = tryParseJson<T>(response.text);
  if (parsed !== null) {
    return { data: parsed, sources };
  }

  const repair = await callModelWithFallback(
    ai,
    `Convert the following content into strict, valid JSON matching the exact schema requested. Do not add markdown fences or commentary.\n\nCONTENT:\n${response.text || ''}`,
    {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    }
  );
  const repaired = tryParseJson<T>(repair.text);
  if (repaired === null) {
    throw new Error('The AI returned an unexpected format. Please try again.');
  }
  return { data: repaired, sources };
}

function startupSummaryText(startup: StartupProfile): string {
  return [
    `Startup Name: ${startup.name}`,
    `Idea Description: ${startup.ideaDescription}`,
    `Offering Type: ${startup.offeringType}`,
    `Industry: ${startup.industry}`,
    `Target Audience: ${startup.targetAudience}`,
    `Founder Location: ${startup.founderCity}, ${startup.founderCountry}`,
    `Stage: ${startup.stage}`,
    `Available Marketing Budget: ${startup.budgetLabel} (€${startup.budgetAmount})`,
    `Current Progress: ${startup.currentProgress || 'Just starting'}`,
    `Actions Already Taken & Outcomes: ${startup.actionsTaken || 'None yet'}`,
    `Current Problems & Challenges: ${startup.challenges || 'Finding first customers with €0'}`,
    `Goals: ${(startup.goals || []).join(', ')} (Target: ${startup.customerGoal || 100} customers)`,
    `Team Size & Skills: ${startup.teamSize} — ${startup.teamSkills || 'Founder skills'}`,
    `Available Time Per Day: ${startup.hoursPerDay} hours/day`,
    startup.websiteUrl ? `Website: ${startup.websiteUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function suggestTargetMarkets(startup: StartupProfile): Promise<MarketSuggestion[]> {
  const marketList = TARGET_MARKETS.map((m) => `${m.id} (${m.name})`).join(', ');

  const prompt = `You are a friendly, practical startup mentor helping a young founder pick where to win their first 100 customers with almost €0 budget.
Compare 3 suitable target markets from this exact list of market IDs: ${marketList}.
Recommend the single strongest starting market (recommended: true) and 2 alternatives (recommended: false).

STARTUP PROFILE:
${startupSummaryText(startup)}

Use Google Search to ground your reasoning in real market conditions.
Write in plain, encouraging, everyday English (no corporate fluff).
Return ONLY valid JSON array:
[
  {
    "marketId": "exact market id from list above",
    "marketName": "Display name",
    "recommended": true,
    "fitSummary": "1 short, clear sentence explaining why this market is a great match",
    "reasons": ["short reason 1", "short reason 2", "short reason 3"],
    "watchOut": "1 honest watch-out"
  }
]`;

  const { data } = await generateStructuredJson<MarketSuggestion[]>({ prompt, useSearch: true });
  const arr = Array.isArray(data) ? data : [];
  return arr.slice(0, 3).map((s, idx) => {
    const matched = TARGET_MARKETS.find(
      (m) => m.id === s.marketId || m.name.toLowerCase() === (s.marketName || '').toLowerCase()
    );
    return {
      marketId: matched ? matched.id : TARGET_MARKETS[idx]?.id || 'lithuania',
      marketName: matched ? matched.name : s.marketName || 'Lithuania',
      recommended: idx === 0,
      fitSummary: s.fitSummary || 'Strong starting market for early customer discovery.',
      reasons: Array.isArray(s.reasons) ? s.reasons.slice(0, 3) : [],
      watchOut: s.watchOut || 'Test willingness to pay early.',
    };
  });
}

export async function generateMarketSnapshot(
  startup: StartupProfile,
  marketId: string
): Promise<MarketSnapshot> {
  const market = getMarketById(marketId);

  const prompt = `You are a practical startup researcher. Use Google Search to gather CURRENT, real-world web data for ${market.name} so a founder can launch with €0 budget.

TARGET MARKET: ${market.name} (${market.type}, currency: ${market.currency} ${market.currencySymbol}, languages: ${market.languages.join(', ')})

STARTUP:
${startupSummaryText(startup)}

CRITICAL RULES:
- Keep writing simple, friendly, and easy to scan — no stiff corporate jargon.
- Every figure (market size, purchasing power, price levels, customer behaviour) MUST come from real current web sources with source name and year/date.
- If reliable current public data is NOT available for a figure, set dataAvailability to "limited" and state honestly that reliable public data is unavailable instead of guessing.
- Show price levels in local currency (${market.currency} / ${market.currencySymbol}).
- Include real local platforms, communities, competitors, outreach norms, regulations (like GDPR in EU/EEA), and seasonality/holidays/events in ${market.name}.

Return ONLY valid JSON matching this exact object:
{
  "estimatedMarketSize": {
    "summary": "2 clear sentences grounded in web data",
    "figure": "Short concrete figure or 'Limited public data — see notes'",
    "dataAvailability": "verified" | "limited",
    "source": "Publication / agency name",
    "sourceDate": "Year or Month Year",
    "sourceUrl": "https://..."
  },
  "purchasingPowerAndPricing": {
    "summary": "Local purchasing power summary",
    "typicalPriceLevels": "Typical prices in ${market.currencySymbol} (${market.currency})",
    "source": "Source name",
    "sourceDate": "Year",
    "sourceUrl": "https://..."
  },
  "customerBehavior": {
    "summary": "How locals discover and trust new products",
    "willingnessToPay": "Clear insight on willingness to pay",
    "source": "Source name",
    "sourceDate": "Year",
    "sourceUrl": "https://..."
  },
  "topChannelsAndPlatforms": [
    { "name": "Platform or local group", "category": "Social | Marketplace | Forum | Community | B2B", "usageNote": "Why it works in ${market.name}" }
  ],
  "competition": {
    "level": "Low" | "Moderate" | "High" | "Very High",
    "summary": "Quick plain-English competition overview",
    "localCompetitors": [
      { "name": "Real competitor", "positioning": "What they offer", "weakness": "Opening for a small founder" }
    ]
  },
  "languageAndCulture": {
    "primaryLanguages": ${JSON.stringify(market.languages)},
    "outreachNorms": "How locals prefer to be approached",
    "businessCultureTips": ["tip 1", "tip 2", "tip 3"]
  },
  "regulations": [
    { "title": "Regulation name", "summary": "Plain-English explanation", "impactOnStartup": "What to do early" }
  ],
  "seasonalityAndEvents": {
    "peakPeriods": "Best months/seasons",
    "localHolidays": "Key holidays affecting response rates",
    "upcomingEventsOrCommunities": ["Local meetup or event 1", "Event 2", "Event 3"]
  },
  "sources": [
    { "title": "Source title", "url": "https://...", "date": "2025" }
  ]
}`;

  const { data: parsed, sources: groundingSources } = await generateStructuredJson<Partial<MarketSnapshot>>({
    prompt,
    useSearch: true,
  });

  const combinedSources: WebSource[] = [...groundingSources];
  for (const s of parsed.sources || []) {
    if (s?.url && !combinedSources.some((g) => g.url === s.url)) {
      combinedSources.push(s);
    }
  }

  return {
    marketId: market.id,
    marketName: market.name,
    currency: market.currency,
    currencySymbol: market.currencySymbol,
    generatedAt: new Date().toISOString(),
    estimatedMarketSize: {
      summary: parsed.estimatedMarketSize?.summary || 'Public market size data for this exact niche is limited; validate directly with local leads.',
      figure: parsed.estimatedMarketSize?.figure || 'Limited public data',
      dataAvailability: parsed.estimatedMarketSize?.dataAvailability === 'verified' ? 'verified' : 'limited',
      source: parsed.estimatedMarketSize?.source || 'Web research',
      sourceDate: parsed.estimatedMarketSize?.sourceDate || '2026',
      ...(parsed.estimatedMarketSize?.sourceUrl ? { sourceUrl: parsed.estimatedMarketSize.sourceUrl } : {}),
    },
    purchasingPowerAndPricing: {
      summary: parsed.purchasingPowerAndPricing?.summary || `Pricing benchmark for ${market.name}.`,
      typicalPriceLevels: parsed.purchasingPowerAndPricing?.typicalPriceLevels || `Test starter pricing in ${market.currencySymbol}.`,
      source: parsed.purchasingPowerAndPricing?.source || 'Web research',
      sourceDate: parsed.purchasingPowerAndPricing?.sourceDate || '2026',
      ...(parsed.purchasingPowerAndPricing?.sourceUrl ? { sourceUrl: parsed.purchasingPowerAndPricing.sourceUrl } : {}),
    },
    customerBehavior: {
      summary: parsed.customerBehavior?.summary || 'Direct conversations and peer recommendations build trust fastest.',
      willingnessToPay: parsed.customerBehavior?.willingnessToPay || 'Buyers pay once value is proven with a low-friction trial.',
      source: parsed.customerBehavior?.source || 'Web research',
      sourceDate: parsed.customerBehavior?.sourceDate || '2026',
      ...(parsed.customerBehavior?.sourceUrl ? { sourceUrl: parsed.customerBehavior.sourceUrl } : {}),
    },
    topChannelsAndPlatforms: Array.isArray(parsed.topChannelsAndPlatforms) ? parsed.topChannelsAndPlatforms : [],
    competition: {
      level: parsed.competition?.level || 'Moderate',
      summary: parsed.competition?.summary || 'Local and regional alternatives exist with room for a focused niche wedge.',
      localCompetitors: Array.isArray(parsed.competition?.localCompetitors) ? parsed.competition.localCompetitors : [],
    },
    languageAndCulture: {
      primaryLanguages: Array.isArray(parsed.languageAndCulture?.primaryLanguages)
        ? parsed.languageAndCulture.primaryLanguages
        : market.languages,
      outreachNorms: parsed.languageAndCulture?.outreachNorms || 'Be short, polite, and specific about the problem you solve.',
      businessCultureTips: Array.isArray(parsed.languageAndCulture?.businessCultureTips)
        ? parsed.languageAndCulture.businessCultureTips
        : [],
    },
    regulations: Array.isArray(parsed.regulations) ? parsed.regulations : [],
    seasonalityAndEvents: {
      peakPeriods: parsed.seasonalityAndEvents?.peakPeriods || 'Spring and Autumn are peak activity months.',
      localHolidays: parsed.seasonalityAndEvents?.localHolidays || 'Response rates dip around summer holidays and December.',
      upcomingEventsOrCommunities: Array.isArray(parsed.seasonalityAndEvents?.upcomingEventsOrCommunities)
        ? parsed.seasonalityAndEvents.upcomingEventsOrCommunities
        : [],
    },
    sources: combinedSources.slice(0, 10),
  };
}

export async function generateBusinessAnalysis(
  startup: StartupProfile,
  marketId: string,
  snapshot?: MarketSnapshot
): Promise<BusinessAnalysis> {
  const market = getMarketById(marketId);

  const prompt = `You are a friendly, experienced founder mentor coaching a new entrepreneur to win their first ${startup.customerGoal || 100} customers with ${startup.budgetLabel} in ${market.name}.
Keep your tone warm, direct, and easy to understand — avoid stiff textbook jargon.
Ground everything in:
1. Current web search info about ${market.name}.
2. Proven startup methods (Lean Startup, Customer Development, "Do Things That Don't Scale", The Mom Test).
3. Real founder success stories and case studies — PRIORITIZE local examples from ${market.name} first!

STARTUP:
${startupSummaryText(startup)}

TARGET MARKET: ${market.name} (${market.currency} / ${market.currencySymbol})
${snapshot ? `MARKET CONTEXT:\n- Competition: ${snapshot.competition.level}\n- Channels: ${snapshot.topChannelsAndPlatforms.map((c) => c.name).join(', ')}\n- Pricing: ${snapshot.purchasingPowerAndPricing.typicalPriceLevels}` : ''}

Return ONLY valid JSON:
{
  "executiveSummary": "2-3 friendly, punchy sentences on how to win the first 100 customers in ${market.name} with ${startup.budgetLabel}.",
  "swot": {
    "strengths": ["3 short strengths"],
    "weaknesses": ["3 honest weaknesses"],
    "opportunities": ["3 opportunities in ${market.name}"],
    "threats": ["3 concrete threats in ${market.name}"]
  },
  "pestel": {
    "political": "1-2 short sentences for ${market.name}",
    "economic": "1-2 short sentences for ${market.name}",
    "social": "1-2 short sentences for ${market.name}",
    "technological": "1-2 short sentences for ${market.name}",
    "environmental": "1-2 short sentences for ${market.name}",
    "legal": "1-2 short sentences for ${market.name}"
  },
  "mainRisks": [
    { "risk": "Main risk", "mitigation": "Simple €0 way to reduce it" }
  ],
  "earlyCustomerSegment": {
    "personaName": "Clear first-customer nickname",
    "description": "Who they are in ${market.name}",
    "whyStartHere": "Why they are easiest to win with €0",
    "painPoints": ["pain 1", "pain 2", "pain 3"],
    "whereOnline": ["Specific online groups/platforms in ${market.name}"],
    "whereOffline": ["Specific real-world places/events in ${market.name}"],
    "pricingSuggestion": "Simple pricing test in ${market.currencySymbol} (${market.currency})"
  },
  "caseStudies": [
    {
      "founderOrCompany": "Real founder/company name",
      "market": "Market (prioritize ${market.name})",
      "tacticUsed": "Concrete zero/low-budget tactic they used early on",
      "outcome": "What happened",
      "lessonForYou": "One simple takeaway for this week",
      "source": "Interview, book, or article"
    }
  ],
  "frameworksApplied": ["Do Things That Don't Scale", "Customer Development", "The Mom Test"],
  "sources": [{ "title": "Source title", "url": "https://..." }]
}`;

  const { data: parsed, sources: groundingSources } = await generateStructuredJson<Partial<BusinessAnalysis>>({
    prompt,
    useSearch: true,
  });

  const combinedSources: WebSource[] = [...groundingSources];
  for (const s of parsed.sources || []) {
    if (s?.url && !combinedSources.some((g) => g.url === s.url)) {
      combinedSources.push(s);
    }
  }

  return {
    marketId: market.id,
    marketName: market.name,
    generatedAt: new Date().toISOString(),
    executiveSummary:
      parsed.executiveSummary ||
      `Start with one narrow customer group in ${market.name} and talk to 10 people directly before spending anything on marketing.`,
    swot: {
      strengths: Array.isArray(parsed.swot?.strengths) ? parsed.swot.strengths : [],
      weaknesses: Array.isArray(parsed.swot?.weaknesses) ? parsed.swot.weaknesses : [],
      opportunities: Array.isArray(parsed.swot?.opportunities) ? parsed.swot.opportunities : [],
      threats: Array.isArray(parsed.swot?.threats) ? parsed.swot.threats : [],
    },
    pestel: {
      political: parsed.pestel?.political || 'Standard local business regulations apply.',
      economic: parsed.pestel?.economic || 'Price sensitivity favors clear ROI and low-risk trials.',
      social: parsed.pestel?.social || 'Word-of-mouth and community proof drive early adoption.',
      technological: parsed.pestel?.technological || 'Strong smartphone and online tool adoption.',
      environmental: parsed.pestel?.environmental || 'Growing interest in sustainable, low-waste solutions.',
      legal: parsed.pestel?.legal || 'Follow local data privacy (GDPR in EU/EEA) and consumer rules.',
    },
    mainRisks: Array.isArray(parsed.mainRisks) ? parsed.mainRisks : [],
    earlyCustomerSegment: {
      personaName: parsed.earlyCustomerSegment?.personaName || 'Early Adopter Beachhead',
      description: parsed.earlyCustomerSegment?.description || startup.targetAudience,
      whyStartHere: parsed.earlyCustomerSegment?.whyStartHere || 'Fastest path to honest feedback and first sales.',
      painPoints: Array.isArray(parsed.earlyCustomerSegment?.painPoints) ? parsed.earlyCustomerSegment.painPoints : [],
      whereOnline: Array.isArray(parsed.earlyCustomerSegment?.whereOnline) ? parsed.earlyCustomerSegment.whereOnline : [],
      whereOffline: Array.isArray(parsed.earlyCustomerSegment?.whereOffline) ? parsed.earlyCustomerSegment.whereOffline : [],
      pricingSuggestion: parsed.earlyCustomerSegment?.pricingSuggestion || `Start with a simple pilot in ${market.currencySymbol}.`,
    },
    caseStudies: Array.isArray(parsed.caseStudies) ? parsed.caseStudies : [],
    frameworksApplied: Array.isArray(parsed.frameworksApplied)
      ? parsed.frameworksApplied
      : ["Do Things That Don't Scale", 'Customer Development'],
    sources: combinedSources.slice(0, 10),
  };
}

export async function generateExecutionPlan(
  startup: StartupProfile,
  marketId: string,
  durationDays: number
): Promise<ExecutionPlan> {
  const market = getMarketById(marketId);
  const taskCount = durationDays <= 7 ? 7 : durationDays <= 14 ? 8 : 10;
  const todayIso = new Date().toISOString().slice(0, 10);

  const prompt = `You are a friendly, hands-on startup coach creating a super clear ${durationDays}-day action plan to win the first ${startup.customerGoal || 100} customers in ${market.name}.

STARTUP:
${startupSummaryText(startup)}

TARGET MARKET: ${market.name} (${market.currency} ${market.currencySymbol}, languages: ${market.languages.join(', ')})
${startup.businessAnalysis ? `EARLY SEGMENT: ${startup.businessAnalysis.earlyCustomerSegment.personaName} — ${startup.businessAnalysis.earlyCustomerSegment.description}\nONLINE: ${startup.businessAnalysis.earlyCustomerSegment.whereOnline.join(', ')}\nOFFLINE: ${startup.businessAnalysis.earlyCustomerSegment.whereOffline.join(', ')}` : ''}

RULES:
1. BUDGET RULE: Available budget is ${startup.budgetLabel} (€${startup.budgetAmount}). ALWAYS put free strategies first (direct outreach, local communities, forums, partnerships, referrals, local events, waitlists, pre-sales). NEVER suggest paid ads early on. Show all costs in ${market.currencySymbol}.
2. LOCAL REALISM: Name real platforms, groups, and places in ${market.name}. Write ready-to-send messages in natural ${market.languages[0]} (if not English, add a 1-line English gist below).
3. CLEAR MILESTONES: Progress through First 10 → 25 → 50 → ${startup.customerGoal || 100} customers over ${durationDays} days.
4. Generate ${taskCount} concrete tasks spanning Day 1 to Day ${durationDays}, starting from ${todayIso}. Keep task titles short, friendly, and immediately doable!

Return ONLY valid JSON:
{
  "milestones": [
    { "label": "First 10 customers", "targetCustomers": 10, "targetDay": 2 },
    { "label": "25 customers", "targetCustomers": 25, "targetDay": 5 },
    { "label": "50 customers", "targetCustomers": 50, "targetDay": 10 },
    { "label": "100 customers", "targetCustomers": ${startup.customerGoal || 100}, "targetDay": ${durationDays} }
  ],
  "tasks": [
    {
      "dayNumber": 1,
      "title": "Short, clear action title",
      "milestone": "First 10 customers",
      "whyItMatters": "1-2 friendly sentences explaining why this counts",
      "instructions": ["Step 1", "Step 2", "Step 3", "Step 4"],
      "whereToLook": ["Specific local platform, group, or place in ${market.name}"],
      "outreachScript": "Ready-to-send natural message in ${market.languages[0]}",
      "outreachLanguage": "${market.languages[0]}",
      "estimatedMinutes": 45,
      "estimatedCost": "${market.currencySymbol}0",
      "channel": "Channel name",
      "successMetric": "Clear number to hit (e.g. 10 leads messaged, 3 replies)",
      "evidenceRequired": "Screenshot or count to log"
    }
  ]
}`;

  const { data: parsed } = await generateStructuredJson<{
    milestones?: ExecutionPlan['milestones'];
    tasks?: Array<Omit<PlanTask, 'id' | 'deadlineDate' | 'status'>>;
  }>({ prompt, useSearch: true });

  const now = new Date();
  const tasks: PlanTask[] = (Array.isArray(parsed.tasks) ? parsed.tasks : []).map((t, idx) => {
    const dayNum = Math.max(1, Number(t.dayNumber) || idx + 1);
    const due = new Date(now.getTime() + (dayNum - 1) * 86400000);
    return {
      id: `task-${Date.now().toString(36)}-${idx + 1}`,
      dayNumber: dayNum,
      title: t.title || `Day ${dayNum} customer outreach`,
      milestone: t.milestone || 'First 10 customers',
      whyItMatters: t.whyItMatters || 'Direct outreach gives you real customer feedback fast.',
      instructions: Array.isArray(t.instructions) ? t.instructions : [],
      whereToLook: Array.isArray(t.whereToLook) ? t.whereToLook : [],
      outreachScript: t.outreachScript || 'Hi! I am building a new tool to solve this problem—open to a quick 2-minute chat?',
      outreachLanguage: t.outreachLanguage || market.languages[0],
      estimatedMinutes: Number(t.estimatedMinutes) || 45,
      estimatedCost: t.estimatedCost || `${market.currencySymbol}0`,
      channel: t.channel || 'Direct outreach',
      successMetric: t.successMetric || '10 leads contacted',
      deadlineDate: due.toISOString().slice(0, 10),
      evidenceRequired: t.evidenceRequired || 'Screenshot or quick result count',
      status: 'pending',
    };
  });

  return {
    id: `plan-${Date.now().toString(36)}`,
    marketId: market.id,
    marketName: market.name,
    durationDays,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    currency: market.currency,
    currencySymbol: market.currencySymbol,
    milestones:
      Array.isArray(parsed.milestones) && parsed.milestones.length > 0
        ? parsed.milestones
        : [
            { label: 'First 10 customers', targetCustomers: 10, targetDay: Math.max(1, Math.round(durationDays * 0.2)) },
            { label: '25 customers', targetCustomers: 25, targetDay: Math.max(2, Math.round(durationDays * 0.45)) },
            { label: '50 customers', targetCustomers: 50, targetDay: Math.max(3, Math.round(durationDays * 0.7)) },
            { label: '100 customers', targetCustomers: startup.customerGoal || 100, targetDay: durationDays },
          ],
    tasks,
    adaptationHistory: [],
  };
}

export async function adaptExecutionPlan(
  startup: StartupProfile,
  completedTask: PlanTask,
  evidence: TaskEvidence
): Promise<{
  explanation: string;
  changesSummary: string[];
  updatedUpcomingTasks: Array<{
    id: string;
    title: string;
    whyItMatters: string;
    instructions: string[];
    whereToLook: string[];
    outreachScript: string;
    channel: string;
    successMetric: string;
    adaptedNote: string;
  }>;
}> {
  const market = getMarketById(startup.targetMarketId);
  const upcoming = (startup.plan?.tasks || [])
    .filter((t) => t.status !== 'completed' && t.id !== completedTask.id)
    .slice(0, 3);

  if (upcoming.length === 0) {
    return {
      explanation: 'Nice work! You finished every task in this sprint. Generate a fresh sprint whenever you are ready.',
      changesSummary: ['All current tasks completed.'],
      updatedUpcomingTasks: [],
    };
  }

  const prompt = `You are a friendly, adaptive startup coach. A founder just finished a task in ${market.name} and logged real numbers.
Double down on what worked, swap out what flopped, or add a recovery step if replies were low. Keep zero-budget discipline (${startup.budgetLabel}).

STARTUP: ${startup.name} (${startup.industry}, target market: ${market.name})
COMPLETED TASK: "${completedTask.title}" (${completedTask.channel})
RESULTS:
- Contacted: ${evidence.metrics.contacted}
- Replies: ${evidence.metrics.replies}
- Signups: ${evidence.metrics.signups}
- Paying Customers Won: ${evidence.metrics.payingCustomers}
- What worked: ${evidence.whatWorked}
- What didn't work: ${evidence.whatDidntWork}
- Notes: ${evidence.notes}

UPCOMING TASKS TO ADAPT (keep exact "id"):
${JSON.stringify(
    upcoming.map((t) => ({
      id: t.id,
      dayNumber: t.dayNumber,
      title: t.title,
      channel: t.channel,
      whereToLook: t.whereToLook,
      outreachScript: t.outreachScript,
      successMetric: t.successMetric,
    }))
  )}

Return ONLY valid JSON:
{
  "explanation": "2 short, friendly sentences explaining 'Why your plan changed' based on their real results.",
  "changesSummary": ["Short bullet 1", "Short bullet 2"],
  "updatedUpcomingTasks": [
    {
      "id": "exact existing task id",
      "title": "Updated short title",
      "whyItMatters": "Updated why",
      "instructions": ["Step 1", "Step 2", "Step 3"],
      "whereToLook": ["Updated local channels in ${market.name}"],
      "outreachScript": "Refined script based on feedback",
      "channel": "Updated channel",
      "successMetric": "Updated goal",
      "adaptedNote": "1 short sentence explaining how this task adapted"
    }
  ]
}`;

  const { data } = await generateStructuredJson<{
    explanation?: string;
    changesSummary?: string[];
    updatedUpcomingTasks?: Array<{
      id: string;
      title: string;
      whyItMatters: string;
      instructions: string[];
      whereToLook: string[];
      outreachScript: string;
      channel: string;
      successMetric: string;
      adaptedNote: string;
    }>;
  }>({ prompt, useSearch: false });

  return {
    explanation: data.explanation || 'Your upcoming tasks were adjusted based on your latest results.',
    changesSummary: Array.isArray(data.changesSummary) ? data.changesSummary : [],
    updatedUpcomingTasks: Array.isArray(data.updatedUpcomingTasks) ? data.updatedUpcomingTasks : [],
  };
}

export async function askTaskAssistant(params: {
  startup: StartupProfile;
  task: PlanTask;
  history: TaskAssistantMessage[];
  question: string;
}): Promise<string> {
  const ai = getAiClient();
  const market = getMarketById(params.startup.targetMarketId);

  const systemInstruction = `You are a friendly, practical startup mentor inside Growthly helping a founder finish today's customer task with ${params.startup.budgetLabel} in ${market.name}.
Startup: ${params.startup.name} — ${params.startup.ideaDescription}
Target Market: ${market.name} (${market.currency}, languages: ${market.languages.join(', ')})
Task (Day ${params.task.dayNumber}): ${params.task.title}
Channel: ${params.task.channel}
Where to look: ${params.task.whereToLook.join(', ')}

Keep answers casual, brief, and immediately usable. Never suggest paid ads for a €0 budget founder.`;

  const historyText = params.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Founder' : 'Mentor'}: ${m.text}`)
    .join('\n');

  const prompt = `${historyText ? `Chat so far:\n${historyText}\n\n` : ''}Founder: ${params.question}`;

  const response = await callModelWithFallback(ai, prompt, {
    systemInstruction,
    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
  });

  return (response.text || 'I could not generate a reply right now—please try again.').trim();
}

export async function rankFundersForStartup(
  startup: StartupProfile,
  funders: FunderListing[]
): Promise<FunderMatch[]> {
  const market = getMarketById(startup.targetMarketId);
  const prompt = `Rank these funders for this founder based on target market (${market.name}), founder location (${startup.founderCountry}), stage (${startup.stage}), industry (${startup.industry}), and traction (${startup.customersWon}/${startup.customerGoal}).
Write friendly 1-sentence match reasons.

STARTUP:
${startupSummaryText(startup)}

FUNDERS:
${JSON.stringify(
    funders.map((f) => ({
      id: f.id,
      name: f.name,
      type: f.type,
      location: f.location,
      regions: f.regions,
      industries: f.industries,
      stages: f.stages,
      amountLabel: f.amountLabel,
      focus: f.focus,
    }))
  )}

Return ONLY valid JSON array ordered best fit first:
[
  {
    "funderId": "funder-id",
    "fitLabel": "Strong fit" | "Good fit" | "Worth exploring",
    "matchReason": "1 short, friendly sentence explaining the fit",
    "priorityRank": 1
  }
]`;

  const { data } = await generateStructuredJson<FunderMatch[]>({ prompt, useSearch: false });
  return Array.isArray(data) ? data : [];
}

export async function matchPartnerStartups(
  startup: StartupProfile,
  candidates: StartupProfile[]
): Promise<PartnerMatch[]> {
  if (candidates.length === 0) return [];
  const prompt = `Pick up to 4 best partner startups for zero-budget cross-promotion, bundles, or shared customer discovery. Write in a casual, friendly tone.

MY STARTUP:
Name: ${startup.name}
Idea: ${startup.ideaDescription}
Industry: ${startup.industry}
Audience: ${startup.targetAudience}
Target Market: ${startup.targetMarketName}

CANDIDATE STARTUPS:
${JSON.stringify(
    candidates.map((c) => ({
      id: c.id,
      name: c.name,
      ideaDescription: c.ideaDescription,
      industry: c.industry,
      targetAudience: c.targetAudience,
      targetMarketName: c.targetMarketName,
      customersWon: c.customersWon,
    }))
  )}

Return ONLY valid JSON array:
[
  {
    "startupId": "candidate id",
    "collaborationType": "Cross-promotion | Bundle Offer | Shared Audience | Co-hosted Event",
    "matchReason": "1 short sentence explaining why these two fit together",
    "suggestedFirstStep": "One easy €0 test they could run in 48 hours"
  }
]`;

  const { data } = await generateStructuredJson<PartnerMatch[]>({ prompt, useSearch: false });
  return Array.isArray(data) ? data : [];
}

export async function matchStartupsForInvestor(
  investorProfile: InvestorProfile,
  startups: StartupProfile[]
): Promise<InvestorStartupMatch[]> {
  if (startups.length === 0) return [];
  const prompt = `Match these startups to this investor's thesis and give a short, plain-English reason for each.

INVESTOR THESIS:
Name: ${investorProfile.fundName || 'Independent Investor'} (${investorProfile.investorType})
Industries: ${investorProfile.preferredIndustries.join(', ')}
Stages: ${investorProfile.preferredStages.join(', ')}
Markets: ${investorProfile.preferredMarkets.join(', ')}
Ticket: ${investorProfile.currency} ${investorProfile.ticketSizeMin} - ${investorProfile.ticketSizeMax}
Bio: ${investorProfile.bio}

STARTUPS:
${JSON.stringify(
    startups.map((s) => ({
      id: s.id,
      name: s.name,
      industry: s.industry,
      stage: s.stage,
      targetMarketId: s.targetMarketId,
      targetMarketName: s.targetMarketName,
      customersWon: s.customersWon,
      customerGoal: s.customerGoal,
      budgetLabel: s.budgetLabel,
      ideaDescription: s.ideaDescription,
    }))
  )}

Return ONLY valid JSON array:
[
  {
    "startupId": "startup id",
    "fitLabel": "Strong match" | "Relevant" | "Early watch",
    "matchReason": "1 concise sentence connecting their traction & market to your thesis"
  }
]`;

  const { data } = await generateStructuredJson<InvestorStartupMatch[]>({ prompt, useSearch: false });
  return Array.isArray(data) ? data : [];
}
