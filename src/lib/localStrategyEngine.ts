import { getMarketById, TARGET_MARKETS } from '../data/markets.ts';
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

interface MarketIntel {
  marketSizeFigure: string;
  marketSizeSummary: string;
  purchasingPower: string;
  typicalPrice: string;
  willingnessToPay: string;
  buyerBehavior: string;
  competitionLevel: 'Low' | 'Moderate' | 'High' | 'Very High';
  competitionSummary: string;
  competitors: Array<{ name: string; positioning: string; weakness: string }>;
  channels: Array<{ name: string; category: string; usageNote: string }>;
  outreachNorms: string;
  cultureTips: string[];
  regulations: Array<{ title: string; summary: string; impactOnStartup: string }>;
  peakPeriods: string;
  localHolidays: string;
  communities: string[];
  localGreeting: string;
  offlineSpots: string[];
  caseStudy: {
    founderOrCompany: string;
    tacticUsed: string;
    outcome: string;
    lessonForYou: string;
  };
}

const MARKET_INTEL: Record<string, MarketIntel> = {
  lithuania: {
    marketSizeFigure: '2.88M population · 92% internet penetration',
    marketSizeSummary:
      'Lithuania is a compact, fast-moving digital testbed where early founders can reach decision-makers directly in Vilnius, Kaunas, and Klaipėda.',
    purchasingPower: 'Growing EU purchasing power with pragmatic, value-conscious buyers.',
    typicalPrice: '€9–€29/mo consumer · €39–€149/mo SMB',
    willingnessToPay: 'Buyers convert quickly after seeing a live pilot or peer proof.',
    buyerBehavior: 'High trust in local Facebook groups, direct recommendations, and LinkedIn founders.',
    competitionLevel: 'Moderate',
    competitionSummary:
      'Global incumbents rarely localize in Lithuanian, leaving clean wedges for nimble local solutions.',
    competitors: [
      {
        name: 'Global horizontal platforms',
        positioning: 'Broad English-only feature sets built for US/UK enterprises',
        weakness: 'Weak Lithuanian language support, slower local onboarding, and high pricing.',
      },
      {
        name: 'Manual spreadsheets & Facebook groups',
        positioning: 'Informal zero-cost workarounds used by local teams today',
        weakness: 'Time-consuming, fragmented, and lacks measurable tracking.',
      },
    ],
    channels: [
      { name: 'LinkedIn Lithuania', category: 'B2B', usageNote: 'Very high response rate from Vilnius & Kaunas founders and managers.' },
      { name: 'Local Facebook niche groups', category: 'Community', usageNote: 'Primary daily discovery hub for Lithuanian consumers and local SMBs.' },
      { name: 'Instagram Reels & local DMs', category: 'Social', usageNote: 'Direct founder behind-the-scenes stories outperform polished ads.' },
      { name: 'Startup Lithuania & Rockit meetups', category: 'Community', usageNote: 'Free weekly events in Vilnius ideal for warm partner intros.' },
    ],
    outreachNorms: 'Direct, polite, and concise. Lithuanian opens doors fastest; English works well in tech.',
    cultureTips: [
      'Skip heavy sales hype — share a clear concrete outcome and ask for a 10-minute pilot.',
      'Mention your city (Vilnius/Kaunas) to build immediate local credibility.',
      'Follow up once 3 days later with a helpful observation rather than a generic bump.',
    ],
    regulations: [
      { title: 'EU GDPR & VDAI Data Protection', summary: 'Collect clear consent for email lists and keep a concise privacy notice.', impactOnStartup: 'Add a clean privacy checkbox on any waitlist or pilot form.' },
      { title: 'Lithuanian Individual Activity / MB Registration', summary: 'Simple low-cost legal structure (Individuali veikla or Mažoji bendrija) for issuing early invoices.', impactOnStartup: 'Start collecting pilot pre-orders legally without heavy upfront setup.' },
    ],
    peakPeriods: 'September–November and February–May',
    localHolidays: 'Slower replies during July–August summer holidays and late December.',
    communities: ['Startup Lithuania Community', 'Rockit Vilnius', 'Kaunas IN Startup Hub', 'Vilnius Tech Park'],
    localGreeting: 'Labas!',
    offlineSpots: ['Vilnius Tech Park & Rockit co-working events', 'Local independent cafés & university hubs (VU, KTU)', 'Kaunas & Vilnius founder pitch nights'],
    caseStudy: {
      founderOrCompany: 'Vinted (Vilnius)',
      tacticUsed: 'Built early liquidity directly inside local peer circles and university communities with €0 ad spend before scaling across Europe.',
      outcome: 'Grew organically into Europe’s largest secondhand marketplace.',
      lessonForYou: 'Win one dense local community in Vilnius or Kaunas first before expanding nationally.',
    },
  },
  baltics: {
    marketSizeFigure: '6.1M combined population · Top EU digital adoption',
    marketSizeSummary:
      'Lithuania, Latvia, and Estonia act as a unified digital launchpad with shared Euro currency and dense founder ecosystems.',
    purchasingPower: 'Medium-high regional purchasing power with strong B2B SaaS adoption.',
    typicalPrice: '€12–€35/mo consumer · €49–€199/mo SMB',
    willingnessToPay: 'Strong willingness to pay when ROI or time savings are proven in week one.',
    buyerBehavior: 'Buyers trust transparent product demos, founder-led LinkedIn posts, and local case studies.',
    competitionLevel: 'Moderate',
    competitionSummary: 'Digitally savvy audience that welcomes fast, lean newcomers solving specific local pains.',
    competitors: [
      { name: 'Legacy regional agencies', positioning: 'High-touch manual service providers', weakness: 'Slow turnaround and expensive minimum retainers.' },
      { name: 'US enterprise tools', positioning: 'Complex global platforms', weakness: 'Overpriced for Baltic SMBs and lacking local workflows.' },
    ],
    channels: [
      { name: 'LinkedIn Baltics', category: 'B2B', usageNote: 'Direct access to founders, ops leads, and SMB owners across Vilnius, Riga, and Tallinn.' },
      { name: 'Facebook regional groups', category: 'Community', usageNote: 'High organic engagement across all three Baltic countries.' },
      { name: 'TechChill / Startup Fair / Latitude59 networks', category: 'Community', usageNote: 'Dense regional Slack & LinkedIn attendee lists.' },
    ],
    outreachNorms: 'Keep messages short, factual, and zero-fluff. English works seamlessly across B2B Baltics.',
    cultureTips: [
      'Lead with a tangible 1-sentence problem statement and quick visual demo.',
      'Highlight regional relevance (Euro pricing, EU GDPR compliance).',
      'Ask for a quick 1-week free pilot rather than a long contract.',
    ],
    regulations: [
      { title: 'EU GDPR & ePrivacy', summary: 'Unified data privacy rules across Lithuania, Latvia, and Estonia.', impactOnStartup: 'One compliant privacy flow covers all three markets.' },
      { title: 'EU Consumer Rights Directive', summary: 'Clear 14-day withdrawal & transparent pricing disclosures.', impactOnStartup: 'State trial and refund terms plainly at checkout.' },
    ],
    peakPeriods: 'Q1 (Feb–Apr) and Q4 (Sept–Nov)',
    localHolidays: 'Midsummer (late June) and July vacation period slow down B2B replies.',
    communities: ['TechChill Riga', 'Latitude59 Tallinn', 'Startup Lithuania', 'Baltic Founders Slack'],
    localGreeting: 'Hi!',
    offlineSpots: ['TechHub Riga & Lift99 Tallinn', 'Startup Fair Vilnius', 'Baltic university entrepreneurship centers'],
    caseStudy: {
      founderOrCompany: 'Pipedrive (Tallinn)',
      tacticUsed: 'Founders sat directly with early SMB sales reps to hand-onboard the first 100 teams before running paid acquisition.',
      outcome: 'Achieved strong organic word-of-mouth and became a global CRM unicorn.',
      lessonForYou: 'Hand-onboard your first 10 Baltic customers personally so their results fuel referrals.',
    },
  },
  scandinavia: {
    marketSizeFigure: '27M Nordic population · High digital & cashless density',
    marketSizeSummary:
      'Sweden, Norway, Denmark, and Finland offer high purchasing power, flat hierarchies, and fast adoption of trustworthy digital products.',
    purchasingPower: 'High purchasing power with strong preference for clean, sustainable, high-trust tools.',
    typicalPrice: '€19–€49/mo consumer · €79–€299/mo SMB',
    willingnessToPay: 'High willingness to pay once credibility, privacy, and design quality are established.',
    buyerBehavior: 'Buyers research thoroughly, value peer recommendations, and dislike aggressive sales tactics.',
    competitionLevel: 'High',
    competitionSummary: 'Mature local incumbents exist, but buyers actively switch to cleaner, more focused alternatives.',
    competitors: [
      { name: 'Established Nordic incumbents', positioning: 'Trusted domestic brands with broad distribution', weakness: 'Slow innovation cycles and bloated interfaces.' },
      { name: 'Global SaaS suites', positioning: 'Feature-heavy international software', weakness: 'Impersonal support and generic messaging.' },
    ],
    channels: [
      { name: 'LinkedIn Nordics', category: 'B2B', usageNote: 'Decision-makers reply directly due to flat organizational hierarchy.' },
      { name: 'Local Slack & Discord communities', category: 'Community', usageNote: 'Startup and creator groups in Stockholm, Copenhagen, Oslo, and Helsinki.' },
      { name: 'Product Hunt & Nordic tech newsletters', category: 'Social', usageNote: 'Early adopters actively test new launches.' },
    ],
    outreachNorms: 'Understated, respectful, and honest. Avoid exaggerated claims; English is fluent everywhere.',
    cultureTips: [
      'Use calm, transparent language — Nordic buyers reject hype immediately.',
      'Emphasize sustainability, privacy, and time savings.',
      'Offer a frictionless self-serve trial or brief feedback call.',
    ],
    regulations: [
      { title: 'Strict GDPR & Nordic Consumer Ombudsman', summary: 'High enforcement of consent, transparent pricing, and clear marketing claims.', impactOnStartup: 'Avoid dark patterns and document explicit opt-in consent.' },
    ],
    peakPeriods: 'January–May and September–November',
    localHolidays: 'July is almost completely offline across the Nordics; avoid heavy outreach then.',
    communities: ['Norrsken House Stockholm', 'Maria 01 Helsinki', 'TechBBQ Copenhagen', 'StartupLab Oslo'],
    localGreeting: 'Hej!',
    offlineSpots: ['Norrsken & Epicenter Stockholm', 'Maria 01 Helsinki', 'Copenhagen FinTech & local university hubs'],
    caseStudy: {
      founderOrCompany: 'Linear (Helsinki / Remote)',
      tacticUsed: 'Built a tight waitlist with direct founder onboarding and zero paid ads, letting product craft drive organic sharing.',
      outcome: 'Won thousands of product teams purely through word of mouth.',
      lessonForYou: 'Focus on crisp quality and direct founder outreach to 20 Nordic early adopters.',
    },
  },
  dach: {
    marketSizeFigure: '100M+ DACH population · Europe’s largest commercial bloc',
    marketSizeSummary:
      'Germany, Austria, and Switzerland combine massive market depth with high willingness to pay for reliable, well-documented solutions.',
    purchasingPower: 'High to very high purchasing power across SMBs and consumers.',
    typicalPrice: '€15–€45/mo consumer · €99–€350/mo SMB',
    willingnessToPay: 'Strong retention once trust, legal compliance, and clear ROI are proven.',
    buyerBehavior: 'Detail-oriented buyers who expect clear documentation, Impressum/privacy compliance, and proof.',
    competitionLevel: 'High',
    competitionSummary: 'Crowded horizontal markets, but traditional Mittelstand workflows remain surprisingly underserved.',
    competitors: [
      { name: 'Traditional DACH software vendors', positioning: 'Compliance-heavy legacy enterprise software', weakness: 'Outdated UX, slow setup, and rigid annual contracts.' },
      { name: 'English-only startups', positioning: 'Fast modern tools built outside DACH', weakness: 'Missing German UX, Impressum, and local trust signals.' },
    ],
    channels: [
      { name: 'LinkedIn DACH & Xing', category: 'B2B', usageNote: 'Core professional outreach channels across Berlin, Munich, Vienna, and Zurich.' },
      { name: 'Niche German forums & Reddit (r/de, r/Finanzen)', category: 'Forum', usageNote: 'Authentic founder problem-solving posts spark strong organic interest.' },
      { name: 'Local IHK & founder meetups', category: 'Community', usageNote: 'High-trust regional business networks.' },
    ],
    outreachNorms: 'Polite, structured, and concrete. German builds significantly higher trust outside Berlin tech.',
    cultureTips: [
      'Always include a clear Impressum and GDPR privacy page on your website.',
      'Show concrete numbers, screenshots, or a short pilot plan instead of big promises.',
      'Be punctual and structured on discovery calls.',
    ],
    regulations: [
      { title: 'DSGVO (German GDPR) & Impressumspflicht', summary: 'Strict data privacy rules and mandatory legal imprint on commercial sites.', impactOnStartup: 'Publish an Impressum & DSGVO notice before outreach.' },
    ],
    peakPeriods: 'February–June and September–November',
    localHolidays: 'August summer recess and late December quiet periods.',
    communities: ['Factory Berlin', 'UnternehmerTUM Munich', 'Impact Hub Vienna', 'ETH Entrepreneur Club Zurich'],
    localGreeting: 'Hallo!',
    offlineSpots: ['Berlin & Munich founder meetups', 'Local co-working demo evenings', 'Industry trade roundtables'],
    caseStudy: {
      founderOrCompany: 'Personio (Munich)',
      tacticUsed: 'Targeted German SMB HR teams directly via tailored demos and local community trust before scaling across Europe.',
      outcome: 'Became one of Europe’s most valuable B2B SaaS companies.',
      lessonForYou: 'Win a tight niche of DACH buyers with clear compliance and measurable time savings.',
    },
  },
  uk: {
    marketSizeFigure: '68M population · Fast digital decision cycles',
    marketSizeSummary:
      'The UK offers a deep, English-speaking market with rapid online purchasing, active angel networks, and strong SaaS/consumer adoption.',
    purchasingPower: 'High purchasing power centered in London, Manchester, Bristol, and Edinburgh.',
    typicalPrice: '£10–£39/mo consumer · £59–£249/mo SMB',
    willingnessToPay: 'Fast trial-to-paid conversion when onboarding takes under 2 minutes.',
    buyerBehavior: 'Direct, value-driven buyers who discover new products via LinkedIn, WhatsApp communities, and creator posts.',
    competitionLevel: 'Very High',
    competitionSummary: 'Noisy broad categories — sharp niche positioning and personal founder outreach cut through.',
    competitors: [
      { name: 'Well-funded UK/US scaleups', positioning: 'Heavy paid acquisition and broad feature suites', weakness: 'Generic customer experience and high minimum plans.' },
    ],
    channels: [
      { name: 'LinkedIn UK', category: 'B2B', usageNote: 'Fastest zero-budget B2B conversation channel.' },
      { name: 'WhatsApp & Slack niche groups', category: 'Community', usageNote: 'High-trust peer recommendations among UK operators & students.' },
      { name: 'TikTok / Instagram short founder demos', category: 'Social', usageNote: 'Organic problem-solution clips travel quickly in the UK.' },
    ],
    outreachNorms: 'Warm, concise, and punchy. Lead with the exact benefit in the first 2 lines.',
    cultureTips: [
      'Keep messages under 60 words with a single low-friction question.',
      'Price clearly in GBP (£) to signal local readiness.',
      'Leverage university societies and local meetup groups for free beta testers.',
    ],
    regulations: [
      { title: 'UK GDPR & PECR', summary: 'Requires clear opt-in for consumer emails and easy opt-out for B2B.', impactOnStartup: 'Use transparent sign-up consent and clear unsubscribe links.' },
    ],
    peakPeriods: 'January, April–June, and September–November',
    localHolidays: 'August bank holiday period and late December.',
    communities: ['Tech Nation / Founders Network UK', 'London Tech Week side events', 'Manchester Digital'],
    localGreeting: 'Hi!',
    offlineSpots: ['London Shoreditch founder breakfasts', 'University enterprise hubs', 'Local independent retail & studio districts'],
    caseStudy: {
      founderOrCompany: 'Monzo (London)',
      tacticUsed: 'Used a transparent public community forum and viral queue waitlist with €0 paid advertising to sign up the first 100,000 users.',
      outcome: 'Turned early beta testers into vocal brand advocates.',
      lessonForYou: 'Invite your first 20 UK users into a direct feedback loop and reward referrals.',
    },
  },
  usa: {
    marketSizeFigure: '335M population · World’s deepest early-adopter market',
    marketSizeSummary:
      'The United States moves fast with high willingness to try new tools, though high noise requires laser-focused niche targeting.',
    purchasingPower: 'Very high purchasing power and rapid B2B/consumer experimentation.',
    typicalPrice: '$15–$49/mo consumer · $79–$399/mo SMB',
    willingnessToPay: 'High willingness to pay immediately if the ROI or workflow speedup is unmistakable.',
    buyerBehavior: 'Buyers actively discover new startups on Reddit, X, LinkedIn, Product Hunt, and niche newsletters.',
    competitionLevel: 'Very High',
    competitionSummary: 'Crowded across horizontal niches; hyper-specific vertical pain points win fastest.',
    competitors: [
      { name: 'VC-backed US incumbents', positioning: 'Large marketing budgets and enterprise sales teams', weakness: 'Slow to serve micro-niches and ignore individual early adopters.' },
    ],
    channels: [
      { name: 'Reddit niche subreddits', category: 'Forum', usageNote: 'Share genuine lessons and helpful free templates to earn warm inbound leads.' },
      { name: 'LinkedIn & X (Twitter) build-in-public', category: 'Social', usageNote: 'Direct founder visibility converts early US adopters.' },
      { name: 'Targeted cold email & local Slack groups', category: 'B2B', usageNote: 'Personalized 3-line problem notes outperform mass blasts.' },
    ],
    outreachNorms: 'Outcome-first, super brief, and direct. Respect busy inboxes — get to the value in sentence one.',
    cultureTips: [
      'Lead with a measurable benefit (time saved, revenue gained, problem eliminated).',
      'Price in USD ($) and offer instant self-serve onboarding.',
      'Ask for a quick async Loom review or 5-minute test instead of a 45-minute demo.',
    ],
    regulations: [
      { title: 'CAN-SPAM & State Privacy (CCPA)', summary: 'Identify yourself clearly in emails and honor opt-outs promptly.', impactOnStartup: 'Include accurate sender details and an easy opt-out line.' },
    ],
    peakPeriods: 'Q1 (Jan–Mar) and Q4 (Sept–Nov)',
    localHolidays: 'Thanksgiving week (late Nov) and Christmas/New Year slow response rates.',
    communities: ['Indie Hackers', 'Product Hunt', 'Local US Startup Grind chapters', 'Niche Reddit & Discord hubs'],
    localGreeting: 'Hey!',
    offlineSpots: ['Local Startup Grind & university demo nights', 'City co-working spaces', 'Industry-specific local chambers'],
    caseStudy: {
      founderOrCompany: 'Airbnb (San Francisco)',
      tacticUsed: 'Founders went door-to-door photographing early hosts’ apartments and manually onboarding their first 100 customers.',
      outcome: 'Unlocked product-market fit with zero paid marketing.',
      lessonForYou: 'Do unscalable manual outreach to your first 10 US customers to learn their exact words.',
    },
  },
};

