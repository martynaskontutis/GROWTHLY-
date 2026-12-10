import crypto from 'crypto';
import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import type {
  FunderListing,
  InvestorProfile,
  MarketSnapshot,
  PlanTask,
  StartupProfile,
  TaskAssistantMessage,
  TaskEvidence,
} from './src/types.ts';
import {
  adaptExecutionPlan,
  askTaskAssistant,
  generateBusinessAnalysis,
  generateExecutionPlan,
  generateMarketSnapshot,
  matchPartnerStartups,
  matchStartupsForInvestor,
  rankFundersForStartup,
  suggestTargetMarkets,
} from './server/gemini.ts';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function extractErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('"code":429') || raw.includes('quota')) {
    return 'AI rate limit reached for a moment. Wait a few seconds and try again.';
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    // Plain text message
  }
  return raw;
}

function saveUploadedDataUrl(dataUrl: string, originalName: string): { fileUrl: string; fileName: string } {
  const match = /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Invalid file upload payload.');
  }
  const mime = match[1].toLowerCase();
  const base64Data = match[2];
  const allowedExt: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'application/pdf': 'pdf',
    'text/plain': 'txt',
    'text/csv': 'csv',
  };
  const ext = allowedExt[mime];
  if (!ext) {
    throw new Error('Unsupported file type. Upload PNG, JPG, WEBP, PDF, CSV, or TXT.');
  }
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('File exceeds 5MB limit.');
  }
  const safeId = crypto.randomUUID().slice(0, 12);
  const storedName = `${safeId}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, storedName), buffer);
  const cleanOriginal = originalName.replace(/[^a-zA-Z0-9._ -]/g, '').slice(0, 80) || storedName;
  return { fileUrl: `/uploads/${storedName}`, fileName: cleanOriginal };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // ==================== HEALTH ====================
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  // ==================== FILE UPLOADS ====================
  app.post('/api/upload', (req: Request, res: Response) => {
    try {
      const { dataUrl, fileName } = req.body as { dataUrl?: string; fileName?: string };
      if (!dataUrl || !fileName) {
        res.status(400).json({ error: 'File data and name are required.' });
        return;
      }
      const saved = saveUploadedDataUrl(dataUrl, fileName);
      res.json(saved);
    } catch (err) {
      res.status(400).json({ error: extractErrorMessage(err) });
    }
  });

  // ==================== STATELESS SERVER-SIDE AI ENDPOINTS ====================
  app.post('/api/ai/suggest-markets', async (req: Request, res: Response) => {
    try {
      const { startup } = req.body as { startup?: StartupProfile };
      if (!startup?.name || !startup?.ideaDescription) {
        res.status(400).json({ error: 'Startup details are required.' });
        return;
      }
      const suggestions = await suggestTargetMarkets(startup);
      res.json({ suggestions });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/market-snapshot', async (req: Request, res: Response) => {
    try {
      const { startup, marketId } = req.body as { startup?: StartupProfile; marketId?: string };
      if (!startup?.name) {
        res.status(400).json({ error: 'Startup profile is required.' });
        return;
      }
      const snapshot = await generateMarketSnapshot(startup, marketId || startup.targetMarketId || 'lithuania');
      res.json({ snapshot });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/business-analysis', async (req: Request, res: Response) => {
    try {
      const { startup, marketId, snapshot } = req.body as {
        startup?: StartupProfile;
        marketId?: string;
        snapshot?: MarketSnapshot;
      };
      if (!startup?.name) {
        res.status(400).json({ error: 'Startup profile is required.' });
        return;
      }
      const analysis = await generateBusinessAnalysis(
        startup,
        marketId || startup.targetMarketId || 'lithuania',
        snapshot || startup.marketSnapshot
      );
      res.json({ analysis });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/generate-plan', async (req: Request, res: Response) => {
    try {
      const { startup, marketId, durationDays } = req.body as {
        startup?: StartupProfile;
        marketId?: string;
        durationDays?: number;
      };
      if (!startup?.name) {
        res.status(400).json({ error: 'Startup profile is required.' });
        return;
      }
      const days = Math.min(180, Math.max(3, Number(durationDays) || 14));
      const plan = await generateExecutionPlan(
        startup,
        marketId || startup.targetMarketId || 'lithuania',
        days
      );
      res.json({ plan });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/adapt-plan', async (req: Request, res: Response) => {
    try {
      const { startup, completedTask, evidence } = req.body as {
        startup?: StartupProfile;
        completedTask?: PlanTask;
        evidence?: TaskEvidence;
      };
      if (!startup || !completedTask || !evidence) {
        res.status(400).json({ error: 'Startup, completed task, and evidence are required.' });
        return;
      }
      const adaptation = await adaptExecutionPlan(startup, completedTask, evidence);
      res.json({ adaptation });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/task-chat', async (req: Request, res: Response) => {
    try {
      const { startup, task, question, history } = req.body as {
        startup?: StartupProfile;
        task?: PlanTask;
        question?: string;
        history?: TaskAssistantMessage[];
      };
      if (!startup || !task || !question?.trim()) {
        res.status(400).json({ error: 'Startup, task, and question are required.' });
        return;
      }
      const reply = await askTaskAssistant({
        startup,
        task,
        history: history || [],
        question: question.trim(),
      });
      res.json({ reply });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/match-funders', async (req: Request, res: Response) => {
    try {
      const { startup, funders } = req.body as { startup?: StartupProfile; funders?: FunderListing[] };
      if (!startup || !Array.isArray(funders)) {
        res.status(400).json({ error: 'Startup and funders list are required.' });
        return;
      }
      const matches = await rankFundersForStartup(startup, funders);
      res.json({ matches });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/match-partners', async (req: Request, res: Response) => {
    try {
      const { startup, candidates } = req.body as { startup?: StartupProfile; candidates?: StartupProfile[] };
      if (!startup || !Array.isArray(candidates)) {
        res.status(400).json({ error: 'Startup and candidate startups are required.' });
        return;
      }
      const matches = await matchPartnerStartups(startup, candidates);
      res.json({ matches });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post('/api/ai/investor-matches', async (req: Request, res: Response) => {
    try {
      const { investorProfile, startups } = req.body as {
        investorProfile?: InvestorProfile;
        startups?: StartupProfile[];
      };
      if (!investorProfile || !Array.isArray(startups)) {
        res.status(400).json({ error: 'Investor thesis and startups list are required.' });
        return;
      }
      const matches = await matchStartupsForInvestor(investorProfile, startups);
      res.json({ matches });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // ==================== VITE / STATIC SERVING ====================
  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FirstHundred server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