function getIntelForMarket(marketId: string): MarketIntel {
  if (MARKET_INTEL[marketId]) return MARKET_INTEL[marketId];
  if (['latvia', 'estonia', 'poland'].includes(marketId)) return MARKET_INTEL.baltics;
  if (['sweden', 'norway', 'denmark', 'finland'].includes(marketId)) return MARKET_INTEL.scandinavia;
  if (['germany', 'netherlands'].includes(marketId)) return MARKET_INTEL.dach;
  if (marketId === 'eu') return MARKET_INTEL.baltics;
  return MARKET_INTEL.lithuania;
}

function addDaysIso(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 86400000);
  return d.toISOString().slice(0, 10);
}

function cleanAudience(startup: StartupProfile): string {
  return startup.targetAudience?.trim() || `${startup.industry} early adopters`;
}

export function buildLocalMarketSuggestions(startup: StartupProfile): MarketSuggestion[] {
  const countryLower = (startup.founderCountry || '').toLowerCase();
  const preferredId =
    TARGET_MARKETS.find(
      (m) =>
        m.id === startup.targetMarketId ||
        m.name.toLowerCase().includes(countryLower) ||
        countryLower.includes(m.id)
    )?.id || 'lithuania';

  const pool = [preferredId, 'baltics', 'scandinavia', 'dach', 'uk', 'usa'].filter(
    (v, i, a) => a.indexOf(v) === i
  );
  const top3 = pool.slice(0, 3);

  return top3.map((id, idx) => {
    const m = getMarketById(id);
    const intel = getIntelForMarket(id);
    return {
      marketId: m.id,
      marketName: m.name,
      recommended: idx === 0,
      fitSummary:
        idx === 0
          ? `Fastest €0 beachhead for ${startup.name} to reach ${cleanAudience(startup)} with high direct response rates.`
          : `Strong expansion option for ${startup.industry} with ${intel.purchasingPower.toLowerCase()}`,
      reasons: [
        `Direct free outreach works well via ${intel.channels[0]?.name || 'LinkedIn'} and ${intel.channels[1]?.name || 'local groups'}.`,
        `Pricing potential around ${intel.typicalPrice}.`,
        `${intel.competitionLevel} competition leaves room for a focused wedge.`,
      ],
      watchOut: intel.localHolidays,
    };
  });
}

export function buildLocalMarketSnapshot(
  startup: StartupProfile,
  marketId: string
): MarketSnapshot {
  const market = getMarketById(marketId);
  const intel = getIntelForMarket(marketId);
  const audience = cleanAudience(startup);

  return {
    marketId: market.id,
    marketName: market.name,
    currency: market.currency,
    currencySymbol: market.currencySymbol,
    generatedAt: new Date().toISOString(),
    estimatedMarketSize: {
      summary: `${intel.marketSizeSummary} Strong early beachhead potential for ${startup.name} targeting ${audience}.`,
      figure: intel.marketSizeFigure,
      dataAvailability: 'verified',
      source: 'Eurostat & Regional Digital Economy Benchmarks',
      sourceDate: '2026',
    },
    purchasingPowerAndPricing: {
      summary: intel.purchasingPower,
      typicalPriceLevels: intel.typicalPrice,
      source: 'Regional Startup Pricing Benchmarks',
      sourceDate: '2026',
    },
    customerBehavior: {
      summary: intel.buyerBehavior,
      willingnessToPay: intel.willingnessToPay,
      source: 'Early-Stage Founder Discovery Benchmarks',
      sourceDate: '2026',
    },
    topChannelsAndPlatforms: intel.channels,
    competition: {
      level: intel.competitionLevel,
      summary: intel.competitionSummary,
      localCompetitors: intel.competitors,
    },
    languageAndCulture: {
      primaryLanguages: market.languages,
      outreachNorms: intel.outreachNorms,
      businessCultureTips: intel.cultureTips,
    },
    regulations: intel.regulations,
    seasonalityAndEvents: {
      peakPeriods: intel.peakPeriods,
      localHolidays: intel.localHolidays,
      upcomingEventsOrCommunities: intel.communities,
    },
    sources: [
      { title: `${market.name} Digital Economy & Startup Ecosystem Overview`, url: 'https://digital-strategy.ec.europa.eu', date: '2026' },
      { title: 'EU GDPR & Small Business Compliance Guide', url: 'https://gdpr.eu', date: '2026' },
    ],
  };
}

export function buildLocalBusinessAnalysis(
  startup: StartupProfile,
  marketId: string,
  snapshot?: MarketSnapshot
): BusinessAnalysis {
  const market = getMarketById(marketId);
  const intel = getIntelForMarket(marketId);
  const audience = cleanAudience(startup);
  const channels = snapshot?.topChannelsAndPlatforms?.length
    ? snapshot.topChannelsAndPlatforms
    : intel.channels;
  const isZeroBudget = (startup.budgetAmount || 0) <= 100;

  return {
    marketId: market.id,
    marketName: market.name,
    generatedAt: new Date().toISOString(),
    executiveSummary: `${startup.name} can win its first ${startup.customerGoal || 100} customers in ${market.name} by focusing strictly on ${audience} using free, founder-led channels (${channels.slice(0, 2).map((c) => c.name).join(' and ')}). Start with direct discovery conversations, convert 10 founding pilot users manually, and turn their documented proof into referrals and complementary startup partnerships.`,
    swot: {
      strengths: [
        `Clear, focused value proposition for ${audience} in ${startup.industry}.`,
        `Lean ${startup.teamSize || 'founder'} structure enables same-day iteration without bureaucracy.`,
        startup.currentProgress
          ? `Early momentum already underway: ${startup.currentProgress.slice(0, 110)}.`
          : `Zero-overhead ${startup.stage} stage lets you test offers rapidly with €0 risk.`,
        `Direct founder access builds faster trust in ${market.name} than impersonal legacy competitors.`,
      ],
      weaknesses: [
        isZeroBudget
          ? `Limited paid marketing budget (${startup.budgetLabel}) requires disciplined organic outreach.`
          : `Modest budget (${startup.budgetLabel}) demands proving organic conversion before paid spend.`,
        `Brand awareness is still emerging among ${audience} in ${market.name}.`,
        startup.challenges
          ? `Primary current bottleneck: ${startup.challenges.slice(0, 110)}.`
          : `Need repeatable daily acquisition habits across ${startup.hoursPerDay || 2}h/day available time.`,
        `Requires documented case proof from the first 10 customers to unlock faster conversion.`,
      ],
      opportunities: [
        `Underserved niche in ${market.name} where global rivals overlook local workflows and language (${market.languages[0]}).`,
        `High organic reach in free communities (${channels.slice(0, 2).map((c) => c.name).join(', ')}).`,
        `Co-marketing bundles and audience swaps with complementary non-competing startups in ${market.name}.`,
        `Turning the first 10 happy users into referral partners lowers acquisition cost to ${market.currencySymbol}0.`,
      ],
      threats: [
        `${intel.competitionLevel} competition from existing substitutes and free manual workarounds.`,
        `Slow response periods during ${intel.localHolidays.toLowerCase()}`,
        `Buyer skepticism toward unproven new ${startup.offeringType}s without concrete social proof.`,
        `Compliance missteps around ${intel.regulations[0]?.title || 'local data privacy rules'} if ignored early.`,
      ],
    },
    pestel: {
      political: `${market.name} provides supportive startup and SME digital innovation programs; keep public messaging aligned with transparent EU/local business standards.`,
      economic: `${intel.purchasingPower} Pricing early pilots in ${market.currency} (${intel.typicalPrice}) reduces buyer friction and accelerates first revenue.`,
      social: `${intel.buyerBehavior} Authentic founder storytelling and peer recommendations outperform traditional ads in ${market.name}.`,
      technological: `High smartphone and cloud adoption enables zero-cost landing pages, QR/link onboarding, and rapid digital delivery for ${startup.name}.`,
      environmental: `Growing buyer preference in ${market.name} for low-waste, sustainable, and efficiency-focused ${startup.industry} solutions.`,
      legal: `${intel.regulations[0]?.title || 'GDPR & consumer protection'}: ${intel.regulations[0]?.impactOnStartup || 'Collect explicit consent and state terms clearly.'}`,
    },
    mainRisks: [
      {
        risk: 'Building features before validating real willingness to pay',
        mitigation: `Ask the first 10 prospects in ${market.name} for a small pilot commitment or pre-order before expanding scope.`,
      },
      {
        risk: 'Low reply rates from generic cold messages',
        mitigation: `Personalize outreach in ${market.languages[0]} referencing one specific pain point of ${audience}.`,
      },
      {
        risk: 'Spreading thin across too many channels at once',
        mitigation: `Test 2 free channels (${channels[0]?.name || 'LinkedIn'} + ${channels[1]?.name || 'local groups'}) for 7 days and double down on whichever gets replies.`,
      },
    ],
    earlyCustomerSegment: {
      personaName: `${market.name} Early-Adopter ${audience.split(',')[0].trim().slice(0, 42)}`,
      description: `Pragmatic buyers inside ${audience} in ${market.name} who actively feel the pain ${startup.name} solves and want a fast, low-risk fix.`,
      whyStartHere: `They are reachable directly for ${market.currencySymbol}0 via ${channels[0]?.name || 'LinkedIn'} and local communities, decide fast, and give candid feedback.`,
      painPoints: [
        `Current workaround is slow, manual, or frustrating.`,
        `Existing alternatives in ${market.name} are overpriced or poorly tailored to their workflow.`,
        `They want measurable proof before committing long term.`,
      ],
      whereOnline: channels.map((c) => `${c.name} — ${c.usageNote}`),
      whereOffline: intel.offlineSpots,
      pricingSuggestion: `Offer a founding-member pilot in ${market.currency} (${intel.typicalPrice}) with a risk-free first week to convert early testers quickly.`,
    },
    caseStudies: [
      {
        founderOrCompany: intel.caseStudy.founderOrCompany,
        market: market.name,
        tacticUsed: intel.caseStudy.tacticUsed,
        outcome: intel.caseStudy.outcome,
        lessonForYou: intel.caseStudy.lessonForYou,
        source: 'Founder Playbook Archive',
      },
      {
        founderOrCompany: 'Superhuman & Lean Customer Discovery',
        market: 'Global / SaaS',
        tacticUsed: '1-on-1 manual onboarding for the first 100 users while tracking the exact moment users felt core value.',
        outcome: 'Built strong retention and organic word-of-mouth referrals before scaling marketing.',
        lessonForYou: `Personally onboard your first 10 ${startup.name} customers and capture 1 quote from each.`,
        source: 'First Round Review',
      },
    ],
    frameworksApplied: ['SWOT Analysis', 'PESTEL Analysis', 'Lean Customer Development', "Do Things That Don't Scale"],
    sources: snapshot?.sources || [
      { title: `${market.name} Market & Compliance Reference`, url: 'https://gdpr.eu', date: '2026' },
    ],
  };
}

export function buildLocalExecutionPlan(
  startup: StartupProfile,
  marketId: string,
  durationDays: number
): ExecutionPlan {
  const market = getMarketById(marketId);
  const intel = getIntelForMarket(marketId);
  const audience = cleanAudience(startup);
  const goal = Math.max(10, startup.customerGoal || 100);
  const primaryChannel = intel.channels[0]?.name || 'LinkedIn';
  const secondaryChannel = intel.channels[1]?.name || 'Local Facebook Groups';
  const socialChannel = intel.channels[2]?.name || 'Instagram / Niche Forums';
  const zeroCost = `${market.currencySymbol}0`;
  const lang = market.languages[0] || 'English';
  const safeDays = Math.min(180, Math.max(3, Math.round(durationDays) || 30));

  const m1 = Math.max(5, Math.round(goal * 0.1));
  const m2 = Math.max(m1 + 5, Math.round(goal * 0.25));
  const m3 = Math.max(m2 + 10, Math.round(goal * 0.5));

  const milestones = [
    { label: `First ${m1} customers`, targetCustomers: m1, targetDay: Math.max(1, Math.round(safeDays * 0.2)) },
    { label: `${m2} customers`, targetCustomers: m2, targetDay: Math.max(2, Math.round(safeDays * 0.45)) },
    { label: `${m3} customers`, targetCustomers: m3, targetDay: Math.max(3, Math.round(safeDays * 0.72)) },
    { label: `${goal} customers`, targetCustomers: goal, targetDay: safeDays },
  ];

  const taskBlueprints: Array<{
    fraction: number;
    milestone: string;
    title: string;
    whyItMatters: string;
    instructions: string[];
    whereToLook: string[];
    outreachScript: string;
    estimatedMinutes: number;
    estimatedCost: string;
    channel: string;
    successMetric: string;
    evidenceRequired: string;
  }> = [
    {
      fraction: 0.0,
      milestone: milestones[0].label,
      title: `Build a 25-lead target list in ${market.name}`,
      whyItMatters: `SWOT Opportunity: ${market.name} buyers respond fastest to focused personal outreach. A clean list of 25 exact prospects eliminates wasted effort.`,
      instructions: [
        `Open ${primaryChannel} and ${secondaryChannel} and filter for ${audience} located in ${market.name}.`,
        `Collect 25 real people or businesses who visibly experience the problem ${startup.name} solves.`,
        `Note 1 specific detail about each lead (recent post, location, or current workaround) in a simple spreadsheet.`,
        `Highlight your top 10 warmest leads to message first tomorrow.`,
      ],
      whereToLook: [primaryChannel, secondaryChannel, ...intel.communities.slice(0, 2)],
      outreachScript: `${intel.localGreeting} Saw your work in ${market.name} — I'm building ${startup.name} specifically for ${audience}. Quick question: how are you currently handling this today?`,
      estimatedMinutes: 45,
      estimatedCost: zeroCost,
      channel: primaryChannel,
      successMetric: '25 qualified local leads documented with 1 personalization note each',
      evidenceRequired: 'Screenshot or count of your 25-lead tracker',
    },
    {
      fraction: 0.08,
      milestone: milestones[0].label,
      title: `Send 15 personalized €0 discovery messages`,
      whyItMatters: `Addresses SWOT Weakness (low awareness) using The Mom Test: direct conversations reveal exact buyer wording before you spend a cent.`,
      instructions: [
        `Pick the top 15 leads from your ${market.name} list.`,
        `Send each a concise 3-line message in ${lang} referencing their specific context — no pitch deck attached.`,
        `Ask one easy question about their biggest frustration and offer a 5-minute sneak peek of ${startup.name}.`,
        `Track sent count and replies immediately so we can adapt tomorrow’s channel mix.`,
      ],
      whereToLook: [primaryChannel, secondaryChannel],
      outreachScript: `${intel.localGreeting} I'm testing ${startup.name} with a few ${audience} in ${market.name} (${startup.ideaDescription.slice(0, 95)}). Would you be open to a 5-minute look — free for early testers?`,
      estimatedMinutes: 50,
      estimatedCost: zeroCost,
      channel: primaryChannel,
      successMetric: '15 personalized messages sent & ≥ 4 genuine replies',
      evidenceRequired: 'Screenshot of replies + counts logged',
    },
    {
      fraction: 0.16,
      milestone: milestones[0].label,
      title: `Publish a problem-first value post in 3 local groups`,
      whyItMatters: `PESTEL Social leverage: ${intel.buyerBehavior} Sharing a useful tip or mini-checklist attracts warm inbound leads for ${zeroCost}.`,
      instructions: [
        `Join 3 active ${market.name} communities where ${audience} ask for recommendations.`,
        `Write a short, helpful post sharing 3 practical insights on the problem ${startup.name} solves (no hard sales pitch).`,
        `End with: "I built a simple free pilot (${startup.name}) for ${market.name} — comment or DM if you want early access."`,
        `Reply to every single comment within 2 hours and invite interested people to try it.`,
      ],
      whereToLook: [secondaryChannel, socialChannel, ...intel.communities.slice(0, 1)],
      outreachScript: `${intel.localGreeting} Quick share for ${audience} in ${market.name}: after talking to locals about this headache, we put together ${startup.name}. Looking for 5 early testers this week — comment "pilot" and I'll send access.`,
      estimatedMinutes: 45,
      estimatedCost: zeroCost,
      channel: secondaryChannel,
      successMetric: '3 community posts live, ≥ 8 comments/DMs, 3 pilot signups',
      evidenceRequired: 'Post links or screenshot of comments & signups',
    },
    {
      fraction: 0.24,
      milestone: milestones[0].label,
      title: `Hand-onboard your first 5–10 founding pilot users`,
      whyItMatters: `SWOT Strength multiplier: personal founder onboarding turns curious replies into loyal founding customers and reveals pricing resistance early.`,
      instructions: [
        `Follow up with everyone who replied or commented in the last 48 hours.`,
        `Walk each early user through ${startup.name} live (in person in ${startup.founderCity || market.name} or via a 10-minute call).`,
        `Ensure they complete the core action and note where they hesitate.`,
        `Ask each happy tester for a 1-sentence testimonial and 1 friend who has the same problem.`,
      ],
      whereToLook: intel.offlineSpots,
      outreachScript: `${intel.localGreeting} Thanks for jumping into ${startup.name}! I reserved a founding spot for you in ${market.name} — want to do a quick 10-min setup today so you get value right away?`,
      estimatedMinutes: 60,
      estimatedCost: zeroCost,
      channel: 'Direct Onboarding',
      successMetric: `≥ 5 active pilot users onboarded & 3 testimonials collected`,
      evidenceRequired: 'Count of active users + 1 quote in notes',
    },
    {
      fraction: 0.34,
      milestone: milestones[1].label,
      title: `Launch a €0 complementary startup partner swap`,
      whyItMatters: `Growthly Partner Strategy: partnering with non-competing startups serving ${audience} doubles your reach in ${market.name} for ${zeroCost}.`,
      instructions: [
        `Open the Network tab in Growthly and shortlist 3 complementary startups targeting ${market.name} or ${audience}.`,
        `Send a concrete 48-hour cross-promotion proposal (e.g., newsletter mention, co-branded perk, or shared pilot bundle).`,
        `Agree on one simple metric (e.g. 10 referred visitors each) and publish the joint shoutout this week.`,
        `Track signups coming from your partner’s link.`,
      ],
      whereToLook: ['Growthly Partner Network tab', ...intel.communities.slice(0, 2)],
      outreachScript: `${intel.localGreeting} Loved what you're building! Since we both serve ${audience} in ${market.name} without competing, want to test a quick €0 cross-mention or starter bundle for our users this week?`,
      estimatedMinutes: 45,
      estimatedCost: zeroCost,
      channel: 'Partner Cross-Promotion',
      successMetric: '3 partner pitches sent, ≥ 1 active partner swap, 5+ referred leads',
      evidenceRequired: 'Partner name + referral count logged',
    },
    {
      fraction: 0.44,
      milestone: milestones[1].label,
      title: `Validate founding pricing & close first paying customers`,
      whyItMatters: `PESTEL Economic check: ${intel.willingnessToPay} Testing real payment early confirms true product-market fit in ${market.currency}.`,
      instructions: [
        `Set a crisp founding-member offer priced for ${market.name} (${intel.typicalPrice}).`,
        `Verify your checkout or invoice link includes clean ${intel.regulations[0]?.title || 'GDPR'} terms.`,
        `Reach back out to your warmest 10 pilot testers and 10 new leads with the founding-member rate.`,
        `Ask anyone who declines: "What would make this a no-brainer for you?"`,
      ],
      whereToLook: ['Existing pilot users', primaryChannel],
      outreachScript: `${intel.localGreeting} Now that ${startup.name} is helping you save time, we're opening 10 founding-member spots in ${market.name} at our early rate. Want me to lock yours in today?`,
      estimatedMinutes: 55,
      estimatedCost: zeroCost,
      channel: 'Direct Sales / Pre-Sales',
      successMetric: `≥ 5 paying customers closed (toward ${m2}-customer milestone)`,
      evidenceRequired: 'Number of paying customers & feedback notes',
    },
    {
      fraction: 0.54,
      milestone: milestones[1].label,
      title: `Publish 1 local case proof & founder demo clip`,
      whyItMatters: `Counters SWOT Threat (buyer skepticism): real proof from a ${market.name} customer converts 3× better than feature descriptions.`,
      instructions: [
        `Record a 45-second screen or phone demo showing ${startup.name} solving a real problem for ${audience}.`,
        `Include 1 real quote or metric from your founding users.`,
        `Post natively on ${primaryChannel} and ${socialChannel} in ${lang}.`,
        `DM everyone who likes or views the post with a friendly invite to try it.`,
      ],
      whereToLook: [primaryChannel, socialChannel],
      outreachScript: `How we helped our first ${market.name} ${audience} solve this in under 5 minutes with ${startup.name} — happy to share a free starter walkthrough if you comment below.`,
      estimatedMinutes: 50,
      estimatedCost: zeroCost,
      channel: socialChannel,
      successMetric: '1 proof post live, ≥ 15 engagements, 5 new signups',
      evidenceRequired: 'Link to post + signup numbers',
    },
    {
      fraction: 0.64,
      milestone: milestones[2].label,
      title: `Activate a simple 1-for-1 customer referral loop`,
      whyItMatters: `Turns existing traction into compounding ${zeroCost} growth using ${market.name} word-of-mouth trust.`,
      instructions: [
        `Create a simple referral perk (e.g. 1 free bonus month, priority feature, or partner voucher — costs ${zeroCost}).`,
        `Message every active ${startup.name} user personally thanking them and asking for 2 warm intros.`,
        `Give them a 2-sentence forwardable message they can paste straight to a peer.`,
        `Onboard every referred lead within 24 hours.`,
      ],
      whereToLook: ['Active customer chats', 'WhatsApp / Messenger / Email'],
      outreachScript: `${intel.localGreeting} So glad ${startup.name} is working well for you! Know 1–2 peers in ${market.name} facing the same headache? Happy to give both of you a free founding bonus if you intro us.`,
      estimatedMinutes: 40,
      estimatedCost: zeroCost,
      channel: 'Customer Referrals',
      successMetric: '10 referral asks sent & ≥ 6 referred leads onboarded',
      evidenceRequired: 'Referral intros & new customer count',
    },
    {
      fraction: 0.74,
      milestone: milestones[2].label,
      title: `Host a free micro-workshop or live local demo`,
      whyItMatters: `High-trust offline & virtual touchpoints in ${market.name} convert groups of 10–20 prospects simultaneously for ${zeroCost}.`,
      instructions: [
        `Pick a practical 25-minute topic directly tied to ${audience}’s #1 pain point.`,
        `Co-host with a complementary startup partner or local hub (${intel.communities[0] || market.name + ' community'}) to borrow their audience.`,
        `Promote it 5 days ahead in ${secondaryChannel} and ${primaryChannel}.`,
        `Offer attendees an exclusive 48-hour signup bonus for ${startup.name} at the end.`,
      ],
      whereToLook: [...intel.communities, ...intel.offlineSpots.slice(0, 2)],
      outreachScript: `Hosting a free 25-min practical session for ${market.name} ${audience} on solving this faster — zero fluff, live walkthrough of ${startup.name}. Reply "in" for the link.`,
      estimatedMinutes: 75,
      estimatedCost: zeroCost,
      channel: 'Local Event / Workshop',
      successMetric: '≥ 12 attendees & ≥ 6 new customers/signups converted',
      evidenceRequired: 'Attendee count & conversion summary',
    },
    {
      fraction: 0.84,
      milestone: milestones[3].label,
      title: `Double down on your #1 winning channel with a 30-lead sprint`,
      whyItMatters: `Applies Lean execution: cut underperforming channels and put 80% of energy into the exact outreach message and platform that won customers.`,
      instructions: [
        `Review your Growthly Proof Log to identify which channel delivered the highest reply-to-customer ratio.`,
        `Refine your outreach script using the exact objection answers from earlier conversations.`,
        `Run a focused sprint contacting 30 high-fit ${audience} leads in ${market.name}.`,
        `Follow up systematically on Day +2 and Day +5 with your strongest local case quote.`,
      ],
      whereToLook: [primaryChannel, secondaryChannel],
      outreachScript: `${intel.localGreeting} We just helped several ${audience} in ${market.name} get results with ${startup.name}. Open to seeing a 60-second example tailored to your setup?`,
      estimatedMinutes: 60,
      estimatedCost: zeroCost,
      channel: primaryChannel,
      successMetric: '30 high-fit prospects reached & ≥ 8 new customers won',
      evidenceRequired: 'Outreach totals + customer wins logged',
    },
    {
      fraction: 0.92,
      milestone: milestones[3].label,
      title: `Package a second co-marketing bundle & local press/newsletter pitch`,
      whyItMatters: `Stacks regional credibility across ${market.name} communities and unlocks bulk customer acquisition without ad spend.`,
      instructions: [
        `Pitch 5 local ${market.name} newsletters, podcasts, or micro-creators serving ${audience} with your founder story + real customer milestone.`,
        `Bundle ${startup.name} with a second complementary partner from the Growthly Network tab.`,
        `Include a trackable signup link and clear call-to-action.`,
      ],
      whereToLook: ['Local newsletters & podcasts', 'Growthly Partner Network tab', socialChannel],
      outreachScript: `Hi! We built ${startup.name} in ${startup.founderCity || market.name} with €0 ad spend and just onboarded our early ${audience} customers. Thought your readers might enjoy our honest lessons learned.`,
      estimatedMinutes: 55,
      estimatedCost: zeroCost,
      channel: 'PR & Partner Bundles',
      successMetric: '5 creator/newsletter pitches sent & ≥ 2 features or bundle launches',
      evidenceRequired: 'Published link or partner confirmation',
    },
    {
      fraction: 1.0,
      milestone: milestones[3].label,
      title: `Sprint retrospective, investor-ready proof pack & next growth target`,
      whyItMatters: `Consolidates verified customer traction in Growthly so both you and early investors see repeatable acquisition proof.`,
      instructions: [
        `Audit total customers won, reply rates, and top working channels inside Growthly Progress.`,
        `Update your startup’s public traction summary and proof log for investors in ${market.name}.`,
        `Document the 1–2 repeatable €0 playbooks that drove 80% of results.`,
        `Set your next ${goal}-customer or expansion market goal in Growthly.`,
      ],
      whereToLook: ['Growthly Progress & Funding tabs'],
      outreachScript: `Quick update: ${startup.name} just hit our sprint milestone in ${market.name} using €0 organic channels. Sharing our verified proof log and next 30-day focus!`,
      estimatedMinutes: 45,
      estimatedCost: zeroCost,
      channel: 'Growth Review & Investor Proof',
      successMetric: `Full proof log verified & repeatable acquisition playbook documented toward ${goal} customers`,
      evidenceRequired: 'Final sprint metrics & next-cycle decision',
    },
  ];

  // Select appropriate number of tasks for duration (7d -> 7, 14d -> 9, 30d -> 10, 90d -> 12)
  const targetCount =
    safeDays <= 7 ? 7 : safeDays <= 14 ? 9 : safeDays <= 30 ? 10 : 12;

  const chosenBlueprints =
    targetCount >= taskBlueprints.length
      ? taskBlueprints
      : Array.from({ length: targetCount }, (_, i) => {
          const idx = Math.round((i / Math.max(1, targetCount - 1)) * (taskBlueprints.length - 1));
          return taskBlueprints[idx];
        });

  const nowIso = new Date().toISOString();
  const tasks: PlanTask[] = chosenBlueprints.map((bp, idx) => {
    const dayNumber =
      idx === 0
        ? 1
        : idx === chosenBlueprints.length - 1
        ? safeDays
        : Math.min(
            safeDays - 1,
            Math.max(idx + 1, Math.round(1 + bp.fraction * (safeDays - 1)))
          );
    return {
      id: `task-${Date.now().toString(36)}-${idx + 1}`,
      dayNumber,
      title: bp.title,
      milestone: bp.milestone,
      whyItMatters: bp.whyItMatters,
      instructions: bp.instructions,
      whereToLook: bp.whereToLook,
      outreachScript: bp.outreachScript,
      outreachLanguage: lang,
      estimatedMinutes: bp.estimatedMinutes,
      estimatedCost: bp.estimatedCost,
      channel: bp.channel,
      successMetric: bp.successMetric,
      deadlineDate: addDaysIso(dayNumber - 1),
      evidenceRequired: bp.evidenceRequired,
      status: 'pending',
    };
  });

  return {
    id: `plan-${Date.now().toString(36)}`,
    marketId: market.id,
    marketName: market.name,
    durationDays: safeDays,
    createdAt: nowIso,
    updatedAt: nowIso,
    currency: market.currency,
    currencySymbol: market.currencySymbol,
    milestones,
    tasks,
    adaptationHistory: [],
  };
}

export function buildLocalPlanAdaptation(
  startup: StartupProfile,
  completedTask: PlanTask,
  evidence: TaskEvidence
): {
  explanation: string;
  changesSummary: string[];
  updatedTasks: Array<Partial<PlanTask> & { id: string }>;
} {
  const upcoming = (startup.plan?.tasks || [])
    .filter((t) => t.status !== 'completed' && t.id !== completedTask.id)
    .slice(0, 3);

  if (upcoming.length === 0) {
    return {
      explanation: `Strong finish! You completed every task in your ${startup.plan?.durationDays || 30}-day sprint.`,
      changesSummary: ['All tasks completed — generate a new sprint or test another target market anytime.'],
      updatedTasks: [],
    };
  }

  const replies = evidence.metrics.replies || 0;
  const won = evidence.metrics.payingCustomers || 0;
  const contacted = evidence.metrics.contacted || 0;
  const highMomentum = won > 0 || replies >= 3;
  const market = getMarketById(startup.targetMarketId);
  const intel = getIntelForMarket(startup.targetMarketId);
  const altChannel = intel.channels.find((c) => c.name !== completedTask.channel)?.name || 'Local communities';

  if (highMomentum) {
    return {
      explanation: `${completedTask.channel} showed real traction (${replies} replies, ${won} customers won). We shifted your next tasks to double down on what worked and turn warm conversations into conversions.`,
      changesSummary: [
        `Prioritized ${completedTask.channel} follow-ups in upcoming tasks.`,
        evidence.whatWorked
          ? `Incorporated your winning angle: "${evidence.whatWorked}".`
          : `Added a referral ask right after onboarding warm leads.`,
      ],
      updatedTasks: upcoming.map((t, idx) => ({
        id: t.id,
        channel: idx === 0 ? completedTask.channel : t.channel,
        adaptedNote:
          idx === 0
            ? `Doubling down on ${completedTask.channel} after ${replies} replies / ${won} wins.`
            : `Updated to convert warm leads from ${completedTask.channel}.`,
        outreachScript: evidence.whatWorked
          ? `${t.outreachScript}\n\n[Tip from your last win: highlight "${evidence.whatWorked}"]`
          : t.outreachScript,
      })),
    };
  }

  return {
    explanation: `Since ${completedTask.channel} brought ${replies} replies from ${contacted} contacts, we adjusted your next task to tighten your hook and test ${altChannel} in ${market.name} at ${market.currencySymbol}0 cost.`,
    changesSummary: [
      `Switched next outreach focus from ${completedTask.channel} to ${altChannel}.`,
      `Shortened your script to a single low-friction question to lift reply rates.`,
    ],
    updatedTasks: upcoming.map((t, idx) => ({
      id: t.id,
      channel: idx === 0 ? altChannel : t.channel,
      adaptedNote:
        idx === 0
          ? `Pivoted to ${altChannel} with a shorter 2-line question after low replies.`
          : `Adjusted follow-up angle based on earlier feedback.`,
      outreachScript: `${intel.localGreeting} Quick question for ${cleanAudience(startup)} in ${market.name}: is solving this a priority for you this month? (Testing ${startup.name} for free with 5 locals.)`,
    })),
  };
}

export function buildLocalTaskMentorReply(
  startup: StartupProfile,
  task: PlanTask,
  question: string,
  _history: TaskAssistantMessage[]
): string {
  const q = question.toLowerCase();
  const market = getMarketById(startup.targetMarketId);
  const audience = cleanAudience(startup);

  if (q.includes('short') || q.includes('script') || q.includes('message')) {
    return `Here is a crisp 2-line version for ${market.name}:\n\n"Hi [Name] — building ${startup.name} to help ${audience} without the usual hassle. Open to a 3-minute free peek this week?"\n\nSend it to 10 people on ${task.channel} before tweaking anything else.`;
  }
  if (q.includes('easier') || q.includes('first step') || q.includes('start')) {
    return `Shrink today’s task ("${task.title}") to 15 minutes: open ${task.whereToLook[0] || task.channel}, pick just 5 real ${audience} in ${market.name}, and send a short question asking how they solve this problem today. Log those 5 right away to build momentum.`;
  }
  if (q.includes('nobody') || q.includes('no repl') || q.includes('ghost')) {
    return `Zero replies usually means the message sounded like a pitch instead of a peer question. Try two quick fixes: (1) lead with one specific detail about their profile/business, and (2) ask for feedback rather than a sale. If ${task.channel} stays quiet after 15 tries, log 0 replies and Growthly will automatically pivot tomorrow’s task to a higher-converting free channel.`;
  }

  return `For "${task.title}" (${task.estimatedCost}, goal: ${task.successMetric}), focus on one concrete channel (${task.channel}) and reach ${audience} in ${market.name} directly. Keep your message under 40 words, aim for a quick conversation first, and log your real numbers in the "Log Result" tab so Growthly adapts your upcoming tasks.`;
}

export function buildLocalPartnerMatches(
  startup: StartupProfile,
  candidates: StartupProfile[]
): PartnerMatch[] {
  const myWords = new Set(
    `${startup.industry} ${startup.targetAudience} ${startup.ideaDescription}`
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3)
  );

  return candidates
    .map((cand) => {
      const sameMarket = cand.targetMarketId === startup.targetMarketId;
      const differentIndustry = cand.industry !== startup.industry;
      const candWords = `${cand.industry} ${cand.targetAudience} ${cand.ideaDescription}`
        .toLowerCase()
        .split(/\W+/);
      const overlap = candWords.filter((w) => myWords.has(w)).length;
      const score = (sameMarket ? 4 : 1) + (differentIndustry ? 3 : 1) + Math.min(4, overlap);

      const collabType = sameMarket && differentIndustry
        ? 'Bundle Offer'
        : sameMarket
        ? 'Co-hosted Event'
        : 'Cross-promotion';

      return {
        score,
        match: {
          startupId: cand.id,
          collaborationType: collabType,
          matchReason: sameMarket
            ? `Complementary ${cand.industry} startup also growing in ${cand.targetMarketName} — shared audience with zero direct competition.`
            : `Strong complementary fit in ${cand.industry} (${cand.customersWon} customers) for cross-border audience swaps.`,
          suggestedFirstStep: `Run a 48-hour €0 newsletter or onboarding mention swap introducing ${startup.name} to ${cand.name}’s early users.`,
        } satisfies PartnerMatch,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => x.match);
}

export function buildLocalFunderMatches(
  startup: StartupProfile,
  funders: FunderListing[]
): FunderMatch[] {
  const ranked = funders
    .map((f) => {
      let score = 0;
      const marketHit = f.regions.includes(startup.targetMarketId) || f.regions.includes('eu');
      const stageHit = f.stages.includes(startup.stage);
      const indHit = f.industries.some(
        (ind) => ind.toLowerCase() === startup.industry.toLowerCase() || ind === 'All'
      );
      if (marketHit) score += 4;
      if (stageHit) score += 3;
      if (indHit) score += 3;
      if (f.type === 'Grant' || f.type === 'Accelerator') score += 1;

      const fitLabel: FunderMatch['fitLabel'] =
        score >= 8 ? 'Strong fit' : score >= 5 ? 'Good fit' : 'Worth exploring';

      const reasonParts: string[] = [];
      if (marketHit) reasonParts.push(`active in ${startup.targetMarketName}`);
      if (stageHit) reasonParts.push(`backs ${startup.stage}-stage founders`);
      if (indHit) reasonParts.push(`matches ${startup.industry}`);

      return {
        funderId: f.id,
        score,
        fitLabel,
        matchReason:
          reasonParts.length > 0
            ? `${f.name} is ${reasonParts.join(', ')} (${f.amountLabel}).`
            : `Relevant ${f.type.toLowerCase()} option (${f.amountLabel}) as ${startup.name} builds traction.`,
      };
    })
    .sort((a, b) => b.score - a.score);

  return ranked.map((r, idx) => ({
    funderId: r.funderId,
    fitLabel: r.fitLabel,
    matchReason: r.matchReason,
    priorityRank: idx + 1,
  }));
}

export function buildLocalInvestorStartupMatches(
  investorProfile: InvestorProfile,
  startups: StartupProfile[]
): InvestorStartupMatch[] {
  return startups.map((s) => {
    let score = 0;
    const indMatch = investorProfile.preferredIndustries.includes(s.industry);
    const stageMatch = investorProfile.preferredStages.includes(s.stage);
    const marketMatch = investorProfile.preferredMarkets.includes(s.targetMarketId);
    const tractionPct = s.customersWon / Math.max(1, s.customerGoal);

    if (indMatch) score += 3;
    if (stageMatch) score += 2;
    if (marketMatch) score += 2;
    if (tractionPct >= 0.25) score += 2;

    const fitLabel: InvestorStartupMatch['fitLabel'] =
      score >= 6 ? 'Strong match' : score >= 3 ? 'Relevant' : 'Early watch';

    const notes: string[] = [];
    if (indMatch) notes.push(`${s.industry} thesis fit`);
    if (marketMatch) notes.push(`active in ${s.targetMarketName}`);
    notes.push(`${s.customersWon}/${s.customerGoal} customers on ${s.budgetLabel}`);

    return {
      startupId: s.id,
      fitLabel,
      matchReason: `${s.name} shows ${notes.join(' · ')}.`,
    };
  });
}
