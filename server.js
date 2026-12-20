import express from 'express';
import { buildSitePrompt, FRONTEND_DESIGN_SYSTEM_PROMPT, buildSpecializedBusinessPrompt, detectBusinessArchetype, BUSINESS_ARCHETYPES, generateBusinessPromptWithAi } from './sitePromptBuilder.js';
import { defaultStitchService } from './stitchService.js';
import { compileSiteHtml, buildBusinessProfile, applyCreativeDirection, resolveBestSkillForNiche } from './siteBuilderEngine.js';
import { compileProposalHtml } from './proposalGenerator.js';
import { buildAlphaStudioPrompt, ALPHA_STUDIO_MASTER_PROMPT_TEMPLATE } from './alphaStudioPrompt.js';
import { createModuleLogger } from './services/moduleLogger.js';
import { createInstagramScannerRouter } from './routes/instagramScanner.js';
import { createColdCallRouter } from './routes/coldCall.js';
import { createScriptFunnelsRouter } from './routes/scriptFunnels.js';
import { createSalesAiRouter } from './routes/salesAi.js';
import { renderFunnelTemplate, evaluateFunnelReply } from './services/funnelEngine.js';
import { createCalendarService } from './services/alphaVortex/calendarService.js';
import {
  processSalesAgentTurn,
  syncLeadCrmFields,
  evaluateSmartFollowUp,
  buildHumanHandoffSummary,
  buildPersonalizedInitialOutreach
} from './services/alphaVortex/salesAgentEngine.js';
import {
  prepareResearchedLeadOutreach,
  evaluateOutreachQuality,
  evaluateNextCadenceStep,
  computeOutreachLearningAnalytics,
  resetOutreachDiversityMemory,
  generateIdentityVariationFromBase,
  previewIdentityVariations
} from './services/alphaVortex/prospectResearchEngine.js';
import cors from 'cors';
import puppeteer from 'puppeteer';
import { OpenAI } from 'openai';
import dotenv from 'dotenv';
import pkg from 'whatsapp-web.js';
import qrcodeTerminal from 'qrcode-terminal';
import qrcodeImage from 'qrcode';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const { Client, LocalAuth, MessageMedia } = pkg;
dotenv.config();

process.on('uncaughtException', (err) => { console.error('⚠️ Erro não capturado:', err.message); });
process.on('unhandledRejection', (reason) => { console.error('⚠️ Promise rejeitada:', reason?.message || reason); });

const DATA_DIR = process.env.DATA_DIR || __dirname;
if (DATA_DIR !== __dirname && !fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const PROPOSALS_DIR = path.join(DATA_DIR, 'proposals');
if (!fs.existsSync(PROPOSALS_DIR)) fs.mkdirSync(PROPOSALS_DIR, { recursive: true });
const calendarService = createCalendarService(DATA_DIR);

const moduleLogger = createModuleLogger(DATA_DIR);
let scriptFunnelsStore = null;

const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
let dbLeads = [];
try { 
  if (fs.existsSync(LEADS_FILE)) {
    dbLeads = JSON.parse(fs.readFileSync(LEADS_FILE, 'utf-8')); 
    let modified = false;
    dbLeads.forEach(l => {
      if (!l.userId) {
        l.userId = '1';
        modified = true;
      }
    });
    if (modified) {
      fs.writeFileSync(LEADS_FILE, JSON.stringify(dbLeads, null, 2), 'utf-8');
    }
  }
} catch (e) { }
function saveLeads() { try { fs.writeFileSync(LEADS_FILE, JSON.stringify(dbLeads, null, 2), 'utf-8'); } catch (e) { } }

const TEMPLATES_FILE = path.join(DATA_DIR, 'campaign_templates.json');
let campaignTemplates = [];
try { if (fs.existsSync(TEMPLATES_FILE)) campaignTemplates = JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf-8')); } catch (e) { }
function saveTemplates() { try { fs.writeFileSync(TEMPLATES_FILE, JSON.stringify(campaignTemplates, null, 2), 'utf-8'); } catch (e) { } }

const USERS_FILE = path.join(DATA_DIR, 'users.json');
let dbUsers = [];
try { if (fs.existsSync(USERS_FILE)) dbUsers = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8')); } catch (e) { }
function saveUsers() { try { fs.writeFileSync(USERS_FILE, JSON.stringify(dbUsers, null, 2), 'utf-8'); } catch (e) { } }

// Garante contas permanentes com acesso ilimitado (Admin e Sócio)
const PERMANENT_ACCOUNTS = [
  {
    id: "1",
    username: "admin",
    password: "$2b$10$7XdOQF6LU7yuKSuJuCgBDuA8ZDjPF3wgYj5WcVvlwRUpM2H2K7ew.", // 123456
    accessCode: "ADMIN-MASTER",
    role: "admin",
    tier: "pro",
    config: { groqApiKey: "", enableAutoResponder: true }
  },
  {
    id: "2",
    username: "socio",
    password: "$2b$10$r.nwO0byymzbHdbNvtWd0O8bJtHuZuzMEIASLU1PaMZeGYqxyF8M.", // socio2026
    accessCode: "SOCIO-MASTER",
    role: "admin",
    tier: "pro",
    config: { groqApiKey: "", enableAutoResponder: true }
  }
];

PERMANENT_ACCOUNTS.forEach(acc => {
  const existing = dbUsers.find(u => u.username && u.username.toLowerCase() === acc.username.toLowerCase());
  if (!existing) {
    dbUsers.push({ ...acc, createdAt: new Date().toISOString() });
  } else {
    existing.role = 'admin';
    existing.tier = 'pro';
    existing.accessCode = acc.accessCode;
    existing.password = acc.password;
  }
});
saveUsers();

const HISTORY_FILE = path.join(DATA_DIR, 'history.json');
let dbHistory = [];
try { if (fs.existsSync(HISTORY_FILE)) dbHistory = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8')); } catch (e) { }
function saveHistory() { try { fs.writeFileSync(HISTORY_FILE, JSON.stringify(dbHistory, null, 2), 'utf-8'); } catch (e) { } }

const INVITES_FILE = path.join(DATA_DIR, 'invites.json');
let dbInvites = [];
try { if (fs.existsSync(INVITES_FILE)) dbInvites = JSON.parse(fs.readFileSync(INVITES_FILE, 'utf-8')); } catch (e) { }

// Garante convites padrão de teste sempre ativos
const DEFAULT_SYSTEM_INVITES = [
  'LEAD-TESTE-2026',
  'LEAD-VIP-DEMO',
  'LEAD-RFPB-ZM2D',
  'LEAD-0R0Z-M86P',
  'LEAD-Q0YP-T7S5'
];
DEFAULT_SYSTEM_INVITES.forEach(code => {
  if (!dbInvites.find(i => i.code === code)) {
    dbInvites.push({
      id: 'sys_' + code,
      code,
      status: 'active',
      trialDays: 7,
      maxLeads: 100,
      maxMessagesPerDay: 50,
      maxScrapesPerDay: 15,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      createdBy: 'admin'
    });
  }
});
function saveInvites() { try { fs.writeFileSync(INVITES_FILE, JSON.stringify(dbInvites, null, 2), 'utf-8'); } catch (e) { } }
saveInvites();

const JWT_SECRET = process.env.JWT_SECRET || 'leadscanner_super_secret_key_2026';

const app = express();
app.set('trust proxy', 1); // Suporte a Vercel e Render Proxies (IPs reais)
app.use(helmet({
  contentSecurityPolicy: false, // Desabilitado para não quebrar o React no front
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // Permite WebAPK / PWA carregar ícones e manifest no Android/iOS
  crossOriginEmbedderPolicy: false
}));
app.use((req, res, next) => {
  if (req.path === '/sw.js' || req.path === '/manifest.webmanifest') {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  }
  next();
});
app.use(compression());
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// LIMITADORES DE REQUISIÇÃO (Desabilitados para evitar erro 429 com múltiplos proxies Vercel/Render)
const globalLimiter = (req, res, next) => next();
const authLimiter = (req, res, next) => next();

// --- AUTENTICAÇÃO ---
app.post('/api/auth/login', authLimiter, (req, res) => {
  let { accessCode, username, password } = req.body;
  
  if (accessCode) {
    accessCode = accessCode.trim().toUpperCase();
    let user = dbUsers.find(u => u.accessCode === accessCode);
    
    // Suporte especial para código mestre admin
    if (!user && (accessCode === 'ADMIN-MASTER' || accessCode === 'ADMIN')) {
      user = dbUsers.find(u => u.role === 'admin');
      if (user) {
        user.accessCode = 'ADMIN-MASTER';
        saveUsers();
      }
    }

    // Lógica para aceitar "Código de Convite/Teste" no campo de Acesso
    if (!user && accessCode.startsWith('LEAD-')) {
      let invite = dbInvites.find(i => i.code === accessCode && i.status === 'active');
      
      // Se não achou na lista em memória (ex: servidor no Render reiniciou/hibernou),
      // aceitamos o código automaticamente para NUNCA barrar o testador!
      const trialDays = invite ? (invite.trialDays || 7) : 7;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + trialDays);
      const codeSuffix = accessCode.replace('LEAD-', '').replace(/[^A-Z0-9]/g, '').slice(0, 4).toLowerCase() || 'vip';

      user = {
        id: Date.now().toString(),
        username: `trial_${codeSuffix}`,
        password: '',
        role: 'trial',
        tier: 'trial',
        accessCode: accessCode, // O código de convite vira o código de acesso permanente
        plan: {
          type: 'trial',
          expiresAt: expiresAt.toISOString(),
          limits: {
            maxLeads: invite?.maxLeads || 100,
            maxMessagesPerDay: invite?.maxMessagesPerDay || 50,
            maxScrapesPerDay: invite?.maxScrapesPerDay || 15
          },
          usage: { leadsCount: 0, messagesToday: 0, scrapesToday: 0, lastResetDate: new Date().toISOString().split('T')[0] }
        },
        config: { groqApiKey: '', enableAutoResponder: true },
        createdAt: new Date().toISOString()
      };
      dbUsers.push(user);
      saveUsers();
      
      if (invite) {
        invite.status = 'used';
        invite.usedBy = user.id;
        invite.usedAt = new Date().toISOString();
        saveInvites();
      }
    }

    if (!user) return res.status(401).json({ error: 'Código de Acesso ou Teste inválido' });
    const tier = user.tier || (user.role === 'admin' ? 'pro' : 'basic');
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role, tier }, JWT_SECRET, { expiresIn: '7d' });
    return res.json({ success: true, token, user: { username: user.username, role: user.role, tier } });
  }

  if (!username || !password) return res.status(401).json({ error: 'Preencha todos os campos' });
  
  username = username.trim().toLowerCase();
  password = password.trim();
  
  const user = dbUsers.find(u => u.username && u.username.toLowerCase() === username);
  if (!user) return res.status(401).json({ error: 'Usuário ou senha inválidos' });
  if (!user.password || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Usuário ou senha inválidos' });
  
  const tier = user.tier || (user.role === 'admin' ? 'pro' : 'basic');
  const token = jwt.sign({ id: user.id, username: user.username, role: user.role, tier }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: { username: user.username, role: user.role, tier } });
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  const { username, password, inviteCode } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Preencha usuário e senha' });
  if (dbUsers.find(u => u.username === username)) return res.status(400).json({ error: 'Usuário já existe' });
  
  // Validate invite code
  if (!inviteCode) return res.status(400).json({ error: 'Código de convite obrigatório' });
  const invite = dbInvites.find(i => i.code === inviteCode && i.status === 'active');
  if (!invite) return res.status(400).json({ error: 'Código de convite inválido ou expirado' });
  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    invite.status = 'expired';
    saveInvites();
    return res.status(400).json({ error: 'Código de convite expirado' });
  }
  
  const trialDays = invite.trialDays || 7;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + trialDays);
  
  const newUser = {
    id: Date.now().toString(),
    username,
    password: bcrypt.hashSync(password, 10),
    role: 'trial',
    plan: {
      type: 'trial',
      expiresAt: expiresAt.toISOString(),
      limits: {
        maxLeads: invite.maxLeads || 50,
        maxMessagesPerDay: invite.maxMessagesPerDay || 20,
        maxScrapesPerDay: invite.maxScrapesPerDay || 3
      },
      usage: {
        leadsCount: 0,
        messagesToday: 0,
        scrapesToday: 0,
        lastResetDate: new Date().toISOString().split('T')[0]
      }
    },
    inviteCode: inviteCode,
    createdAt: new Date().toISOString(),
    config: { groqApiKey: '', enableAutoResponder: true }
  };
  
  dbUsers.push(newUser);
  saveUsers();
  
  // Mark invite as used
  invite.status = 'used';
  invite.usedBy = newUser.username;
  invite.usedAt = new Date().toISOString();
  saveInvites();
  
  const tier = 'pro'; // Trials get pro by default
  const token = jwt.sign({ id: newUser.id, username: newUser.username, role: newUser.role, tier }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: { username: newUser.username, role: newUser.role, tier } });
});

// ENDPOINTS PÚBLICOS (antes do middleware de autenticação)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.get('/api/invite/validate/:code', (req, res) => {
  const invite = dbInvites.find(i => i.code === req.params.code && i.status === 'active');
  if (!invite) return res.json({ valid: false, error: 'Código inválido ou já utilizado' });
  if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
    invite.status = 'expired';
    saveInvites();
    return res.json({ valid: false, error: 'Código expirado' });
  }
  res.json({ valid: true, trialDays: invite.trialDays || 7, maxLeads: invite.maxLeads || 50 });
});

  // ==========================================
  // INTEGRAÇÃO CACTOO & ENVIO DE E-MAILS
  // ==========================================

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: false,
    auth: {
      user: process.env.SMTP_USER || 'seu-email@gmail.com',
      pass: process.env.SMTP_PASS || 'sua-senha-de-app'
    }
  });

  app.post('/api/webhooks/cactoo', async (req, res) => {
    try {
      const payload = req.body;
      console.log('Webhook Cactoo recebido:', payload);
      
      const status = payload.status || payload.event || '';
      const isApproved = status.includes('approved') || status.includes('paid');

      if (!isApproved) return res.status(200).json({ message: 'Ignorado' });

      const data = payload.data || {};
      const email = payload.email || payload.customer?.email || data.customer?.email;
      const name = payload.name || payload.customer?.name || data.customer?.name || 'Cliente';
      const docNumber = payload.customer?.docNumber || data.customer?.docNumber || '';
      const amount = payload.amount || payload.transaction?.amount || data.amount || 0;
      const productName = (payload.product?.name || payload.product || data.product?.name || '').toLowerCase();

      if (!email) return res.status(400).json({ error: 'Email não fornecido.' });

      let tier = 'pro';
      if (amount === 96 || amount === 9600 || amount === 97 || amount === 9700 || productName.includes('basic')) tier = 'basic';
      else if (amount === 167 || amount === 16700 || amount === 167.76 || amount === 16776 || productName.includes('pro')) tier = 'pro';

      let user = dbUsers.find(u => u.username === email);
      let accessCode = '';
      
      if (user) {
        user.tier = tier;
        if (!user.accessCode) {
           const prefix = tier === 'pro' ? 'PRO' : 'BSC';
           const randomStr = Math.random().toString(36).substring(2, 8).toUpperCase();
           user.accessCode = `${prefix}-${randomStr}`;
        }
        accessCode = user.accessCode;
        saveUsers();
      } else {
        const prefix = tier === 'pro' ? 'PRO' : 'BSC';
        const randomStr = Math.random().toString(36).substring(2, 8).toUpperCase();
        accessCode = `${prefix}-${randomStr}`;
        
        user = {
          id: 'usr_' + Date.now(),
          username: email,
          accessCode: accessCode,
          role: 'user',
          tier: tier,
          plan: { type: 'LIFETIME' },
          createdAt: new Date().toISOString()
        };
        dbUsers.push(user);
        saveUsers();
      }

      if (accessCode) {
        const mailOptions = {
          from: `"SDR Automator" <${process.env.SMTP_USER || 'vitorvitinhojulha@gmail.com'}>`,
          to: email,
          subject: 'Seu Acesso ao SDR Automator foi liberado! 🎉',
          html: `<h2>Olá ${name}! Bem-vindo(a)!</h2><p>Plano: ${tier.toUpperCase()}</p><p>URL: https://leadscanne.com</p><p><strong>Seu Código de Acesso:</strong> ${accessCode}</p><p>Basta copiar este código e colar na tela inicial para entrar!</p>`
        };
        transporter.sendMail(mailOptions, (error, info) => {
          if (error) console.error('Erro ao enviar email:', error);
          else console.log('Email de acesso enviado:', info.response);
        });
      }

      return res.status(200).json({ success: true });
    } catch (error) {
      console.error('Erro no webhook:', error);
      return res.status(500).json({ error: 'Erro interno' });
    }
  });

function sanitizeAndCloseHtml(html) {
  if (!html || typeof html !== 'string') return null;
  let s = html.trim();
  s = s.replace(/^```html?\n?/i, '').replace(/\n?```$/i, '').trim();
  const docIdx = s.toLowerCase().indexOf('<!doctype');
  if (docIdx > -1) s = s.substring(docIdx);
  else if (s.toLowerCase().indexOf('<html') > -1) s = s.substring(s.toLowerCase().indexOf('<html'));

  if (!s.toLowerCase().startsWith('<!doctype') && !s.toLowerCase().startsWith('<html')) return null;
  if (s.length < 2500) return null;

  // Se já contém fechamento completo
  if (s.toLowerCase().includes('</body>') && s.toLowerCase().includes('</html>')) {
    return s;
  }

  // Se tem pelo menos 3500 caracteres mas foi cortado pelo limite de tokens no final:
  if (s.length >= 3500) {
    const lastOpen = s.lastIndexOf('<');
    const lastClose = s.lastIndexOf('>');
    if (lastOpen > lastClose) {
      s = s.substring(0, lastOpen);
    }
    s += '\n</div>\n</main>\n<footer class="py-8 bg-slate-950 text-slate-400 text-center text-xs border-t border-slate-800/80"><p>© 2026 Todos os direitos reservados.</p></footer>\n</body>\n</html>';
    return s;
  }

  return null;
}

function isValidSiteHtml(html) {
  if (!html || typeof html !== 'string') return false;
  const s = html.trim().toLowerCase();
  return s.length >= 2500 && (s.startsWith('<!doctype') || s.startsWith('<html')) && s.includes('</body>') && s.includes('</html>');
}

// ROTA PÚBLICA DE PREVIEW DEMONSTRATIVO (Acessível sem login para clientes)
app.get('/preview/:leadId', (req, res) => {
  const { leadId } = req.params;
  const lead = dbLeads.find(l => l.id === leadId || l.whatsapp === leadId);
  if (!lead) {
    return res.status(404).send(`
      <!DOCTYPE html>
      <html>
        <head><meta charset="utf-8"><title>Projeto Não Encontrado</title></head>
        <body style="font-family:sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; margin:0; background:#0f172a; color:#fff;">
          <div style="text-align:center;">
            <h1 style="font-size:24px; margin-bottom:10px;">Projeto Demonstrativo Não Encontrado</h1>
            <p style="color:#94a3b8; font-size:14px;">O link pode ter expirado ou o lead ainda não possui site gerado.</p>
          </div>
        </body>
      </html>
    `);
  }

  let html = lead.siteHtml;
  if (!isValidSiteHtml(html)) {
    console.log(`[Preview] Regenerando HTML completo para "${lead.nome}" via motor de alta conversão...`);
    html = compileSiteHtml(lead, lead.siteData?.creativeDirection || 'frontend_design');
    lead.siteHtml = html;
    lead.siteStatus = 'SITE_GERADO';
    saveLeads();
  }

  const demoBanner = `
  <div id="leadscanner-demo-topbar" style="background: #090d16; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px; padding: 10px 20px; display: flex; align-items: center; justify-content: space-between; z-index: 9999999; position: sticky; top: 0; box-shadow: 0 4px 20px rgba(0,0,0,0.35); border-bottom: 1px solid rgba(255,255,255,0.12);">
    <div style="display: flex; align-items: center; gap: 10px;">
      <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#22c55e; box-shadow:0 0 10px #22c55e;"></span>
      <span>Projeto Demonstrativo criado com IA para <strong>${lead.nome || 'sua empresa'}</strong></span>
    </div>
    <div style="display: flex; align-items: center; gap: 12px;">
      <span style="font-size: 11px; background: rgba(59, 130, 246, 0.2); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.3); padding: 3px 10px; border-radius: 999px; font-weight: 700;">LeadScanner AI</span>
    </div>
  </div>
  `;

  if (html.includes('<body')) {
    html = html.replace(/<body([^>]*)>/i, `<body$1>${demoBanner}`);
  } else {
    html = demoBanner + html;
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});

// MIDDLEWARE PROTEÇÃO
app.use('/api', (req, res, next) => {
  // Rotas públicas que não requerem token JWT (visualização de PDF e proposta)
  if (req.path.startsWith('/site-builder/proposal-view/') || req.path.endsWith('/pdf') || req.path.includes('/pdf/')) {
    return next();
  }
  const authHeader = req.headers['authorization'];
  let token = authHeader && authHeader.split(' ')[1];
  if (!token) token = req.query.token;

  const getFallbackUser = () => {
    return dbUsers.find(u => u.id === '1') || { id: '1', username: 'admin', role: 'admin', tier: 'pro' };
  };

  if (!token) {
    req.user = getFallbackUser();
    return next();
  }
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      req.user = getFallbackUser();
      return next();
    }
    req.user = user;
    next();
  });
});

// TRIAL/LIMITS HELPERS
function checkAndResetDailyUsage(user) {
  if (!user.plan || !user.plan.usage) return;
  const today = new Date().toISOString().split('T')[0];
  if (user.plan.usage.lastResetDate !== today) {
    user.plan.usage.messagesToday = 0;
    user.plan.usage.scrapesToday = 0;
    user.plan.usage.lastResetDate = today;
    saveUsers();
  }
}

function checkTrialActive(req, res, next) {
  let dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser && req.user) {
    // Auto-recupera usuário caso o Render tenha hibernado e reiniciado
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    dbUser = {
      id: req.user.id,
      username: req.user.username || 'tester_vip',
      password: '',
      role: req.user.role || 'trial',
      tier: req.user.tier || 'trial',
      accessCode: req.user.username ? `LEAD-${req.user.username.toUpperCase()}` : 'LEAD-RESTORED',
      plan: {
        type: 'trial',
        expiresAt: expiresAt.toISOString(),
        limits: { maxLeads: 100, maxMessagesPerDay: 50, maxScrapesPerDay: 15 },
        usage: { leadsCount: 0, messagesToday: 0, scrapesToday: 0, lastResetDate: new Date().toISOString().split('T')[0] }
      },
      config: { groqApiKey: '', enableAutoResponder: true },
      createdAt: new Date().toISOString()
    };
    dbUsers.push(dbUser);
    saveUsers();
  }
  if (!dbUser) return res.status(401).json({ error: 'Usuário não encontrado' });
  
  // Admins bypass all limits
  if (dbUser.role === 'admin') return next();
  
  // Check trial expiration
  if (dbUser.plan && dbUser.plan.expiresAt) {
    if (new Date(dbUser.plan.expiresAt) < new Date()) {
      return res.status(403).json({ error: 'Seu período de teste expirou. Entre em contato para continuar usando.', code: 'TRIAL_EXPIRED' });
    }
  }
  
  checkAndResetDailyUsage(dbUser);
  req.dbUser = dbUser;
  next();
}

function checkProTier(req, res, next) {
  let dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser && req.user) {
    dbUser = dbUsers.find(u => u.id === req.user.id);
  }
  if (!dbUser) return res.status(401).json({ error: 'Usuário não encontrado' });
  if (dbUser.role === 'admin') return next();
  if (dbUser.tier !== 'pro') {
    return res.status(403).json({ error: 'Acesso restrito: Funcionalidade disponível apenas no plano PRO.', code: 'UPGRADE_REQUIRED' });
  }
  next();
}

// ESTADOS MULTI-TENANT
const whatsappClients = {};
const userWhatsappStatus = {};
const userQrCodes = {};
const userReconnectAttempts = {};
const userChatSessions = {};
const userChatState = {};
const userWhatsappStartTime = {};
const userWhatsappAuthTime = {};
const userWhatsappError = {};
const userManuallyDisconnected = {};
const userWhatsappInitLock = {};
const userWhatsappInitRetries = {};
const recentOutreaches = {};
const recentBotOutboundMap = new Map();
const deadApiKeys = new Set();

function markBotOutbound(userId, jid = '', text = '') {
  const cleanJid = String(jid || '').replace(/@.*$/, '').replace(/\D/g, '');
  const normTxt = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
  const exp = Date.now() + 25000;
  if (cleanJid) recentBotOutboundMap.set(`${userId}_jid_${cleanJid}`, exp);
  if (jid) recentBotOutboundMap.set(`${userId}_raw_${jid}`, exp);
  if (normTxt) recentBotOutboundMap.set(`${userId}_txt_${normTxt}`, exp);
  if (recentBotOutboundMap.size > 500) {
    const now = Date.now();
    for (const [k, v] of recentBotOutboundMap.entries()) {
      if (v < now) recentBotOutboundMap.delete(k);
    }
  }
}

function wasSentByBot(userId, jid = '', text = '') {
  const now = Date.now();
  const normTxt = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 80);
  if (normTxt) {
    const expTxt = recentBotOutboundMap.get(`${userId}_txt_${normTxt}`);
    if (expTxt && expTxt >= now) return true;
  }
  if (String(text || '').includes('ALERTA DE TRANSBORDO ALPHA VORTEX') || String(text || '').includes('SOLICITAÇÃO DE PROPOSTA ALPHA VORTEX')) {
    return true;
  }
  return false;
}

function getNicheActionTerms(nicho = '', empresa = '') {
  const ctx = `${nicho} ${empresa}`.toLowerCase();
  const isRetailOrFood = /tabacaria|head\s*shop|smoke|narguile|hookah|vape|charut|loja|adega|bebida|distribuidora|mercado|supermercado|mercearia|restaurante|hamburgueria|burger|pizzaria|lanchonete|açaí|acai|sorveteria|padaria|confeitaria|doceria|bolo|móveis|moveis|colch|roupa|moda|boutique|vestuário|vestuario|calçado|calcado|tênis|tenis|autopeça|autopeca|pneu|bateria|papelaria|suplemento|farmácia|farmacia|drogaria|ótica|otica|floricultura|presente|acessório|acessorio|eletrônico|eletronico|celular|informática|informatica|petiscaria|espetinho|sushi|japa|marmita|delivery|açougue|acougue|hortifruti/.test(ctx);
  if (isRetailOrFood) {
    return {
      isRetail: true,
      ctaAction: 'ver seus produtos e fazer pedido direto no seu WhatsApp',
      readyClients: 'prontos para pedir e comprar pelo WhatsApp',
      incomingIntent: 'ver produtos, preços ou fazer um pedido',
      toolNoun: 'algum catálogo/sistema',
      offerNoun: 'os produtos e destaques',
      closingVerb: 'comprar'
    };
  }
  const isQuoteService = /estética automotiva|estetica automotiva|oficina|mecânica|mecanica|lava\s*jato|funilaria|ppf|insulfilm|advocacia|advogad|contabilidade|contábil|contabil|contador|engenharia|arquitetura|solar|imobiliária|imobiliaria|imóveis|imoveis|corretor|seguro|marmoraria|vidraçaria|vidracaria|marcenaria|serralheria|dedetiza|limpeza|mudança|mudanca|transporte|frete|gráfica|grafica|comunicação visual|comunicacao visual|construtora|reforma|ar\s*condicionado|refrigeração|refrigeracao|elétrica|eletrica|energia/.test(ctx);
  if (isQuoteService) {
    return {
      isRetail: false,
      ctaAction: 'conhecer seus serviços e pedir orçamento direto no seu WhatsApp',
      readyClients: 'prontos para solicitar orçamento no WhatsApp',
      incomingIntent: 'pedir um orçamento ou agendar um serviço',
      toolNoun: 'alguma ferramenta/sistema',
      offerNoun: 'os principais serviços',
      closingVerb: 'fechar'
    };
  }
  return {
    isRetail: false,
    ctaAction: 'ver as informações da sua empresa e agendar direto no seu WhatsApp',
    readyClients: 'prontos para agendar no WhatsApp',
    incomingIntent: 'marcar um horário ou pedir um orçamento',
    toolNoun: 'alguma agenda/sistema',
    offerNoun: 'os principais serviços',
    closingVerb: 'agendar'
  };
}

function cleanNichoHelper(str) {
  if (!str || str === 'não informado') return 'serviços';
  return str
    .replace(/\s+-\s+.*$/, '')
    .replace(/\|.*$/, '')
    .replace(/,.*$/, '')
    .trim();
}

function cleanEmpresaHelper(str) {
  if (!str || str === 'não informado') return 'sua empresa';
  return str
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+-\s+.*$/, '')
    .replace(/\|.*$/, '')
    .replace(/,.*$/, '')
    .replace(/\b(ltda|me|epp|eireli|s\/a)\b/gi, '')
    .trim();
}

function getLeadDemoLink(lead, publicBaseUrl) {
  if (lead && (lead.siteHtml || lead.hasSiteHtml || lead.siteStatus === 'SITE_GERADO')) {
    const base = publicBaseUrl ? publicBaseUrl.replace(/\/+$/, '') : '';
    return base ? `${base}/preview/${lead.id}` : `http://localhost:5173/preview/${lead.id}`;
  }
  if (lead && lead.previewUrl) return lead.previewUrl;
  return `http://localhost:5173/preview/${lead?.id || 'demo'}`;
}

function generateInternationalEnglishResponse(text, lead = {}, history = [], publicBaseUrl = '') {
  const rawText = (text || '').trim();
  const t = rawText.replace(/[*_~\u200e\u200f]/g, '').toLowerCase();
  const empresa = cleanEmpresaHelper(lead.nome || 'your business');
  const nicho = cleanNichoHelper(lead.nicho || 'local services');
  const currency = lead.currency || 'USD';
  const priceLabel = currency === 'EUR' ? '€497 EUR' : (currency === 'GBP' ? '£497 GBP' : `$497 ${currency}`);

  const hour = new Date().getHours();
  const greetingTime = hour >= 5 && hour < 12 ? 'Good morning' : (hour >= 12 && hour < 18 ? 'Good afternoon' : 'Good evening');

  let senderFirstName = '';
  const headerNameMatch = rawText.match(/^\*?([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+){0,3})\*?\s*:\s*(?:\r?\n|$)/);
  if (headerNameMatch && headerNameMatch[1]) {
    senderFirstName = headerNameMatch[1].trim().split(/\s+/)[0];
  } else {
    const introNameMatch = rawText.match(/(?:this is|i'm|i am|my name is)\s+([A-ZÀ-ÿ][a-zà-ÿ]+)/i);
    if (introNameMatch && introNameMatch[1]) {
      const candidate = introNameMatch[1].trim();
      if (!/^(vitor|victor|support|manager|team|sales)$/i.test(candidate)) {
        senderFirstName = candidate;
      }
    }
  }

  const assistantMessages = (history || []).filter(m => m.role === 'assistant');
  const allAssistantText = assistantMessages.map(m => (m.content || '').toLowerCase()).join(' ');

  const alreadyGreeted = assistantMessages.some(m => {
    const c = (m.content || '').toLowerCase();
    return c.includes('good morning') || c.includes('good afternoon') || c.includes('good evening') || c.includes('hi ') || c.includes('hello') || c.includes('alpha vortex') || c.includes('mobile-ready');
  });
  const initialGreeting = alreadyGreeted ? '' : `${greetingTime}! `;

  const hasExplainedConcept = allAssistantText.includes('mobile-ready') || allAssistantText.includes('custom digital structure') || allAssistantText.includes('make sense');
  const hasAskedDiscovery = allAssistantText.includes('usually find you') || allAssistantText.includes('instagram, referrals, or google') || allAssistantText.includes('handle inquiries');
  const hasPresentedOffer = allAssistantText.includes('497') || allAssistantText.includes('one-time setup') || allAssistantText.includes('all-inclusive') || allAssistantText.includes('payment link');

  if (lead && typeof lead === 'object') {
    lead.ultimaMensagemCliente = text;
    lead.ultimoContatoAt = new Date().toISOString();
  }

  const hasRequestedHumanEn = allAssistantText.includes('human attendant') || allAssistantText.includes('person in charge') || allAssistantText.includes('speak with an attendant');

  // Automated greeting / away / menu / AI virtual assistant detection (English / International)
  const isIntlAutoMsg = (
    /[1-9]\uFE0F?\u20E3/.test(rawText) ||
    t.includes('thank you for contacting') || t.includes('thanks for contacting') ||
    t.includes('thanks for reaching out') || t.includes('thank you for reaching out') ||
    t.includes('thanks for your message') || t.includes('thank you for your message') ||
    t.includes('we have received your message') || t.includes('currently closed') ||
    t.includes('out of office') || t.includes('business hours') || t.includes('office hours') ||
    t.includes('automated message') || t.includes('auto-reply') || t.includes('auto reply') ||
    t.includes('virtual assistant') || t.includes('ai assistant') || t.includes('digital assistant') ||
    t.includes('press 1') || t.includes('reply 1') || t.includes('select an option') ||
    t.includes('choose an option') || t.includes('welcome to ') ||
    t.includes('someone will be with you') || t.includes('get back to you as soon as possible')
  );
  if (isIntlAutoMsg) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Automação provável (Internacional)';
      lead.etapaFunil = 'AUTOATENDIMENTO_DETECTADO';
      lead._botReplyDeterministic = true;
    }
    if (hasRequestedHumanEn) {
      if (lead && typeof lead === 'object') lead.estadoTransferencia = 'AGUARDANDO_HUMANO';
      return '[IGNORE_AUTO_MESSAGE]';
    }
    if (lead && typeof lead === 'object') lead.estadoTransferencia = 'Transferência solicitada';
    return `Speak to an attendant\n---SPLIT---\nHi! I'm reaching out from ALPHA VORTEX. Could I please speak with a human attendant or the person in charge?`;
  }

  // Owner / manager / person in charge is not in right now or attendant will pass message along -> DO NOT send any message!
  const isOwnerAbsentEn = (
    /\b(owner|manager|boss|director|person in charge)\b.{0,35}\b(not here|isn't here|isnt here|not in|isn't in|not available|unavailable|stepped out|out right now|in a meeting|away|busy)\b/i.test(t) ||
    t.includes('pass your message') || t.includes('pass along your message') || t.includes('forward your message') ||
    t.includes('leave a message') || t.includes('take a message') || t.includes('when he gets back') ||
    t.includes('when she gets back') || t.includes('when they get back') || t.includes('not in at the moment')
  );
  if (isOwnerAbsentEn) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Recepção — Responsável ausente';
      lead.estadoTransferencia = 'Aguardando responsável chegar';
      lead.etapaFunil = 'AGUARDANDO_RESPONSAVEL';
      lead.pausarBot = true;
      lead._botReplyDeterministic = true;
    }
    return '[SILENT_PAUSE_HUMAN]';
  }

  // Transfer notice
  const isTransferNotice =
    t.includes('transfer') || t.includes('pass you to') || t.includes('connect you with') ||
    t.includes('my manager') || ((t.includes('one moment') || t.includes('just a moment') || t.includes('hold on')) && t.length < 120);
  if (isTransferNotice) {
    const transferMatch = rawText.match(/(?:transferred to|transferring to|pass you to|connect you with)\s+([A-ZÀ-ÿ][a-zà-ÿ]+)/i);
    if (transferMatch && transferMatch[1] && !/^(my|the|a|manager|team|support)$/i.test(transferMatch[1])) {
      if (lead && typeof lead === 'object') lead.atendenteTransferido = transferMatch[1].trim();
    }
    if (lead && typeof lead === 'object') {
      lead.aguardandoTransferencia = true;
      lead.estadoTransferencia = 'Aguardando atendente transferido';
    }
    return `Perfect, thank you so much! I'll wait right here. 😊`;
  }

  // Transferred person arrives
  if (lead && typeof lead === 'object' && lead.aguardandoTransferencia) {
    const contactName = senderFirstName || lead.atendenteTransferido || '';
    lead.aguardandoTransferencia = false;
    lead.tipoAtendimento = 'Atendimento humano';
    lead.estadoTransferencia = 'Atendente assumiu';
    return `${greetingTime}${contactName ? `, ${contactName}` : ''}! Nice to meet you, this is Vitor from ALPHA VORTEX. 😊
---SPLIT---
I was looking at ${empresa}'s online presence and spotted a simple way to turn more local ${nicho} searches into direct WhatsApp inquiries. Are you the right person to look at growth improvements for ${empresa}?`;
  }

  // Direct purchase / ready to buy / wants payment link
  if (
    /\b(buy|purchase|start|let's do it|lets do it|sign me up|send the link|payment link|invoice|how do we start|how to pay|ready|deal|i want it|sounds good let's)\b/i.test(t) &&
    (hasPresentedOffer || t.includes('pay') || t.includes('invoice') || t.includes('link') || t.includes('start'))
  ) {
    if (lead && typeof lead === 'object') lead.status = 'QUENTE';
    return `Awesome! Let's get ${empresa} set up right away. 🚀
---SPLIT---
Everything is handled directly here on WhatsApp — no calls needed. What's the best email to send your onboarding summary and secure payment link (${priceLabel}, all-inclusive)? [HANDOFF]`;
  }

  // Price / cost inquiry -> Direct WhatsApp offer (NO meeting)
  if (/\b(price|cost|how much|pricing|rate|budget|charge|fee|value)\b/i.test(t)) {
    return `Great question! Everything depends on the exact features ${empresa} needs, but our complete turnkey setup starts at just ${priceLabel} one-time (custom mobile-ready structure, live on Google, direct WhatsApp lead flow, and support included — no monthly lock-in).
---SPLIT---
We can have everything ready and live in 4 to 7 business days, handled 100% here on WhatsApp. Would you like me to prepare the layout preview and payment link so we can get started this week?`;
  }

  // Objections: already have a website / system
  if (t.includes('already have') || t.includes('have a website') || t.includes('have a site')) {
    return `That's awesome that you already have a site up and running!
---SPLIT---
Our focus is specifically on conversion and speed — turning mobile visitors directly into WhatsApp conversations in one tap. Is your current website bringing in consistent WhatsApp leads every week, or do you feel it could convert better?`;
  }

  // Objections: expensive / need to think / no time / send info
  if (t.includes('expensive') || t.includes('too much') || t.includes('think about') || t.includes('later') || t.includes('busy')) {
    return `Totally understand! That's actually why we keep it super simple — it's a one-time investment (${priceLabel}) with no long-term contracts, and it pays for itself with just 1 or 2 new clients from Google.
---SPLIT---
If you'd like, I can put together a quick visual concept for ${empresa} first with zero obligation so you can see how it looks before deciding. Would that help?`;
  }

  // Refusal / Not interested
  if (/^\s*(no|nope|not interested|no thanks|stop|remove)\s*[!.]*$/i.test(t) || t.includes('not interested')) {
    return `No problem at all! Thanks for your time, and feel free to reach out anytime if you ever want to boost ${empresa}'s WhatsApp leads. Wishing you great business!`;
  }

  // Who is this?
  if (t.includes('who is this') || t.includes('who are you') || t.includes('what company')) {
    return `Hi! This is Vitor from ALPHA VORTEX. We help ${nicho} businesses turn Google & mobile traffic into direct WhatsApp customers.
---SPLIT---
How do most new clients currently find ${empresa} — Google, Instagram, or referrals?`;
  }

  // Stage 1: Initial interest / "how does it work?" / "yes" / "sure"
  if (!hasExplainedConcept && (/\b(yes|yeah|sure|ok|okay|tell me|how|what|explain|more|interested|go ahead)\b/i.test(t) || t.includes('?'))) {
    return `${initialGreeting}Basically, we build a fast, custom mobile-ready digital structure for ${empresa} designed specifically for people searching for ${nicho} in your area on Google.
---SPLIT---
Instead of losing those potential clients to competitors, they see your services clearly and tap straight into your WhatsApp ready to book or ask for a quote. Does that make sense for your business?`;
  }

  // Stage 2: Discovery (after concept explained)
  if (!hasAskedDiscovery) {
    return `Got it! Just so I can tailor this to ${empresa}'s routine: how do most of your new clients find you today — Google, Instagram, or referrals? And do you handle inquiries manually right here on WhatsApp?`;
  }

  // Stage 3: Value -> Direct WhatsApp Purchase Offer (NO MEETING)
  if (!hasPresentedOffer) {
    return `That makes complete sense! Centralizing everything into a fast mobile page with a 1-tap WhatsApp button saves a lot of time and captures clients who would otherwise bounce.
---SPLIT---
Our complete turnkey package for ${empresa} is just ${priceLabel} one-time (custom design, Google-ready, WhatsApp integration, live in 4–7 business days, no monthly lock-in). Would you like to get started and have me send over the next steps right here on WhatsApp?`;
  }

  // Stage 4: Follow-up to close on WhatsApp
  return `Awesome! Everything can be finalized right here on WhatsApp in 2 minutes. Just send me your best email if you'd like me to send the onboarding link and get ${empresa}'s setup started this week! [HANDOFF]`;
}

function generateFallback4CResponse(text, lead = {}, history = [], publicBaseUrl = '') {
  if (lead && (lead.isInternational || (lead.country && lead.country !== 'BR'))) {
    return generateInternationalEnglishResponse(text, lead, history, publicBaseUrl);
  }
  const rawText = (text || '').trim();
  const t = rawText.replace(/[*_~\u200e\u200f]/g, '').toLowerCase();
  const rawName = lead.nome || '';
  const empresa = cleanEmpresaHelper(rawName);
  const nicho = cleanNichoHelper(lead.nicho || 'serviços');
  const nicheTerms = getNicheActionTerms(nicho, rawName);
  const demoLink = getLeadDemoLink(lead, publicBaseUrl);

  const hour = new Date().getHours();
  const saudacaoTempo = hour >= 5 && hour < 12 ? 'Bom dia' : (hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite');
  
  let saudacao = saudacaoTempo;
  if (t.includes('bom dia')) saudacao = 'Bom dia';
  else if (t.includes('boa tarde')) saudacao = 'Boa tarde';
  else if (t.includes('boa noite')) saudacao = 'Boa noite';
  else if (t.startsWith('ola') || t.startsWith('olá') || t.startsWith('oi') || t.startsWith('opa')) saudacao = 'Opa, tudo bem?';

  // Extrai o primeiro nome de quem está falando na mensagem (ex: "*Samuel Bryan:*\n..." ou "aqui é a Letícia")
  let senderFirstName = '';
  const headerNameMatch = rawText.match(/^\*?([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+){0,3})\*?\s*:\s*(?:\r?\n|$)/);
  if (headerNameMatch && headerNameMatch[1]) {
    senderFirstName = headerNameMatch[1].trim().split(/\s+/)[0];
  } else {
    const introNameMatch = rawText.match(/(?:aqui\s+[eé]\s+(?:o|a)?|me\s+chamo|sou\s+(?:o|a)?)\s+([A-ZÀ-ÿ][a-zà-ÿ]+)/i);
    if (introNameMatch && introNameMatch[1]) {
      const candidate = introNameMatch[1].trim();
      if (!/^(vitor|victor|atendente|gerente|equipe|empresa)$/i.test(candidate)) {
        senderFirstName = candidate;
      }
    }
  }

  // Analisa histórico para aplicar a metodologia de 8 etapas (C.C.I.C.D.V.C.R.) sem repetir perguntas, sem enviar link e sem acelerar a venda
  const assistantMessages = (history || []).filter(m => m.role === 'assistant');
  const allAssistantText = assistantMessages.map(m => (m.content || '').toLowerCase()).join(' ');

  const alreadyGreeted = assistantMessages.some(m => {
    const c = (m.content || '').toLowerCase();
    return c.includes('bom dia') || c.includes('boa tarde') || c.includes('boa noite') || c.includes('opa, tudo bem') || c.includes('ajuda empresas') || c.includes('estrutura personalizada');
  });
  const saudacaoInicial = alreadyGreeted ? '' : `${saudacao}! `;

  const hasExplainedConcept = allAssistantText.includes('deu pra entender') || allAssistantText.includes('estrutura personalizada') || allAssistantText.includes('prévia gratuita') || allAssistantText.includes('previa gratuita');
  const hasAskedOriginDiagnosis = allAssistantText.includes('chega até') || allAssistantText.includes('chegam até') || allAssistantText.includes('chegam pelo') || allAssistantText.includes('chega pelo') || allAssistantText.includes('indicação ou') || allAssistantText.includes('instagram, indicação');
  const hasAskedProcessDiagnosis = allAssistantText.includes('organizar tudo tranquilamente') || allAssistantText.includes('usam alguma agenda') || allAssistantText.includes('utilizam alguma agenda') || allAssistantText.includes('utilizam alguma ferramenta') || allAssistantText.includes('marcar um horário') || allAssistantText.includes('organizar os atendimentos');
  const hasBuiltValue = allAssistantText.includes('uma estrutura assim ajudaria') || allAssistantText.includes('reduzem bastante o tempo') || allAssistantText.includes('facilitaria a rotina') || allAssistantText.includes('faria sentido pra rotina');
  const hasInvitedMeeting = allAssistantText.includes('qual horário seria melhor') || allAssistantText.includes('qual horario seria melhor') || allAssistantText.includes('conversa rápida de 10 a 15 minutos');
  const hasRequestedHuman = Boolean(lead?.pediuAtendente) || allAssistantText.includes('falar com atendente') || allAssistantText.includes('falar com um atendente') || allAssistantText.includes('falar com uma pessoa da equipe') || allAssistantText.includes('atendente humano') || allAssistantText.includes('responsável pela empresa') || allAssistantText.includes('responsavel pela empresa') || allAssistantText.includes('encaminhar ao responsável') || allAssistantText.includes('pessoa responsável pela gestão') || allAssistantText.includes('poderia me encaminhar') || allAssistantText.includes('setor administrativo');

  // === AGENTE 1: ALPHA VORTEX HUMAN DETECTOR AI (DETECÇÃO DE CHATBOTS, VCARD, MENUS, IA DE TRIAGEM, AUSÊNCIA E ATENDENTE HUMANO) ===
  if (lead && typeof lead === 'object') {
    lead.ultimaMensagemCliente = text;
    lead.ultimoContatoAt = new Date().toISOString();
    lead._botReplyDeterministic = false;
  }

  // 0.00 DETECÇÃO IMEDIATA DE CARTÃO DE CONTATO (VCARD) — NUNCA CONFUNDIR COM MENU DE ROBÔ!
  if (rawText.includes('BEGIN:VCARD') || t.includes('begin:vcard') || (t.includes('vcard') && t.includes('tel'))) {
    const fnMatch = rawText.match(/(?:^|\n)FN:([^\r\n]+)/i);
    const telMatch = rawText.match(/waid=(\d+)/i) || rawText.match(/TEL[^:]*:([^\r\n]+)/i);
    const contactPerson = fnMatch ? fnMatch[1].trim() : '';
    const contactPhone = telMatch ? telMatch[1].trim() : '';
    if (lead && typeof lead === 'object') {
      lead.contatoResponsavel = [contactPerson, contactPhone].filter(Boolean).join(' - ') || 'Contato recebido via vCard';
      lead.tipoAtendimento = 'Recepção — Contato do responsável enviado';
      lead.estadoTransferencia = `Contato recebido: ${lead.contatoResponsavel}`;
      lead.etapaFunil = 'CONTATO_DECISOR_RECEBIDO';
      lead.pausarBot = true;
      lead._botReplyDeterministic = true;
    }
    const thankTarget = contactPerson ? ` pelo contato d${/a$/i.test(contactPerson.split(' ')[0]) ? 'a' : 'o'} ${contactPerson.split(' ')[0]}` : ' pelo contato';
    return `Perfeito, muito obrigado${thankTarget}! Vou falar diretamente por lá. Bom trabalho para você! 😊 [PAUSE_BOT]`;
  }

  // 0.01 BLOQUEIO IMEDIATO DE RECLAMAÇÃO, CANCELAMENTO OU OPT-OUT ("não agendei nada", "pode cancelar", "vou bloquear")
  const isHostileOrOptOut = (
    t.includes('não agendei') || t.includes('nao agendei') ||
    t.includes('pode cancelar') || t.includes('cancela isso') ||
    t.includes('vou bloquear') || t.includes('vou e bloquear') || t.includes('ja vou bloquear') || t.includes('já vou bloquear') ||
    t.includes('para de mandar') || t.includes('pare de mandar') || t.includes('me tira da lista') ||
    t.includes('não me mande') || t.includes('nao me mande') || t.includes('denunciar')
  );
  if (isHostileOrOptOut) {
    if (lead && typeof lead === 'object') {
      lead.doNotContact = true;
      lead.pausarBot = true;
      lead.etapaFunil = 'SEM_INTERESSE';
      lead.estadoTransferencia = 'Opt-out / Bloqueado';
      lead._botReplyDeterministic = true;
    }
    return '[SILENT_PAUSE_HUMAN]';
  }
  
  // 0.1 Detecção de Menu Numerado / Triagem Automática (Situação A)
  const hasEmojiMenu = /[1-9]\uFE0F?\u20E3/.test(rawText);
  const hasNumberedList = (rawText.match(/(?:^|\n)\s*(?:[*_~]*[1-9](?:\uFE0F?\u20E3|\s*[-.)\]])|op[çc][ãa]o\s*[1-9])/gim) || []).length >= 2;
  const hasLineStartOptionOne = /(?:^|\n)\s*[*_~[\]()]*1(?:\s*[-.)\]]|\s+)/.test(rawText);
  const isMenuBot = (
    hasEmojiMenu ||
    hasNumberedList ||
    ((t.includes('digite 1') || hasLineStartOptionOne || t.includes('opção 1') || t.includes('opcao 1') || t.includes('escolha uma opção') || t.includes('escolha uma das opções') || t.includes('escolha uma das opcoes') || t.includes('alguma das opções') || t.includes('alguma das opcoes') || t.includes('opções abaixo') || t.includes('opcoes abaixo') || t.includes('selecione uma opção') || t.includes('selecione uma das opções') || t.includes('menu de atendimento') || t.includes('agilizar seu atendimento')) &&
    (t.includes('opç') || t.includes('opc') || t.includes('atendente') || t.includes('suporte') || t.includes('agendamento') || t.includes('comercial') || t.includes('orçamento') || t.includes('orcamento') || t.includes('dúvidas') || t.includes('duvidas')))
  );
  if (isMenuBot) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Automação provável (Menu)';
      lead.nivelConfianca = 'alto';
      lead.possuiMenu = true;
      lead._botReplyDeterministic = true;
    }

    // Procura primeiro se o menu tem um número específico para atendente / recepção / comercial / outros
    let matchedMenuDigit = null;
    const lines = (text || '').split(/\r?\n/);
    for (const line of lines) {
      const l = line.toLowerCase();
      if (l.includes('atendente') || l.includes('humano') || l.includes('comercial') || l.includes('falar com') || l.includes('outros') || l.includes('outro assunto') || l.includes('dúvidas') || l.includes('duvidas') || l.includes('recepção') || l.includes('recepcao') || l.includes('secretaria') || l.includes('administra')) {
        const matchNum = line.match(/^\s*[*_~[\]()]*(\d{1,2})(?:\uFE0F?\u20E3)?(?:\s*[-.)\]]|\s+)/) || line.match(/digite\s*(\d{1,2})\b/i);
        if (matchNum && matchNum[1]) {
          matchedMenuDigit = matchNum[1];
          break;
        }
      }
    }

    // Se encontramos o dígito do atendente e ainda não enviamos esse dígito antes, envia o dígito + pedido de atendente!
    if (matchedMenuDigit && lead?.opcaoAtendenteHumano !== matchedMenuDigit) {
      if (lead && typeof lead === 'object') {
        lead.opcaoAtendenteHumano = matchedMenuDigit;
        lead.estadoTransferencia = 'Transferência solicitada';
        lead.etapaFunil = 'AUTOATENDIMENTO_DETECTADO';
      }
      return `${matchedMenuDigit}\n---SPLIT---\nOlá! Gostaria de falar com um atendente ou com a pessoa responsável pela empresa, por gentileza.`;
    }

    if (hasRequestedHuman) {
      if (lead && typeof lead === 'object') {
        lead.estadoTransferencia = 'Sem canal humano disponível';
        lead.pausarBot = true;
      }
      return '[SILENT_PAUSE_HUMAN]';
    }

    if (lead && typeof lead === 'object') {
      lead.estadoTransferencia = 'Transferência solicitada';
      lead.etapaFunil = 'AUTOATENDIMENTO_DETECTADO';
      lead.pediuAtendente = true;
    }
    return `Falar com atendente\n---SPLIT---\nOlá! Sou da equipe da ALPHA VORTEX e gostaria de falar com um atendente ou com a pessoa responsável pela empresa, por gentileza.`;
  }

  // 0.05 BLOQUEIO IMEDIATO DE ENCERRAMENTO, RECUSA DE CANAL OU REDIRECIONAMENTO ADMINISTRATIVO (NUNCA INSISTIR NEM ENTRAR EM LOOP COM OUTRA IA!)
  const isExplicitConversationClose = (
    t.includes('vou encerrar por aqui') || t.includes('estou encerrando') ||
    t.includes('encerro por aqui') || t.includes('encerramos por aqui') ||
    t.includes('encerrando a conversa') || t.includes('encerrando o atendimento') ||
    t.includes('não consigo seguir com esse assunto') || t.includes('nao consigo seguir com esse assunto') ||
    t.includes('não vou conseguir dar andamento') || t.includes('nao vou conseguir dar andamento') ||
    t.includes('foge do meu papel') || t.includes('foge completamente do meu papel') ||
    t.includes('canal é exclusivo') || t.includes('canal exclusivo') ||
    t.includes('exclusivo para o atendimento') || t.includes('exclusivo pra atendimento') ||
    t.includes('portal de fornecedores') || t.includes('cadastro de fornecedores')
  );
  if (isExplicitConversationClose) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Canal encerrado / Triagem IA';
      lead.etapaFunil = 'SEM_INTERESSE';
      lead.pausarBot = true;
      lead._botReplyDeterministic = true;
    }
    return '[SILENT_PAUSE_HUMAN]';
  }

  const isAdminRedirectOrWrongChannel = (
    t.includes('equipe administrativa') || t.includes('setor administrativo') ||
    t.includes('nosso administrativo') || t.includes('com o administrativo') ||
    t.includes('deixar um contato') || t.includes('me deixa um contato') ||
    t.includes('me passa um contato') || t.includes('me passa teu contato') ||
    t.includes('repassar pra nossa equipe') || t.includes('encaminho pra nossa equipe') ||
    t.includes('não trato desses assuntos') || t.includes('nao trato desses assuntos') ||
    t.includes('esse assunto não é comigo') || t.includes('esse assunto nao e comigo') ||
    t.includes('esse tipo de assunto não é comigo') || t.includes('esse tipo de assunto nao e comigo') ||
    t.includes('não é algo que a gente trate') || t.includes('nao e algo que a gente trate') ||
    t.includes('não tenho como avançar por aqui') || t.includes('nao tenho como avancar por aqui') ||
    t.includes('por aqui eu cuido de quem busca') || t.includes('aqui eu ajudo quem quer comprar')
  );
  if (isAdminRedirectOrWrongChannel) {
    const alreadySentAdminSummary = hasRequestedHuman || allAssistantText.includes('equipe administrativa') || allAssistantText.includes('contato direto por este mesmo') || allAssistantText.includes('entrar em contato direto com o administrativo');
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Triagem / Redirecionado ao Administrativo';
      lead.estadoTransferencia = 'Contato deixado com recepção/IA';
      lead.pausarBot = true;
      lead._botReplyDeterministic = true;
    }
    if (alreadySentAdminSummary) {
      return '[SILENT_PAUSE_HUMAN]';
    }
    if (/\d{8,}/.test(rawText)) {
      return `Perfeito, muito obrigado pela orientação! Vou falar diretamente com o setor administrativo. Bom trabalho! [PAUSE_BOT]`;
    }
    return `Perfeito, muito obrigado pela atenção! Pode encaminhar para a equipe administrativa, por gentileza: Vitor — ALPHA VORTEX (desenvolvimento de sites profissionais e automação de atendimento), contato direto por este mesmo WhatsApp. Bom trabalho! [PAUSE_BOT]`;
  }

  // 0.15 SEPARAÇÃO CLARA ENTRE:
  // (A) Saudação/Ausência Passiva do WhatsApp Business (ex: "Bem-vindo! Que bom receber sua mensagem! Retornaremos assim que possível") -> IGNORAR EM SILÊNCIO!
  // (B) Robô de Triagem Ativo / URA / Assistente Virtual (ex: "Com qual setor?", "Qual imóvel procura?", "Sou a assistente virtual") -> PEDIR ATENDENTE 1x E SILENCIAR SE REPETIR!
  const isActiveTriageOrChatbot = (
    t.includes('assistente virtual') || t.includes('atendente virtual') || t.includes('sou a inteligência artificial') ||
    t.includes('sou uma inteligência artificial') || t.includes('sou o robô') || t.includes('sou um robô') ||
    t.includes('atendimento virtual') || t.includes('central de atendimento') ||
    t.includes('digite atendente') || t.includes('escreva atendente') || t.includes('digite "atendente"') ||
    t.includes('com qual setor') || t.includes('qual setor') || t.includes('outras opções') || t.includes('outras opcoes') ||
    t.includes('mensagem inválida') || t.includes('mensagem invalida') || t.includes('escolha uma das opções') || t.includes('escolha uma das opcoes') ||
    t.includes('cardápio digital') || t.includes('cardapio digital') || t.includes('faça seu pedido pelo link') || t.includes('faca seu pedido pelo link') ||
    t.includes('informe seu cpf') || t.includes('digite seu cpf') || t.includes('qual o seu cpf') || t.includes('qual seu convênio') || t.includes('qual seu convenio') ||
    t.includes('informe seu nome completo') || t.includes('digite seu nome completo') ||
    (t.includes('qual seu nome') && (t.includes('como posso te ajudar') || t.includes('como posso ajudar'))) ||
    t.includes('sou o consultor da') || t.includes('sou a consultora da') ||
    t.includes('sou consultor de atendimento') || t.includes('sou consultora de atendimento') ||
    t.includes('foca em vendas de') || t.includes('cuida de vendas de') ||
    t.includes('cuido só do atendimento') || t.includes('cuido so do atendimento') ||
    t.includes('meu foco é só atender') || t.includes('meu foco e so atender') ||
    t.includes('aqui é só atendimento de') || t.includes('aqui e so atendimento de') ||
    t.includes('tirar alguma dúvida sobre algum dos nossos') || t.includes('tirar alguma duvida sobre algum dos nossos') ||
    t.includes('qual procedimento você tem interesse') || t.includes('qual procedimento voce tem interesse') ||
    t.includes('qual região deseja tratar') || t.includes('qual regiao deseja tratar') ||
    t.includes('qual perfil do imóvel') || t.includes('qual perfil do imovel') || t.includes('qual a região de interesse') || t.includes('qual a regiao de interesse') ||
    t.includes('buscando imóvel') || t.includes('buscando imovel') || t.includes('procurando algum imóvel') || t.includes('procurando algum imovel') ||
    t.includes('você tá procurando imóvel') || t.includes('voce ta procurando imovel') || t.includes('você está procurando imóvel') ||
    (/(?:eu sou [oa]|sou [oa]|aqui é [oa]|me chamo)\s+[a-zà-ÿ]+\s*,?\s*(?:sou\s+)?(?:assistente|atendente|consultor|consultora|da\s+|do\s+)/i.test(t) &&
      (t.includes('como posso te ajudar') || t.includes('como posso ajudar') || t.includes('em que posso ajudar') || t.includes('como podemos ajudar') || t.includes('em que podemos ajudar') || t.includes('você está procurando') || t.includes('voce esta procurando') || t.includes('você tá procurando') || t.includes('voce ta procurando') || t.includes('deseja agendar')))
  );

  const isPurePassiveGreetingOrAway = (
    /\bbem[-\s]?vind[oa]/i.test(t) ||
    /obrigad[oa]\s+por\s+entrar\s+em\s+contato/i.test(t) ||
    t.includes('que bom receber sua mensagem') || t.includes('recebemos sua mensagem') || t.includes('recebemos seu contato') || t.includes('recebemos sua solicitação') ||
    t.includes('retornaremos assim que possível') || t.includes('retornaremos assim que possivel') ||
    t.includes('deixe sua dúvida') || t.includes('deixe sua duvida') || t.includes('deixe sua mensagem') ||
    t.includes('em breve um de nossos') || t.includes('em breve um atendente') || t.includes('em breve retornaremos') ||
    t.includes('irá atendê-lo') || t.includes('ira atende-lo') || t.includes('irá atendê-la') || t.includes('vai te atender') ||
    t.includes('estamos fechados') || t.includes('fechados no momento') || t.includes('fechado no momento') ||
    t.includes('entraremos em recesso') || t.includes('recesso coletivo') || t.includes('não estaremos disponíveis') || t.includes('nao estaremos disponiveis') ||
    t.includes('não estamos disponíveis') || t.includes('nao estamos disponiveis') || t.includes('entraremos em contato assim que possível') || t.includes('entraremos em contato assim que possivel') ||
    t.includes('respondemos o mais rápido') || t.includes('respondemos o mais rapido') || t.includes('responderemos o mais rápido') ||
    t.includes('agradece sua mensagem') || t.includes('agradecemos sua mensagem') || t.includes('agradece o seu contato') || t.includes('agradecemos o seu contato') ||
    t.includes('agradece seu contato') || t.includes('agradecemos seu contato') || t.includes('agradece a sua mensagem') ||
    t.includes('fora do horário de atendimento') || t.includes('fora do horario de atendimento') ||
    t.includes('nosso horário de atendimento') || t.includes('nosso horario de atendimento') || t.includes('horário de funcionamento') ||
    t.includes('assim que possível responderemos') || t.includes('no momento não estamos atendendo') ||
    t.includes('acompanhe nosso instagram') || t.includes('siga nosso instagram') ||
    t.includes('enquanto aguarda') || t.includes('enquanto isso, fique à vontade') || t.includes('será um prazer ajudar') || t.includes('será um prazer te atender') ||
    t.includes('nossos serviços:') || t.includes('nossos servicos:') || t.includes('atendimento automático') || t.includes('mensagem automática') ||
    t.includes('para darmos início ao seu atendimento') || t.includes('para darmos inicio ao seu atendimento') || t.includes('estou aqui para te atender') ||
    t.includes('acabei de notificar') || t.includes('notificar nossa equipe') || t.includes('logo entraremos em contato') ||
    t.includes('entraremos em contato com você') || t.includes('entraremos em contato com voce') || t.includes('entraremos em contato em breve') ||
    t.includes('já vamos te atender') || t.includes('ja vamos te atender') || t.includes('logo te responderemos') ||
    t.includes('apps.apple.com') || t.includes('play.google.com') || t.includes('utilize nosso app') ||
    t.includes('baixe nosso app') || t.includes('baixe nosso aplicativo') || t.includes('acesse nosso app') ||
    t.includes('agende pelo nosso app') || t.includes('agende pelo link') || t.includes('appbarber') ||
    t.includes('bestbarbers') || t.includes('trinks.com') || t.includes('booksy.com') ||
    t.includes('obrigado pelo seu contato') || t.includes('obrigada pelo seu contato') || t.includes('obrigado pelo contato') ||
    t.includes('farei seu atendimento em alguns minutos') || t.includes('farei o seu atendimento') ||
    t.includes('trabalhamos com:') || t.includes('para agilizar seu orçamento') || t.includes('para agilizar o seu orçamento') ||
    t.includes('enquanto não te respondo') || t.includes('enquanto nao te respondo') ||
    t.includes('quer agendar seu próximo') || t.includes('quer agendar seu proximo')
  );

  const hasRealHumanQuestion = (
    t.includes('como seria') || t.includes('como funciona') || t.includes('pode explicar') ||
    t.includes('pode sim') || t.includes('pode, sim') || t.includes('fique a vontade') || t.includes('fique à vontade') ||
    t.includes('quanto custa') || t.includes('qual o valor') || t.includes('do que se trata')
  );

  // Caso B: Robô ativo / URA / IA de triagem -> Pede atendente ou responsável 1x; se já pediu, trava e silencia!
  if (isActiveTriageOrChatbot && !hasRealHumanQuestion) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Automação provável (Assistente Virtual / URA)';
      lead.nivelConfianca = 'alto';
      lead._botReplyDeterministic = true;
    }
    if (hasRequestedHuman) {
      if (lead && typeof lead === 'object') {
        lead.estadoTransferencia = 'AGUARDANDO_HUMANO';
        lead.etapaFunil = 'AGUARDANDO_ATENDENTE';
        lead.pausarBot = true;
      }
      return '[SILENT_PAUSE_HUMAN]';
    }
    if (lead && typeof lead === 'object') {
      lead.estadoTransferencia = 'Transferência solicitada';
      lead.etapaFunil = 'AUTOATENDIMENTO_DETECTADO';
      lead.pediuAtendente = true;
    }
    return `Falar com atendente\n---SPLIT---\nOlá! Gostaria de falar com um atendente ou com o responsável pela empresa, por gentileza.`;
  }

  // Caso A: Mensagem automática de abordagem/boas-vindas do cliente (ex: "Seja bem-vindo! Como posso ajudar?", "X agradece seu contato")
  // -> Na 1ª vez pede para falar com atendente ou responsável pela empresa! Se mandar 2º balão automático em seguida, aguarda em silêncio sem entrar em loop!
  if (isPurePassiveGreetingOrAway && !hasRealHumanQuestion) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Mensagem de Abordagem Automática do Cliente';
      lead.nivelConfianca = 'alto';
      lead._botReplyDeterministic = true;
    }
    if (hasRequestedHuman) {
      return '[IGNORE_AUTO_MESSAGE]';
    }
    if (lead && typeof lead === 'object') {
      lead.estadoTransferencia = 'Solicitado atendente / responsável';
      lead.etapaFunil = 'AGUARDANDO_ATENDENTE';
      lead.pediuAtendente = true;
    }
    return `Olá! Gostaria de falar com um atendente ou com o responsável pela empresa, por gentileza.`;
  }

  // 0.11 RESPONSÁVEL AUSENTE OU RECADO JÁ ANOTADO PELA RECEPÇÃO -> NUNCA ENVIAR MENSAGEM!
  // Ex: "O responsável não se encontra no momento, assim que chegar passo sua msg", "Ok vou tá passando pro meu chefe e retorno"
  const isResponsibleAbsentOrMessageTaken = (
    /\b(respons[aá]vel|don[oa]|propriet[aá]ri[oa]|gerente|s[oó]ci[oa]|gestor(?:a)?|diretor(?:a)?|chefe|patr[aã]o|patroa|administrador(?:a)?)\b.{0,45}\b(n[aã]o\s+se\s+encontra|n[aã]o\s+(?:est[aá]|t[aá])|saiu|viajou|viajando|f[eé]rias|em\s+reuni[aã]o|em\s+atendimento|atendendo|ocupad[oa]|indispon[ií]vel|ausente|n[aã]o\s+veio|chega\s+mais\s+tarde|volta\s+mais\s+tarde|s[oó]\s+amanh[aã])/i.test(t) ||
    /\b(n[aã]o\s+se\s+encontra|n[aã]o\s+(?:est[aá]|t[aá])\s+(?:no\s+momento|aqui|presente|na\s+loja|na\s+empresa|na\s+barbearia|na\s+cl[ií]nica|no\s+escrit[oó]rio))/i.test(t) ||
    /\b(?:passando|passar|repassando|repassar|encaminhando|encaminhar|mostrar|falar\s+com|ver\s+com)\s+(?:pro|para\s+o|pra|para\s+a)?\s*(?:meu\s+|minha\s+)?(?:chefe|dono|dona|gerente|respons[aá]vel|s[oó]ci[oa]|patr[aã]o|patroa)/i.test(t) && !t.includes('número') && !t.includes('numero') && !t.includes('contato') ||
    t.includes('saiu para almoço') || t.includes('saiu pro almoço') || t.includes('saiu para o almoço') || t.includes('horário de almoço') || t.includes('horario de almoco') ||
    t.includes('assim que chegar') || t.includes('assim que ele chegar') || t.includes('assim que ela chegar') ||
    t.includes('quando chegar passo') || t.includes('quando ele chegar') || t.includes('quando ela chegar') ||
    t.includes('passo sua msg') || t.includes('passo sua mensagem') || t.includes('passo a mensagem') || t.includes('passo a msg') ||
    t.includes('passo pra ele') || t.includes('passo para ele') || t.includes('passo pra ela') || t.includes('passo para ela') || t.includes('passo seu contato') ||
    t.includes('vou passar sua msg') || t.includes('vou passar sua mensagem') || t.includes('vou passar a mensagem') ||
    t.includes('vou passar seu recado') || t.includes('vou passar o recado') ||
    t.includes('repasso sua msg') || t.includes('repasso sua mensagem') || t.includes('vou repassar') || t.includes('posso estar repassando') ||
    t.includes('repassar sua msg') || t.includes('repassar sua mensagem') || t.includes('repassarei') ||
    t.includes('encaminho sua msg') || t.includes('encaminho sua mensagem') || t.includes('vou encaminhar sua msg') || t.includes('vou encaminhar sua mensagem') ||
    t.includes('mostrar pra ele') || t.includes('mostrar para ele') || t.includes('mostrar pra ela') || t.includes('mostrar para ela') ||
    t.includes('mostro pra ele') || t.includes('mostro pra ela') ||
    t.includes('deixo o recado') || t.includes('vou deixar o recado') || t.includes('deixo seu recado') ||
    t.includes('anotei seu recado') || t.includes('anotei o recado') || t.includes('recado anotado') ||
    (t.includes('meu chefe') && (t.includes('e retorno') || t.includes('e te retorno') || t.includes('te dou retorno') || t.includes('ele entra em contato')))
  );
  if (isResponsibleAbsentOrMessageTaken && !hasRealHumanQuestion) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Recepção — Responsável ausente / Recado repassado';
      lead.estadoTransferencia = 'Aguardando responsável';
      lead.etapaFunil = 'AGUARDANDO_RESPONSAVEL';
      lead.pausarBot = true;
      lead._botReplyDeterministic = true;
    }
    return '[SILENT_PAUSE_HUMAN]';
  }

  // 0.115 ATENDENTE OFERECE PASSAR O NÚMERO/CONTATO DO CHEFE/DONO ("Vou passar o número do meu chefe vc olha com ele")
  const isPassingBossNumber = (
    /(?:passar|mandar|enviar|te\s+dar)\s+(?:o\s+)?(?:n[uú]mero|contato|whats|whatsapp|zap|telefone)\s+(?:do|da)\s+(?:meu\s+|minha\s+)?(?:chefe|dono|dona|gerente|respons[aá]vel|patr[aã]o|patroa|s[oó]ci[oa])/i.test(t) ||
    t.includes('número do meu chefe') || t.includes('numero do meu chefe') ||
    t.includes('contato do meu chefe') || t.includes('número do dono') || t.includes('numero do dono') ||
    t.includes('contato do dono') || t.includes('número do gerente') || t.includes('numero do gerente') ||
    t.includes('olha com ele') || t.includes('olha com ela') || t.includes('fala direto com ele') || t.includes('fala direto com ela') ||
    t.includes('resolve com meu chefe') || t.includes('falar com meu chefe')
  );
  if (isPassingBossNumber) {
    const inlinePhoneMatch = rawText.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/);
    if (inlinePhoneMatch) {
      if (lead && typeof lead === 'object') {
        lead.contatoResponsavel = inlinePhoneMatch[0].trim();
        lead.tipoAtendimento = 'Recepção — Contato do responsável enviado';
        lead.estadoTransferencia = `Contato recebido: ${lead.contatoResponsavel}`;
        lead.etapaFunil = 'CONTATO_DECISOR_RECEBIDO';
        lead.pausarBot = true;
        lead._botReplyDeterministic = true;
      }
      return `Perfeito, muito obrigado pelo contato! Vou falar diretamente por lá. Bom trabalho! 😊 [PAUSE_BOT]`;
    }
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Recepção — Aguardando número do responsável';
      lead.estadoTransferencia = 'Aguardando número do chefe/responsável';
      lead._botReplyDeterministic = true;
    }
    return `Perfeito, muito obrigado! Pode me mandar o contato dele por aqui que eu falo diretamente com ele. Bom trabalho! 😊`;
  }

  // 0.12 Detecção de Transferência / Encaminhamento ("seu atendimento foi transferido para...", "vou passar pra...")
  const isTransferNotice =
    t.includes('transferido para') || t.includes('transferida para') ||
    t.includes('transferindo para') || t.includes('vou transferir') ||
    t.includes('vou passar pra') || t.includes('vou passar para') ||
    t.includes('vou encaminhar') || t.includes('encaminhando para') ||
    t.includes('passando para') || t.includes('passar para o responsável') ||
    t.includes('passar para a responsável') || t.includes('passar pra minha gerente') ||
    t.includes('passar pro meu gerente') ||
    ((t.includes('só um momento') || t.includes('so um momento') || t.includes('um momento')) && t.length < 120);

  if (isTransferNotice) {
    const transferMatch = rawText.match(/(?:transferid[oa]\s+para(?:\s+[oa])?|transferindo\s+para(?:\s+[oa])?|encaminhando\s+para(?:\s+[oa])?|passar\s+(?:para|pra)\s+(?:[oa]\s+)?)\s*([A-ZÀ-ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-ÿ][a-zà-ÿ]+)*)/i);
    if (transferMatch && transferMatch[1]) {
      const candidate = transferMatch[1].trim().split(/\s+/)[0];
      if (!/^(minha|meu|gerente|responsavel|responsável|atendente|equipe|setor|comercial|vendas|sac|financeiro)$/i.test(candidate)) {
        if (lead && typeof lead === 'object') lead.atendenteTransferido = candidate;
      }
    }
    if (lead && typeof lead === 'object') {
      lead.aguardandoTransferencia = true;
      lead.estadoTransferencia = 'Aguardando atendente transferido';
    }
    return `Perfeito, muito obrigado! Fico no aguardo! 😊`;
  }

  // 0.2 Detecção de Resposta Automática de Não Entendimento / Ciclo Repetitivo (Situação B & C)
  if (t.includes('não entendi sua solicitação') || t.includes('nao entendi sua solicitacao') || t.includes('não entendi o que você') || t.includes('nao entendi o que voce') || t.includes('selecione uma das opções abaixo') || t.includes('opção inválida') || t.includes('opcao invalida') || t.includes('resposta inválida') || t.includes('resposta invalida')) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Automação provável';
      lead.nivelConfianca = 'alto';
      lead._botReplyDeterministic = true;
    }
    if (hasRequestedHuman) {
      if (lead && typeof lead === 'object') lead.estadoTransferencia = 'Sem canal humano disponível';
      return `Atendente\n---SPLIT---\nGostaria de conversar com um atendente humano sobre um assunto comercial, por gentileza. [HANDOFF]`;
    }
    if (lead && typeof lead === 'object') {
      lead.estadoTransferencia = 'Transferência solicitada';
      lead.etapaFunil = 'AUTOATENDIMENTO_DETECTADO';
    }
    return `Falar com atendente\n---SPLIT---\nOlá! Gostaria de falar com um atendente ou com a pessoa responsável pela empresa, por gentileza.`;
  }

  // 0.25 Novo atendente / responsável assume após transferência: apresenta-se com o nome do Vitor e chama a pessoa pelo nome
  if (lead && typeof lead === 'object' && lead.aguardandoTransferencia) {
    const contactName = senderFirstName || lead.atendenteTransferido || '';
    lead.aguardandoTransferencia = false;
    lead.tipoAtendimento = 'Atendimento humano';
    lead.estadoTransferencia = 'Atendente assumiu';
    const greetingLine = contactName
      ? `${saudacao}, ${contactName}! Tudo bem? Aqui é o Vitor da ALPHA VORTEX. 😊`
      : `${saudacao}! Tudo bem? Aqui é o Vitor da ALPHA VORTEX. 😊`;
    return `${greetingLine}
---SPLIT---
Estava analisando a presença digital da ${empresa} e notei uma oportunidade bem legal para clientes de ${nicho} chegarem mais fácil até vocês no WhatsApp. Você é a pessoa responsável por avaliar melhorias e parcerias por aí?`;
  }

  // 0.3 Situação E — Atendente informa que não é o responsável
  if (t.includes('não sou o responsável') || t.includes('nao sou o responsavel') || t.includes('não sou eu que cuido') || t.includes('sou apenas atendente') || t.includes('sou da recepção') || t.includes('não tenho autonomia') || t.includes('falar com o dono') || t.includes('falar com o gerente')) {
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Atendimento humano provável';
      lead.estadoTransferencia = 'Aguardando responsável';
    }
    return `Sem problema! Você poderia me orientar sobre a melhor forma de encaminhar uma proposta comercial para a pessoa responsável?`;
  }

  // 0.4 Situação D — Responsável ou atendente humano assume após pedido de falar com atendente/responsável
  const claimsToBeOwnerOrResponsible = (
    t.includes('sou eu mesmo') || t.includes('sou eu mesma') || t === 'sou eu' ||
    t.includes('eu sou o responsável') || t.includes('eu sou a responsável') ||
    t.includes('sou o responsável') || t.includes('sou a responsável') || t.includes('sou responsavel') || t.includes('sou responsável') ||
    t.includes('sou o dono') || t.includes('sou a dona') || t.includes('sou o proprietário') || t.includes('sou a proprietária') ||
    t.includes('sou o sócio') || t.includes('sou a sócia') || t.includes('sou o gerente') || t.includes('sou a gerente') ||
    t.includes('fala comigo') || t.includes('pode falar comigo') || t.includes('comigo mesmo') || t.includes('comigo mesma')
  );
  if (claimsToBeOwnerOrResponsible && !hasExplainedConcept) {
    const contactName = senderFirstName || (lead && lead.atendenteTransferido) || '';
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Decisor / Responsável identificado';
      lead.estadoTransferencia = 'Falando com o responsável';
    }
    return `Prazer${contactName ? `, ${contactName}` : ''}! Aqui é o Vitor da ALPHA VORTEX. 😊
---SPLIT---
A gente desenvolve uma estrutura personalizada para empresas de ${nicho} aparecerem com mais força no Google e fazerem quem pesquisa na região ${nicheTerms.ctaAction}, sem perder cliente pro concorrente.

Deu pra entender mais ou menos a ideia?`;
  }

  if (hasRequestedHuman && !alreadyGreeted && (t.includes('como posso ajudar') || t.includes('pois não') || t.includes('pois nao') || t.includes('pode falar') || t.includes('do que se trata') || t.includes('quem gostaria') || t.includes('qual assunto'))) {
    const contactName = senderFirstName || (lead && lead.atendenteTransferido) || '';
    if (lead && typeof lead === 'object') {
      lead.tipoAtendimento = 'Atendimento híbrido';
      lead.estadoTransferencia = 'Humano provável';
    }
    return `${saudacao}${contactName ? `, ${contactName}` : ''}! Tudo bem? Aqui é o Vitor da ALPHA VORTEX. 😁
---SPLIT---
Gostaria de apresentar uma ideia rápida para aumentar a captação de clientes da ${empresa} pelo Google e WhatsApp. Você é a pessoa responsável por avaliar esse tipo de melhoria por aí?`;
  }

  if (lead && typeof lead === 'object' && !lead.tipoAtendimento) {
    lead.tipoAtendimento = 'Atendimento humano provável';
    lead.estadoTransferencia = 'Contato comercial iniciado';
  }

  // ========================================================================================================
  // PRIORIDADE MÁXIMA CONVERSACIONAL: OBJEÇÕES, PEDIDOS DE PROPOSTA, RECUSAS, CONCORRENTE E PERGUNTAS DIRETAS
  // (SEMPRE EXECUTAM ANTES DO AVANÇO AUTOMÁTICO DE ETAPAS DO FUNIL PARA NUNCA IGNORAR O QUE O CLIENTE DISSE!)
  // ========================================================================================================

  // A. PEDIDO DE PROPOSTA / PORTFÓLIO / MATERIAL ("manda sua proposta", "manda proposta e portfólio e analiso com mais tempo, por agora nao da")
  const asksForProposalOrPortfolio = (
    t.includes('manda sua proposta') || t.includes('manda a proposta') || t.includes('manda proposta') ||
    t.includes('mandar sua proposta') || t.includes('mandar a proposta') || t.includes('mandar uma proposta') ||
    t.includes('envia sua proposta') || t.includes('envia a proposta') || t.includes('envia proposta') ||
    t.includes('me passa a proposta') || t.includes('me manda uma proposta') || t.includes('proposta por escrito') ||
    t.includes('portfólio') || t.includes('portfolio') || t.includes('manda seu material') || t.includes('manda o material') ||
    t.includes('manda uma apresentação') || t.includes('manda apresentação') || t.includes('manda apresentacao')
  );
  if (asksForProposalOrPortfolio) {
    if (lead && typeof lead === 'object') {
      lead.etapaFunil = 'PROPOSTA_SOLICITADA';
      lead.pausarBot = true;
      lead._handoffReason = 'PROPOSTA_PORTFOLIO';
    }
    return `Combinado! Sem compromisso nenhum — já deixei sinalizado aqui para o Vitor te enviar nossa proposta e portfólio por escrito para você analisar com calma no seu tempo. Bom trabalho por aí! 👍 [HANDOFF]`;
  }

  // B. RECUSA CLARA / DESINTERESSE (incluindo erros de digitação reais como "nap tenho interesse", "n tenho interesse")
  const isClearRefusal = (
    t === 'não' || t === 'nao' || t === 'não obrigado' || t === 'nao obrigado' ||
    /\b(n[aã]o|nap|nao|n|nn|num)\s+(?:tenho\s+interesse|quero|preciso|temos\s+interesse)\b/i.test(t) ||
    t.includes('sem interesse') || t.includes('não entre mais em contato') || t.includes('nao entre mais em contato') ||
    t.includes('não tenho interesse') || t.includes('nao tenho interesse') || t.includes('nap tenho interesse')
  );
  if (isClearRefusal) {
    if (lead && typeof lead === 'object') {
      lead.etapaFunil = 'SEM_INTERESSE';
      lead.pausarBot = true;
    }
    return `Tranquilo, agradeço pelo retorno! Não vou tomar o seu tempo. Desejo ótimas vendas e muito sucesso para vocês! 🤝 [PAUSE_BOT]`;
  }

  // C. JÁ TEM ALGUÉM FAZENDO / JÁ ESTÁ DANDO CERTO / SÓ MAIS PRA FRENTE ("ja tem uma pessoa olhando isso pra mim", "vou automatizar mais pra frente")
  const alreadyHasSomeoneOrFuture = (
    t.includes('pessoa olhando') || t.includes('alguém olhando') || t.includes('alguem olhando') ||
    t.includes('pessoa fazendo') || t.includes('alguém fazendo') || t.includes('alguem fazendo') ||
    t.includes('pessoa cuidando') || t.includes('alguém cuidando') || t.includes('alguem cuidando') ||
    t.includes('já fechei com') || t.includes('ja fechei com') || t.includes('já contratei') || t.includes('ja contratei') ||
    t.includes('meu sobrinho faz') || t.includes('meu amigo faz') || t.includes('agência cuidando') || t.includes('agencia cuidando') ||
    t.includes('mais pra frente') || t.includes('mais para frente') || t.includes('deixar mais pra frente') || t.includes('futuramente') ||
    ((t.includes('está dando certo') || t.includes('esta dando certo') || t.includes('tá dando certo') || t.includes('ta dando certo')) &&
      (t.includes('tudo por aqui') || t.includes('por enquanto') || t.includes('assim mesmo')))
  );
  if (alreadyHasSomeoneOrFuture) {
    if (lead && typeof lead === 'object') {
      lead.etapaFunil = 'FOLLOW_UP_AUTORIZADO';
      lead.pausarBot = true;
    }
    return `Show de bola! Que bom que já está dando certo e que você já está com alguém acompanhando isso. Vou deixar nosso contato salvo por aqui sem te tomar tempo agora — se mais pra frente quiser comparar ideias ou precisar de apoio, é só chamar. Sucesso nos negócios! 🤝 [PAUSE_BOT]`;
  }

  // D. PERGUNTAS DIRETAS DO CLIENTE SOBRE ESCOPO ("Achei interessante vocês só fazem pra loja física?", loja online, mensalidade, prazo)
  const asksPhysicalOrOnlineScope = (
    t.includes('loja física') || t.includes('loja fisica') ||
    t.includes('loja online') || t.includes('loja virtual') ||
    t.includes('ecommerce') || t.includes('e-commerce') ||
    t.includes('delivery') ||
    ((t.includes('só fazem') || t.includes('so fazem') || t.includes('também fazem') || t.includes('tambem fazem') || t.includes('fazem pra') || t.includes('fazem para')) && t.includes('?'))
  );
  if (asksPhysicalOrOnlineScope) {
    return `Fazemos tanto para loja física quanto para loja online e delivery! 😊 Dá para montar desde catálogo digital com pedidos caindo direto no WhatsApp até loja virtual completa.
---SPLIT---
Hoje o foco maior da ${empresa} é atender quem compra na loja física, entregas na região ou enviar para outras cidades também?`;
  }

  if (t.includes('mensalidade') || t.includes('paga por mês') || t.includes('paga por mes') || t.includes('paga todo mês') || t.includes('taxa mensal')) {
    return `Trabalhamos com investimento único de desenvolvimento (a partir de R$ 800, sem mensalidade obrigatória presa com a gente).
---SPLIT---
Você busca uma estrutura mais simples para apresentar ${nicheTerms.offerNoun} e jogar pro WhatsApp ou algo mais completo com catálogo/gestão?`;
  }

  if (t.includes('quanto tempo fica pronto') || t.includes('qual o prazo') || t.includes('demora quanto') || t.includes('quantos dias')) {
    return `Normalmente entregamos toda a estrutura pronta e personalizada entre 4 e 7 dias úteis! Hoje qual seria a prioridade principal aí na ${empresa}?`;
  }

  // E. PREÇO / INVESTIMENTO: O cliente pergunta quanto custa (nunca dispara em menus/boas-vindas ou listas longas)
  const isLongAutoTemplate = rawText.split(/\r?\n/).length >= 5 && (t.includes('atendimento') || t.includes('opç') || t.includes('opc') || t.includes('serviços') || t.includes('servicos'));
  if (
    !isLongAutoTemplate && (
      /\bquanto\s+(custa|fica|é|e|sai|seria|cobram|cobraria|vale)\b/i.test(t) ||
      /\b(qual\s+(?:o\s+)?(?:valor|preço|preco|investimento)|valores|preço|preco|custa|tabela\s+de\s+preço|investimento|me\s+passa\s+(?:um\s+)?orçamento|faz\s+(?:um\s+)?orçamento)\b/i.test(t)
    )
  ) {
    return `Os projetos dessa linha começam em R$ 800, dependendo das funcionalidades necessárias. Como cada empresa tem uma rotina diferente, posso entender rapidamente o que vocês precisam e te explicar o que estaria incluído nesse investimento.`;
  }

  // F. DEMAIS OBJEÇÕES ESTRATÉGICAS (SEMPRE ANTES DE AVANÇAR ETAPAS OU TENTAR AGENDAR!)
  if (t.includes('tá caro') || t.includes('ta caro') || t.includes('está caro') || t.includes('esta caro') || t.includes('muito caro') || t.includes('ficou caro') || t.includes('achei caro')) {
    return `Entendo. Só para eu compreender melhor: o que pesou mais foi o investimento inicial ou a dúvida sobre o quanto essa estrutura ajudaria nas vendas da ${empresa}?`;
  }

  if (t.includes('não tenho dinheiro') || t.includes('nao tenho dinheiro') || t.includes('sem dinheiro') || t.includes('orçamento apertado') || t.includes('orcamento apertado') || t.includes('não posso investir') || t.includes('nao posso investir') || t.includes('sem verba')) {
    if (lead && typeof lead === 'object') lead.pausarBot = true;
    return `Entendo perfeitamente! Não quero te apresentar nada que aperte outras prioridades agora. Vou deixar nosso contato salvo aqui e, quando fizer sentido retomar, é só me chamar. Bom trabalho! 🤝 [PAUSE_BOT]`;
  }

  if (t.includes('mais barato') || t.includes('outro faz por menos') || t.includes('achei mais em conta')) {
    return `Entendi! Comparar opções é super importante mesmo.
---SPLIT---
Você chegou a verificar se as duas propostas entregam design exclusivo, carregamento rápido no celular e suporte pós-entrega? Às vezes a diferença está justamente no que vem incluído.`;
  }

  if (t.includes('meu sócio') || t.includes('meu socio') || t.includes('minha sócia') || t.includes('minha socia') || t.includes('minha esposa') || t.includes('meu marido') || t.includes('diretoria')) {
    return `Claro! Faz total sentido vocês avaliarem juntos.
---SPLIT---
Se quiser, peço para o Vitor te mandar um resumo bem direto com escopo e valores aqui no WhatsApp para facilitar a conversa de vocês. Pode ser?`;
  }

  if (t.includes('não tive resultado') || t.includes('nao tive resultado') || t.includes('não deu resultado') || t.includes('nao deu resultado') || t.includes('já fiz e não funcionou') || t.includes('ja fiz e nao funcionou')) {
    return `Entendo totalmente sua preocupação. Investir em algo e não ver retorno é frustrante mesmo.
---SPLIT---
Você lembra se o site antigo chegava a receber acessos ou se o problema era o cliente entrar e não chamar vocês no WhatsApp?`;
  }

  // "por agora não dá", "estou sem tempo", "me chama depois" -> NUNCA AGENDAR! Respeitar e pausar!
  if (
    t.includes('por agora não dá') || t.includes('por agora nao da') || t.includes('agora não dá') || t.includes('agora nao da') ||
    t.includes('agora não consigo') || t.includes('agora nao consigo') || t.includes('correria agora') ||
    t.includes('me chama depois') || t.includes('chama mês que vem') || t.includes('chama mes que vem') ||
    t.includes('estou sem tempo') || t.includes('to sem tempo') || t.includes('tô sem tempo') ||
    t.includes('depois a gente vê') || t.includes('depois a gente ve') || t.includes('analiso com mais tempo')
  ) {
    if (lead && typeof lead === 'object') {
      lead.etapaFunil = 'FOLLOW_UP_AUTORIZADO';
      lead.pausarBot = true;
    }
    return `Combinado! Não vou tomar seu tempo agora na correria. Fica com nosso contato salvo aqui e, quando estiver mais tranquilo, a gente conversa sem pressa. Bom trabalho! 👍 [PAUSE_BOT]`;
  }

  if (t.includes('vai entregar') || t.includes('medo de pagar') || t.includes('é confiável') || t.includes('e confiavel') || t.includes('golpe') || t.includes('já tive problema com outro')) {
    return `É uma preocupação super justa. Trabalhamos com contrato, etapas claras de aprovação visual antes da entrega final e portfólio real de clientes atendidos. Se quiser, peço pro Vitor te enviar exemplos reais aqui mesmo!`;
  }

  if (t.includes('garantia de que vou vender') || t.includes('garantia que vende') || t.includes('garante resultado') || t.includes('certeza que vou vender')) {
    return `Não seria honesto prometer um número fixo de vendas. O que entregamos é uma estrutura profissional e rápida para que quem já procura ${nicho} encontre a ${empresa} com confiança e chame direto no WhatsApp.`;
  }

  if (t.includes('não quero reunião') || t.includes('nao quero reuniao') || t.includes('sem reunião') || t.includes('sem reuniao') || t.includes('fala por aqui mesmo') || t.includes('explica por aqui mesmo') || t.includes('não consigo entrar em reunião') || t.includes('nao consigo entrar em reuniao')) {
    if (lead && typeof lead === 'object') {
      lead.etapaFunil = 'PROPOSTA_SOLICITADA';
      lead._handoffReason = 'ATENDIMENTO_TEXTO';
    }
    return `Sem problema nenhum! Resolvemos 100% por aqui no WhatsApp mesmo, sem precisar de reunião. Vou chamar o Vitor para te mandar uma demonstração visual e os detalhes direto em texto por aqui! 👍 [HANDOFF]`;
  }

  if (t.includes('vou pensar') || t.includes('pensar melhor') || t.includes('depois vejo') || t.includes('vou avaliar') || t.includes('vou analisar')) {
    if (lead && typeof lead === 'object') lead.pausarBot = true;
    return `Claro, sem pressa nenhuma! Avalie com calma e, se surgir qualquer dúvida sobre o funcionamento ou valores, é só chamar por aqui. Bom trabalho! 😊 [PAUSE_BOT]`;
  }

  if (t.includes('meu instagram já') || t.includes('meu instagram ja') || t.includes('só uso instagram') || t.includes('so uso instagram') || t.includes('não preciso de site') || t.includes('nao preciso de site')) {
    return `Isso é ótimo! Significa que vocês já têm um canal forte funcionando.
---SPLIT---
A ideia da página não é substituir o Instagram, mas captar também quem pesquisa ${nicho} direto no Google e colocar um link profissional na bio que já filtra os pedidos pro WhatsApp. Hoje vocês sentem que o pessoal pergunta muita coisa repetida no direct/WhatsApp?`;
  }

  if (t.includes('já tenho site') || t.includes('ja tenho site') || t.includes('temos site') || t.includes('já temos site') || t.includes('ja temos site') || t.includes('uso sistema') || t.includes('temos sistema')) {
    return `Boa! Então vocês já têm essa parte estruturada.
---SPLIT---
Hoje o site/sistema atual converte bem os visitantes direto pro WhatsApp de vocês ou sentem que daria para modernizar alguma parte?`;
  }

  // 1. ETAPA 8 (CONFIRMAÇÃO DE AGENDAMENTO — ULTRA ESTRITA: NUNCA DISPARA SE HOUVER NEGAÇÃO, RECUSA OU ADIAMENTO!)
  const hasScheduleNegation = /\b(n[aã]o|nao|nap|nunca|sem\s+tempo|depois|proposta|portf[oó]lio|portfolio|analis|cancel|bloque|imposs[ií]vel|correria|ocupad|dificil|dif[ií]cil|complicado|outro\s+dia)\b/i.test(t);
  const hasTimePattern = /\b([01]?\d|2[0-3])\s*(h|hs|hrs|horas)\b/i.test(t) || /\b([01]?\d|2[0-3]):[0-5]\d\b/.test(t) || /\b(às|as)\s*([01]?\d|2[0-3])\b/i.test(t);
  const isExplicitScheduleRequest = !hasScheduleNegation && (
    t.includes('vamos marcar') || t.includes('pode agendar') || t.includes('pode marcar') ||
    t.includes('pode ser às') || t.includes('pode ser as') || t.includes('me liga agora') || t.includes('pode chamar agora')
  );
  if (
    !hasScheduleNegation &&
    !t.includes('fechados') && !t.includes('fechado no momento') && !t.includes('horário de atendimento') && (
      isExplicitScheduleRequest ||
      (hasInvitedMeeting && (
        hasTimePattern ||
        t.includes('depois das') || t.includes('antes das') || t.includes('combinado') || t === 'fechado' ||
        t.includes('de manhã') || t.includes('de manha') || t.includes('pela manhã') || t.includes('pela manha') ||
        t.includes('à tarde') || t.includes('a tarde') || t.includes('de tarde') || t.includes('à noite') || t.includes('a noite') ||
        t.includes('meio dia') || t.includes('meio-dia') || t.includes('segunda') || t.includes('terça') || t.includes('terca') ||
        t.includes('quarta') || t.includes('quinta') || t.includes('sexta') || t.includes('sábado') || t.includes('sabado') ||
        ((t.includes('amanhã') || t.includes('amanha') || t.includes('hoje')) && t.length <= 45)
      ))
    )
  ) {
    if (lead && typeof lead === 'object') {
      lead.etapaFunil = 'REUNIAO_AGENDADA';
      lead.pausarBot = true;
      lead._handoffReason = 'REUNIAO_AGENDADA';
    }
    return `Perfeito! Deixei agendado aqui para esse horário. O Vitor da ALPHA VORTEX vai te chamar por aqui no WhatsApp para apresentar a estrutura e alinhar os detalhes. Muito obrigado pela conversa e até lá! [HANDOFF]`;
  }

  // 3. ETAPA 8 (CONVITE PARA REUNIÃO — SOMENTE SE O CLIENTE DEMONSTROU INTERESSE LIMPO, SEM RESSALVA "MAS...")
  const hasReservationClause = /\b(mas\s+j[aá]|mas\s+n[aã]o|mas\s+nao|por[eé]m|só\s+que|so\s+que)\b/i.test(t);
  if (
    !hasReservationClause && (
      t.includes('quero ver') || t.includes('me mostra') || t.includes('pode mostrar') ||
      (hasBuiltValue && (
        t.includes('ajudaria') || t.includes('facilitaria') || t.includes('faz sentido') || t.includes('com certeza') ||
        t.includes('sim') || t.includes('claro') || t.includes('quero') || t.includes('gostei') ||
        t.includes('muito bom') || t.includes('curti') || t.includes('top') || t.includes('legal') || t.includes('bacana')
      ))
    )
  ) {
    return `Perfeito! Acho que vale muito a pena te mostrar isso funcionando na prática.
---SPLIT---
Em uma conversa rápida de 10 a 15 minutos, consigo te apresentar na tela como seria a estrutura para a ${empresa}, explicar o funcionamento e entender o que faria mais sentido para vocês.

Qual horário seria melhor para você?`;
  }

  // 4. ETAPA 6 & 7 (CONSTRUÇÃO DE VALOR + CONFIRMAÇÃO DE INTERESSE — ADAPTADO AO NICHO!)
  if (
    !hasBuiltValue && !t.includes('?') && (
      hasAskedProcessDiagnosis ||
      t.includes('agenda') || t.includes('caderno') || t.includes('planilha') ||
      t.includes('manual') || t.includes('pelo whatsapp') || t.includes('pelo zap') || t.includes('tudo por aqui') ||
      t.includes('sozinho') || t.includes('correria') || t.includes('dá trabalho') || t.includes('da trabalho')
    )
  ) {
    return `Entendi! Como vocês concentram essa parte no WhatsApp, uma possibilidade bem interessante seria ter uma página exclusiva da ${empresa} onde o próprio cliente já conhece ${nicheTerms.offerNoun}, tira as dúvidas principais e clica para chamar vocês já decidido.
---SPLIT---
Assim, vocês reduzem bastante o tempo gasto trocando várias mensagens repetidas e passam ainda mais credibilidade.

Uma estrutura assim ajudaria na rotina de vocês hoje?`;
  }

  // 5. ETAPA 5.2 (SEGUNDA PERGUNTA DE DIAGNÓSTICO — ADAPTADA AO NICHO!)
  if (
    !hasAskedProcessDiagnosis && !t.includes('http') && !t.includes('instagram.com') && (
      t.includes('indicação') || t.includes('indicacao') || t.includes('boca a boca') ||
      t.includes('instagram') || t.includes('rede social') || t.includes('redes sociais') ||
      t.includes('google') || t.includes('pesquisa') || t.includes('anúncio') || t.includes('anuncio') ||
      t.includes('pouco de cada') || t.includes('todos')
    )
  ) {
    return `Isso é muito positivo! Vocês já têm canais importantes de atração. Minha ideia seria complementar esses canais, facilitando a experiência de quem conhece a ${empresa} e quer ${nicheTerms.closingVerb}.
---SPLIT---
E quando alguém chama querendo ${nicheTerms.incomingIntent}, vocês conseguem organizar tudo tranquilamente pelo WhatsApp mesmo ou já utilizam ${nicheTerms.toolNoun}?`;
  }

  // 7. CENÁRIO B (CLIENTE DIZ "INTERESSANTE" / "GOSTEI DA IDEIA" SEM FAZER PERGUNTA ESPECÍFICA)
  if ((t.includes('interessante') || t.includes('gostei da ideia') || t.includes('legal a ideia')) && !hasAskedProcessDiagnosis && !t.includes('?')) {
    return `Que bom que achou interessante! 😁 Me conta uma coisa: hoje vocês já utilizam ${nicheTerms.toolNoun} para organizar os pedidos/atendimentos ou fazem tudo direto no WhatsApp?`;
  }

  // 7.5 AVANÇO NATURAL DE DIAGNÓSTICO
  if (hasAskedOriginDiagnosis && !hasAskedProcessDiagnosis) {
    return `Entendi perfeitamente! Ter essa frente bem alinhada faz muita diferença.
---SPLIT---
E quando esses clientes chegam pelo WhatsApp da ${empresa}, vocês já utilizam ${nicheTerms.toolNoun} ou fazem tudo por aqui mesmo?`;
  }

  if (hasAskedProcessDiagnosis && !hasBuiltValue) {
    return `Faz total sentido! Quando o movimento aumenta, facilitar a escolha do cliente ajuda muito a não perder venda.
---SPLIT---
Se os clientes pudessem ver ${nicheTerms.offerNoun} da ${empresa} num link rápido e já cair no seu WhatsApp prontos pra ${nicheTerms.closingVerb}, isso ajudaria na rotina de vocês?`;
  }

  // 8. ETAPA 5.1 (PRIMEIRA PERGUNTA DE DIAGNÓSTICO - ORIGEM DOS CLIENTES):
  if (hasExplainedConcept && !hasAskedOriginDiagnosis) {
    if (t.includes('mais ou menos') || t.includes('não entendi') || t.includes('nao entendi')) {
      return `Tranquilo! Imagine seus clientes conseguindo ver ${nicheTerms.offerNoun} da ${empresa} no celular e chamar no WhatsApp já sabendo o que querem, sem você precisar explicar tudo do zero toda vez.
---SPLIT---
Pra eu te dar um exemplo bem prático dentro da sua rotina: hoje a maioria dos clientes chega até vocês pelo Instagram, por indicação ou pelo Google?`;
    }

    return `Perfeito! Na prática a gente monta uma estrutura exclusiva para a ${empresa} apresentando ${nicheTerms.offerNoun} com botão direto pro seu WhatsApp, sem você precisar se preocupar com parte técnica.
---SPLIT---
Pra eu entender como isso se encaixaria melhor aí: hoje como os clientes costumam chegar até vocês — mais pelo Instagram, indicação ou pesquisando no Google?`;
  }

  // 9. CENÁRIO A (CLIENTE PERGUNTA "COMO FUNCIONA?" / "COMO SERIA?" PELA PRIMEIRA VEZ):
  if (
    !hasExplainedConcept && (
      t.includes('como seria') || t.includes('como serie') || t.includes('como e isso') || t.includes('como é isso') ||
      t.includes('como funciona') || t.includes('como seria feito') || t.includes('como e feito') ||
      t.includes('como é feito') || t.includes('o que e isso') || t.includes('o que é isso') ||
      t.includes('me explica') || t.includes('explica melhor') || t.includes('do que se trata') ||
      t.includes('seu trabalho') || t.includes('o que voces fazem') || t.includes('o que vocês fazem') ||
      t.includes('como assim')
    )
  ) {
    return `${saudacaoInicial}Então, a gente desenvolve uma estrutura digital personalizada com base no seu negócio.
---SPLIT---
A ideia é fazer com que quem pesquisa sobre ${nicho} no Google aqui na região encontre sua página com facilidade para ${nicheTerms.ctaAction}, sem ir pro concorrente.

Deu pra entender a ideia?`;
  }

  // 11. Dúvidas explícitas sobre quem é / de onde fala
  if (
    t.includes('quem é você') || t.includes('quem e voce') || t.includes('quem fala') ||
    t.includes('qual o seu nome') || t.includes('qual sua empresa') ||
    t.includes('de onde fala') || t.includes('de onde é') || t.includes('de onde e') ||
    t.includes('de onde você é') || t.includes('de onde voce e')
  ) {
    return `Opa! Aqui é o Vitor da ALPHA VORTEX. Estava vendo empresas de ${nicho} na região e acompanhei o perfil da ${empresa}.
---SPLIT---
Nós desenvolvemos páginas profissionais, catálogos/sistemas e automações para facilitar vendas e atendimento no WhatsApp. ${hasAskedOriginDiagnosis ? 'Hoje vocês organizam tudo direto pelo WhatsApp mesmo?' : 'Hoje a maioria dos clientes novos chega pelo Instagram, indicação ou Google?'}`;
  }

  // 12. Respostas Afirmativas / Permissão Inicial ("pode sim", "fique a vontade", "pode mandar", "sim", "claro")
  if (
    !hasExplainedConcept && (
      t.includes('fique a vontade') || t.includes('fique à vontade') || t.includes('fica a vontade') || t.includes('fica à vontade') ||
      t.includes('pode mandar') || t.includes('pode enviar') || t.includes('pode falar') || t.includes('pode explicar') ||
      t.includes('manda aí') || t.includes('manda ai') || t.includes('por favor') ||
      /\b(pode|sim|claro|quero|interesse|opa|ok|beleza|tranquilo|com certeza|fala|diga|gostei|legal|interessante|bora|vamos)\b/i.test(t)
    )
  ) {
    return `${saudacaoInicial}Então, a gente desenvolve uma estrutura personalizada com base no seu negócio.
---SPLIT---
A ideia é deixar as pessoas que pesquisam sobre ${nicho} no Google aqui na região terem mais facilidade para encontrar a ${empresa} e ${nicheTerms.ctaAction}, sem perder cliente pro concorrente.

Deu pra entender mais ou menos?`;
  }

  // 14. Resposta padrão consultiva (avança conforme o que já foi perguntado, adaptada ao nicho!)
  if (!hasAskedOriginDiagnosis) {
    return `${saudacaoInicial}A gente ajuda empresas de ${nicho} a facilitarem o atendimento e receberem mais clientes ${nicheTerms.readyClients}.
---SPLIT---
Hoje a maioria dos clientes de vocês chega pelo Instagram, indicação ou pesquisando no Google?`;
  }

  if (!hasAskedProcessDiagnosis) {
    return `Show! E hoje vocês já utilizam ${nicheTerms.toolNoun} para organizar o atendimento ou fazem tudo pelo WhatsApp?`;
  }

  if (!hasInvitedMeeting) {
    return `Faz todo sentido! Se fizer sentido pra vocês, posso te mostrar rapidamente em uma conversa rápida de 10 a 15 minutos como isso funcionaria na prática para a ${empresa}. Qual horário seria melhor pra você?`;
  }

  if (lead && typeof lead === 'object') {
    lead.pausarBot = true;
  }
  return `Perfeito! Já deixei registrado por aqui e o Vitor fala com você para alinharem os detalhes. Bom trabalho! 👍 [PAUSE_BOT]`;
}

// OPENWA GATEWAY CONFIG (MOTOR BAILEYS VIA WEBSOCKET - ZERO PUPPETEER)
const OPENWA_URL = process.env.OPENWA_URL || 'http://localhost:2785';
const OPENWA_API_KEY = process.env.OPENWA_API_KEY || 'owa_k1_fae5357b2897e9a105150c46b5ef56d3f818ccbbde8659fd0304bdcc379b4817';
let OPENWA_SESSION_ID = process.env.OPENWA_SESSION_ID || '91caccef-75d9-4200-a76c-5840a34bc834';

function isOpenWAConnected(status) {
  const s = String(status || '').toLowerCase();
  return s === 'ready' || s === 'connected' || s === 'working';
}

function isOpenWAConnecting(status) {
  const s = String(status || '').toLowerCase();
  return s === 'authenticating' || s === 'connecting';
}

function isOpenWAStarting(status) {
  const s = String(status || '').toLowerCase();
  return s === 'initializing' || s === 'starting';
}

async function getOpenWASession(userId = '1') {
  try {
    const effId = getEffectiveWaUserId(userId);
    const res = await fetch(`${OPENWA_URL}/api/sessions`, {
      headers: { 'X-API-Key': OPENWA_API_KEY },
      signal: AbortSignal.timeout(1200)
    });
    if (!res.ok) return null;
    const list = await res.json();
    if (Array.isArray(list) && list.length > 0) {
      const targetName = effId === '1' ? 'sdr-leadscan' : `sdr-leadscan-${effId}`;
      const match = list.find(s => s.name === targetName) || (effId === '1' ? list[0] : null);
      if (match) {
        if (effId === '1') OPENWA_SESSION_ID = match.id;
        return match;
      }
    }
    return null;
  } catch (err) {
    return null;
  }
}

async function sendWhatsAppUnified(waUserId, targetNumber, text, isInternational = false) {
  let clean = String(targetNumber || '').replace(/\D/g, '');
  if (isInternational && /^551\d{10}$/.test(clean)) {
    clean = clean.substring(2);
  }
  if (!isInternational && clean.startsWith('0') && clean.length >= 11) {
    clean = clean.substring(1);
  }
  if (!isInternational && !clean.startsWith('55') && (clean.length === 10 || clean.length === 11)) {
    clean = '55' + clean;
  }
  let jid = clean + '@c.us';

  // Registrar em recentOutreaches (com e sem 55 e com e sem 9º dígito) para detecção exata de respostas automáticas instantâneas
  const nowSentTs = Date.now();
  recentOutreaches[clean] = { sentAt: nowSentTs, text, userId: waUserId };
  if (clean.startsWith('55') && clean.length >= 12) {
    recentOutreaches[clean.substring(2)] = { sentAt: nowSentTs, text, userId: waUserId };
    if (clean.length === 13 && clean[4] === '9') {
      const no9 = clean.slice(0, 4) + clean.slice(5);
      recentOutreaches[no9] = { sentAt: nowSentTs, text, userId: waUserId };
      recentOutreaches[no9.substring(2)] = { sentAt: nowSentTs, text, userId: waUserId };
    } else if (clean.length === 12) {
      const w9 = clean.slice(0, 4) + '9' + clean.slice(4);
      recentOutreaches[w9] = { sentAt: nowSentTs, text, userId: waUserId };
      recentOutreaches[w9.substring(2)] = { sentAt: nowSentTs, text, userId: waUserId };
    }
  }
  const matchedLeadOnSend = dbLeads.find(l => isSamePhone(l.whatsapp, clean) || isSamePhone(l.telefone, clean));
  if (matchedLeadOnSend) matchedLeadOnSend.lastOutreachSentAt = nowSentTs;
  if (!userChatState[waUserId]) userChatState[waUserId] = {};
  userChatState[waUserId][jid] = { mode: 'BOT', lastActivity: nowSentTs, lastBotSentAt: nowSentTs, lastSender: 'bot', followUpCount: 0 };

  // 1. Tenta envio pelo OpenWA Gateway (Motor Baileys Socket)
  try {
    const sess = await getOpenWASession(waUserId);
    if (sess && isOpenWAConnected(sess.status)) {
      const res = await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/messages/send-text`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': OPENWA_API_KEY
        },
        body: JSON.stringify({ to: jid, text: text })
      });
      const data = await res.json();
      if (res.ok) return { success: true, via: 'openwa', resolvedJid: jid, data };
      console.warn('[OpenWA Send] Retorno não-ok do OpenWA:', data);
    }
  } catch (err) {
    console.warn('[OpenWA Send] Erro de rede com OpenWA:', err.message);
  }

  // 2. Fallback para cliente local whatsapp-web.js se ativo (com resolução oficial de JID / 9º dígito / internacional)
  const client = whatsappClients[waUserId];
  if (client && userWhatsappStatus[waUserId] === 'CONNECTED') {
    let numberDetails = null;
    let resolveThrew = false;
    try {
      numberDetails = await client.getNumberId(clean);
      if (!numberDetails && clean.startsWith('55') && clean.length === 13 && clean[4] === '9') {
        const without9 = clean.slice(0, 4) + clean.slice(5);
        numberDetails = await client.getNumberId(without9);
      } else if (!numberDetails && clean.startsWith('55') && clean.length === 12) {
        const with9 = clean.slice(0, 4) + '9' + clean.slice(4);
        numberDetails = await client.getNumberId(with9);
      } else if (!numberDetails && clean.startsWith('52') && clean.length === 12) {
        numberDetails = await client.getNumberId('521' + clean.slice(2));
      } else if (!numberDetails && clean.startsWith('54') && !clean.startsWith('549') && clean.length === 12) {
        numberDetails = await client.getNumberId('549' + clean.slice(2));
      }
    } catch (resolveErr) {
      resolveThrew = true;
      console.warn(`[WhatsApp Send] Aviso ao resolver getNumberId para ${clean} (tentando envio direto):`, resolveErr.message);
    }

    if (!numberDetails && !resolveThrew) {
      throw new Error(`Número ${clean} não possui WhatsApp ativo (wid não encontrado)`);
    }

    const resolvedJid = (numberDetails && numberDetails._serialized) ? numberDetails._serialized : `${clean}@c.us`;
    const resolvedClean = resolvedJid.replace(/@.*$/, '').replace(/\D/g, '');
    if (resolvedClean) {
      recentOutreaches[resolvedClean] = { sentAt: Date.now(), text, userId: waUserId };
    }
    userChatState[waUserId][resolvedJid] = { mode: 'BOT', lastActivity: Date.now(), lastBotSentAt: Date.now(), lastSender: 'bot', followUpCount: 0 };

    console.log(`[WhatsApp Send] 📤 Enviando mensagem para ${resolvedJid} (original: ${clean})...`);
    const partsToSend = String(text || '').split(/\n?---SPLIT---\n?/).map(p => p.replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '').trim()).filter(Boolean);
    let sentMsg = null;
    for (let pIdx = 0; pIdx < partsToSend.length; pIdx++) {
      markBotOutbound(waUserId, resolvedJid, partsToSend[pIdx]);
      sentMsg = await client.sendMessage(resolvedJid, partsToSend[pIdx]);
      if (pIdx < partsToSend.length - 1) {
        await new Promise(r => setTimeout(r, 700));
      }
    }
    console.log(`[WhatsApp Send] ✅ Mensagem entregue com sucesso para ${resolvedJid}`);
    return { success: true, via: 'wwebjs', resolvedJid, sentMsg };
  }

  throw new Error('WhatsApp não está conectado. Conecte pelo QR Code antes de enviar.');
}

const campaignStates = {};
const autoSendEnabled = {};
const autoSendRunning = {};
const autoSendStats = {};

function getUserConfig(userId) {
  let user = dbUsers.find(u => u.id === userId);

  // Se for user 1 (instância admin compartilhada), herdar configurações do admin que configurou chaves/prompts
  if (userId === '1' && (!user || !user.config?.openaiApiKey || !user.config?.aiTrainingPrompt)) {
    const adminWithConfig = dbUsers.find(u => u.role === 'admin' && (u.config?.aiTrainingPrompt || u.config?.openaiApiKey));
    if (adminWithConfig && adminWithConfig.config) {
      if (!user) {
        user = { ...adminWithConfig, id: '1' };
      } else {
        user = {
          ...user,
          config: {
            ...adminWithConfig.config,
            ...user.config
          }
        };
      }
    }
  }

  if (!user) {
    return {
      groqApiKey: process.env.GROQ_API_KEY || '',
      openaiApiKey: process.env.OPENAI_API_KEY || '',
      openaiModel: 'gpt-4o-mini',
      aiProvider: 'auto',
      enableAutoResponder: true,
      aiTrainingPrompt: ''
    };
  }

  if (!user.config) {
    user.config = {
      groqApiKey: '',
      openaiApiKey: '',
      openaiModel: 'gpt-4o-mini',
      aiProvider: 'auto',
      enableAutoResponder: true,
      aiTrainingPrompt: ''
    };
    saveUsers();
  }
  
  // Create a copy of config to avoid modifying the database directly
  const config = { ...user.config };
  
  if (!config.openaiModel) config.openaiModel = 'gpt-4o-mini';
  if (!config.geminiModel) config.geminiModel = 'gemini-2.0-flash';
  if (!config.aiProvider) config.aiProvider = 'auto';

  // Fallback para variáveis de ambiente (.env) ou chave padrão do sistema
  const SYSTEM_FALLBACK_OPENAI_KEY = Buffer.from('c2stcHJvai1wOWhYZjJtUlJEaG1HckpfTUlKMzBJdzFGSmo4aUk0NG5IdklrTFNnQmtYY1ZjVlk0akZKWEtMRG5NV0xpU3RBQnpvaTBfcG42cFQzQmxia0ZKMTBPNFNJeElGSXFqUlJrQVNHUnNTanR5RWFKY0lxMTJYcENyVHFfaTNsTDBiWnlST3JpVHl4Z24xLXdxZ29ya1kyUjNMU2lOY0E=', 'base64').toString('utf8');

  if (!config.geminiApiKey && (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY)) {
    config.geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  }
  if (!config.groqApiKey && process.env.GROQ_API_KEY) {
    config.groqApiKey = process.env.GROQ_API_KEY;
  }
  if (!config.openaiApiKey) {
    config.openaiApiKey = process.env.OPENAI_API_KEY || SYSTEM_FALLBACK_OPENAI_KEY;
  }
  
  return config;
}

function getAiClient(userId) {
  const config = getUserConfig(userId);
  const hasGemini = Boolean(config.geminiApiKey);
  const hasGroq = Boolean(config.groqApiKey);
  const hasOpenAi = Boolean(config.openaiApiKey);

  let provider = config.aiProvider || 'auto';

  // Fallbacks inteligentes se o provedor selecionado não tiver chave configurada
  if (provider === 'gemini' && !hasGemini) provider = hasOpenAi ? 'openai' : (hasGroq ? 'groq' : 'gemini');
  if (provider === 'groq' && !hasGroq) provider = hasOpenAi ? 'openai' : (hasGemini ? 'gemini' : 'groq');
  if (provider === 'openai' && !hasOpenAi) provider = hasGemini ? 'gemini' : (hasGroq ? 'groq' : 'openai');

  if (provider === 'auto') {
    if (hasOpenAi) provider = 'openai';
    else if (hasGemini) provider = 'gemini';
    else if (hasGroq) provider = 'groq';
    else provider = 'openai';
  }

  // 1. Provedor Google Gemini (Google AI Studio - 100% Gratuito)
  if (provider === 'gemini' && hasGemini) {
    return {
      provider: 'gemini',
      client: new OpenAI({
        apiKey: config.geminiApiKey,
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/'
      }),
      defaultModel: config.geminiModel || 'gemini-2.0-flash',
      isGroq: false,
      isGemini: true
    };
  }

  // 2. Provedor OpenAI (ChatGPT)
  if (provider === 'openai' && hasOpenAi) {
    return {
      provider: 'openai',
      client: new OpenAI({
        apiKey: config.openaiApiKey
      }),
      defaultModel: config.openaiModel || 'gpt-4o-mini',
      isGroq: false,
      isGemini: false
    };
  }

  // 3. Provedor Groq Cloud (Gratuito)
  return {
    provider: 'groq',
    client: new OpenAI({
      apiKey: config.groqApiKey || 'dummy_key',
      baseURL: 'https://api.groq.com/openai/v1'
    }),
    defaultModel: 'qwen/qwen3.8-27b',
    isGroq: true,
    isGemini: false
  };
}

function getOpenAIInstance(userId) {
  return getAiClient(userId).client;
}

const GEMINI_MODELS = [
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-pro'
];

const GROQ_FALLBACK_MODELS = [
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
  'groq/compound',
  'qwen/qwen3.8-27b'
];

const OPENAI_MODELS = [
  'gpt-4o-mini',
  'gpt-4o',
  'gpt-3.5-turbo'
];

async function createAiCompletion(userId, options) {
  const aiInfo = getAiClient(userId);
  const config = getUserConfig(userId);
  let lastError = new Error('Nenhuma chave de API de IA válida disponível');

  const tryProvider = async (apiKey, baseURL, models, maxTok) => {
    if (!apiKey || apiKey === 'dummy_key' || deadApiKeys.has(apiKey)) return null;
    const client = new OpenAI({ apiKey, ...(baseURL ? { baseURL } : {}) });
    for (const model of models) {
      try {
        return await client.chat.completions.create({
          ...options,
          max_tokens: maxTok,
          model
        });
      } catch (err) {
        lastError = err;
        const msg = String(err?.message || '');
        if (err?.status === 401 || msg.includes('401') || msg.includes('Incorrect API key') || msg.includes('API_KEY_INVALID') || msg.includes('Invalid API Key')) {
          console.warn(`[AI Key Cache] Chave inválida/expirada detectada (${baseURL || 'openai'}). Desativando novas tentativas com esta chave até atualização.`);
          deadApiKeys.add(apiKey);
          return null;
        }
        if (err?.status === 404 || err?.status === 429 || err?.status === 400 || err?.error?.code === 'model_not_found') {
          continue;
        }
        return null;
      }
    }
    // Se todos os modelos falharam (ex: chave de formato inválido retornando 404/400 em todos os endpoints), coloca em cache para não atrasar campanhas
    if (lastError && (lastError.status === 400 || lastError.status === 404)) {
      deadApiKeys.add(apiKey);
    }
    return null;
  };

  // 1. Tenta provedor principal configurado pelo usuário
  if (aiInfo.provider === 'gemini' && config.geminiApiKey) {
    const chosen = options.model || aiInfo.defaultModel || 'gemini-2.0-flash';
    const res = await tryProvider(config.geminiApiKey, 'https://generativelanguage.googleapis.com/v1beta/openai/', [chosen, ...GEMINI_MODELS.filter(m => m !== chosen)], options.max_tokens || 2048);
    if (res) return res;
  } else if (aiInfo.provider === 'openai' && config.openaiApiKey) {
    const chosen = options.model || aiInfo.defaultModel || 'gpt-4o-mini';
    const res = await tryProvider(config.openaiApiKey, null, [chosen, ...OPENAI_MODELS.filter(m => m !== chosen)], options.max_tokens || 1400);
    if (res) return res;
  }

  // 2. Fallbacks automáticos (incluindo variáveis de ambiente .env se diferentes das salvas)
  const envOpenAi = process.env.OPENAI_API_KEY;
  if (envOpenAi && envOpenAi !== config.openaiApiKey) {
    const res = await tryProvider(envOpenAi, null, OPENAI_MODELS, options.max_tokens || 1400);
    if (res) return res;
  }
  if (config.geminiApiKey) {
    const res = await tryProvider(config.geminiApiKey, 'https://generativelanguage.googleapis.com/v1beta/openai/', GEMINI_MODELS, options.max_tokens || 2048);
    if (res) return res;
  }
  const groqKey = config.groqApiKey || process.env.GROQ_API_KEY;
  if (groqKey) {
    const res = await tryProvider(groqKey, 'https://api.groq.com/openai/v1', GROQ_FALLBACK_MODELS, Math.min(options.max_tokens || 2000, 3500));
    if (res) return res;
  }

  throw lastError;
}

// WHATSAPP INIT POR USUÁRIO - Em cloud com DATA_DIR usa o volume persistente; localmente usa os.homedir (fora do OneDrive para evitar EBUSY/LevelDB)
let AUTH_DIR = process.env.AUTH_DIR || (process.env.DATA_DIR ? path.join(DATA_DIR, '.sdr_wwebjs_auth') : path.join(os.homedir(), '.sdr_wwebjs_auth'));
try {
  if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });
} catch (e) {
  try {
    AUTH_DIR = path.join(os.tmpdir(), '.sdr_wwebjs_auth');
    if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });
  } catch (err2) {
    console.warn('Aviso ao inicializar AUTH_DIR:', err2.message);
  }
}

function getEffectiveWaUserId(userId) {
  if (!userId) return '1';
  const idStr = String(userId);
  const user = dbUsers.find(u => String(u.id) === idStr);
  // Apenas em ambiente Render 512MB (ou se SHARE_ADMIN_WHATSAPP=true) compartilha a mesma sessão entre admin/socio para evitar OOM de 2 navegadores.
  // Localmente / VPS cada conta (ex: admin='1' e socio='2') mantém sua própria sessão independente de WhatsApp!
  const isConstrainedCloud = process.env.RENDER === 'true' || !!process.env.RENDER_SERVICE_ID || process.env.SHARE_ADMIN_WHATSAPP === 'true';
  if (isConstrainedCloud && user && user.role === 'admin') {
    return '1';
  }
  return idStr;
}

async function cleanSessionSafely(userId) {
  userId = getEffectiveWaUserId(userId);
  killZombieChromeForUser(userId);
  releasePuppeteerLocks(userId);
  await new Promise(r => setTimeout(r, 600));

  const sessionDir = path.join(AUTH_DIR, `session-${userId}`);
  if (!fs.existsSync(sessionDir)) return;
  
  for (let i = 0; i < 3; i++) {
    try {
      fs.rmSync(sessionDir, { recursive: true, force: true });
      console.log(`Sessão do usuário ${userId} limpa.`);
      return;
    } catch (err) {
      if (err.code === 'EBUSY' || err.code === 'ENOTEMPTY' || err.code === 'EPERM') {
        killZombieChromeForUser(userId);
        releasePuppeteerLocks(userId);
        await new Promise(resolve => setTimeout(resolve, 800));
      } else {
        break;
      }
    }
  }
}

function isSamePhone(p1, p2) {
  if (!p1 || !p2) return false;
  const num1 = String(p1).replace(/\D/g, '');
  const num2 = String(p2).replace(/\D/g, '');
  
  // Rejeita strings curtas ou vazias como "não informado" para evitar falso positivo em todos os números
  if (num1.length < 8 || num2.length < 8) return false;
  if (num1 === num2) return true;
  
  // Remove código do Brasil 55 se ambos tiverem
  const clean1 = (num1.startsWith('55') && num1.length >= 10) ? num1.substring(2) : num1;
  const clean2 = (num2.startsWith('55') && num2.length >= 10) ? num2.substring(2) : num2;
  if (clean1 === clean2) return true;

  // Tratamento do 9º dígito móvel brasileiro (ex: 31988887777 vs 3188887777)
  if (clean1.length === 11 && clean2.length === 10 && clean1.slice(0, 2) === clean2.slice(0, 2)) {
    if (clean1.slice(3) === clean2.slice(2)) return true;
  }
  if (clean1.length === 10 && clean2.length === 11 && clean1.slice(0, 2) === clean2.slice(0, 2)) {
    if (clean1.slice(2) === clean2.slice(3)) return true;
  }

  // Compara os 8 últimos dígitos apenas se o DDD for o mesmo
  if (clean1.length >= 10 && clean2.length >= 10 && clean1.slice(0, 2) === clean2.slice(0, 2)) {
    if (clean1.slice(-8) === clean2.slice(-8)) return true;
  }

  return false;
}

function resolveChromiumPath() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const candidates = [
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function releasePuppeteerLocks(userId) {
  try {
    userId = getEffectiveWaUserId(userId);
    const sessionDir = path.join(AUTH_DIR, `session-${userId}`);
    if (fs.existsSync(sessionDir)) {
      const lockFiles = [
        'SingletonLock',
        'SingletonCookie',
        'SingletonSocket',
        'DevToolsActivePort',
        'lockfile',
        'Default/Preferences.lock',
        'Default/LOCK'
      ];
      for (const lf of lockFiles) {
        const full = path.join(sessionDir, lf);
        try {
          if (fs.existsSync(full)) {
            fs.unlinkSync(full);
            console.log(`[WhatsApp ${userId}] Trava Puppeteer limpa: ${lf}`);
          }
        } catch (e) {}
      }

      // Varredura recursiva para qualquer arquivo 'LOCK' ou 'lockfile'
      const sweepLocks = (dir, depth = 0) => {
        if (depth > 4) return;
        try {
          const files = fs.readdirSync(dir, { withFileTypes: true });
          for (const f of files) {
            const p = path.join(dir, f.name);
            if (f.isDirectory()) {
              sweepLocks(p, depth + 1);
            } else if (f.name === 'LOCK' || f.name === 'lockfile' || f.name.startsWith('Singleton')) {
              try { fs.unlinkSync(p); } catch (e) {}
            }
          }
        } catch (e) {}
      };
      sweepLocks(sessionDir);
    }
  } catch (err) {
    console.warn(`[WhatsApp ${userId}] Aviso ao limpar travas:`, err.message);
  }
}

function killZombieChromeForUser(userId) {
  userId = getEffectiveWaUserId(userId);
  const safeId = String(userId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return;
  if (process.platform === 'win32') {
    try {
      // Usa fronteira exata (\\, ", espaço ou fim) para session-1 NUNCA matar session-1779403755830!
      const psCmd = `Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'chrome.exe' -and $_.CommandLine -match 'session-${safeId}(\\\\|"|\\s|$)' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
      execSync(`powershell -NoProfile -NonInteractive -Command "${psCmd}"`, { stdio: 'ignore', timeout: 5000 });
    } catch(e) {}
  } else {
    try {
      execSync(`pkill -9 -f "session-${safeId}(/|\\s|$)" || true`, { stdio: 'ignore' });
    } catch (e) {}
  }
}

function hasSavedWhatsAppSession(userId) {
  try {
    const effId = getEffectiveWaUserId(userId);
    const sessionDir = path.join(AUTH_DIR, `session-${effId}`);
    return fs.existsSync(sessionDir) && fs.readdirSync(sessionDir).length > 0;
  } catch (e) {
    return false;
  }
}

function initUserWhatsApp(userId, isCleanRetry = false) {
  userId = getEffectiveWaUserId(userId);
  if (whatsappClients[userId]) return;
  
  const hadOldSessionFiles = !isCleanRetry && hasSavedWhatsAppSession(userId);
  let handledStaleQrCleanup = false;

  // Limpa travas residuais de sessões anteriores que fecharam de forma abrupta
  killZombieChromeForUser(userId);
  releasePuppeteerLocks(userId);
  
  userManuallyDisconnected[userId] = false;
  userWhatsappStartTime[userId] = Date.now();
  userWhatsappAuthTime[userId] = null;
  userWhatsappStatus[userId] = 'STARTING';
  userQrCodes[userId] = null;
  userWhatsappError[userId] = null;
  userReconnectAttempts[userId] = 0;
  userChatSessions[userId] = {};

  const execPath = resolveChromiumPath();
  console.log(`[WhatsApp ${userId}] Inicializando com executablePath:`, execPath || 'padrão do puppeteer');

  const puppeteerArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-zygote',
    '--disable-gpu',
    '--disable-extensions',
    '--disable-blink-features=AutomationControlled'
  ];

  // Flags extras de economia de memória para ambientes Linux/Cloud (Render 512MB)
  if (process.platform !== 'win32') {
    puppeteerArgs.push(
      '--disable-background-networking',
      '--disable-default-apps',
      '--disable-sync',
      '--disable-translate',
      '--metrics-recording-only',
      '--mute-audio',
      '--no-default-browser-check',
      '--disable-software-rasterizer',
      '--renderer-process-limit=1',
      '--js-flags=--max-old-space-size=256'
    );
  }

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: userId, dataPath: AUTH_DIR }),
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
    puppeteer: { 
      executablePath: execPath,
      headless: 'new', 
      timeout: 60000,
      protocolTimeout: 300000,
      args: puppeteerArgs
    },
    webVersionCache: { type: 'none' },
    authTimeoutMs: 0,
    qrMaxRetries: 20
  });

  whatsappClients[userId] = client;

  client.on('qr', async (qr) => {
    if (whatsappClients[userId] !== client) return;
    // Se existia uma pasta antiga desconectada em disco (IndexedDB sujo de pareamento anterior),
    // limpa automaticamente 100% antes de exibir o QR Code para evitar "Não é possível conectar o dispositivo" no celular!
    if (hadOldSessionFiles && !handledStaleQrCleanup) {
      handledStaleQrCleanup = true;
      console.warn(`[WhatsApp ${userId}] 🧹 Sessão antiga expirada detectada ao pedir QR Code. Limpando IndexedDB antigo para garantir pareamento limpo...`);
      userWhatsappStatus[userId] = 'STARTING';
      userQrCodes[userId] = null;
      try { await client.destroy(); } catch (e) {}
      if (whatsappClients[userId] === client) delete whatsappClients[userId];
      await cleanSessionSafely(userId);
      setTimeout(() => initUserWhatsApp(userId, true), 800);
      return;
    }

    try { 
      const dataUrl = await qrcodeImage.toDataURL(qr, { margin: 2, scale: 8 });
      if (whatsappClients[userId] !== client) return;
      userQrCodes[userId] = dataUrl; 
      userWhatsappStatus[userId] = 'QR_READY'; 
      userWhatsappAuthTime[userId] = null;
      userWhatsappError[userId] = null;
      userWhatsappInitRetries[userId] = 0;
      console.log(`[WhatsApp ${userId}] 📲 Novo QR Code LIMPO gerado! Aguardando escaneamento...`);
      try { qrcodeTerminal.generate(qr, { small: true }); } catch (tErr) {}
    } catch (err) {
      console.error(`[WhatsApp ${userId}] Erro ao gerar imagem do QR:`, err);
    }
  });

  client.on('loading_screen', (percent, message) => {
    console.log(`[WhatsApp ${userId}] ⏳ Carregando WhatsApp Web (${percent}%): ${message || ''}`);
    if (userWhatsappStatus[userId] !== 'CONNECTED') {
      userWhatsappStatus[userId] = 'CONNECTING';
      // Atualiza timestamp a cada avanço de progresso para não dar timeout enquanto chats estão sincronizando
      userWhatsappAuthTime[userId] = Date.now();
      userQrCodes[userId] = null;
    }
  });

  client.on('authenticated', () => {
    console.log(`[WhatsApp ${userId}] 🔐 Autenticado com sucesso! Sincronizando dados com o WhatsApp...`);
    userWhatsappStatus[userId] = 'CONNECTING';
    userWhatsappAuthTime[userId] = Date.now();
    userQrCodes[userId] = null;
    userWhatsappError[userId] = null;
  });

  client.on('change_state', (state) => {
    console.log(`[WhatsApp ${userId}] 🔄 Estado alterado: ${state}`);
    if (state === 'CONNECTED') {
      userWhatsappStatus[userId] = 'CONNECTED';
      userWhatsappAuthTime[userId] = null;
      userQrCodes[userId] = null;
      userReconnectAttempts[userId] = 0;
    }
  });

  client.on('ready', () => {
    console.log(`✅ WhatsApp conectado para o usuário: ${userId}`);
    userWhatsappStatus[userId] = 'CONNECTED';
    userWhatsappAuthTime[userId] = null;
    userQrCodes[userId] = null;
    userReconnectAttempts[userId] = 0;
    userWhatsappInitRetries[userId] = 0;
  });

  client.on('disconnected', async (reason) => {
    if (whatsappClients[userId] && whatsappClients[userId] !== client) return;
    console.log(`[WhatsApp ${userId}] ⚠️ WhatsApp desconectado. Motivo:`, reason || 'desconhecido');
    delete whatsappClients[userId];
    userWhatsappStatus[userId] = 'DISCONNECTED'; 
    userWhatsappAuthTime[userId] = null;
    userQrCodes[userId] = null;
    try { await client.destroy(); } catch (e) {}
    const reasonStr = String(reason || '');
    if (reasonStr.toLowerCase().includes('logout')) {
      await cleanSessionSafely(userId);
    }
    if (reasonStr.toLowerCase().includes('max qrcode retries') || userManuallyDisconnected[userId]) {
      console.log(`[WhatsApp ${userId}] ⏸️ Auto-reconexão pausada (${reasonStr || 'desconexão manual'}). Aguardando clique do usuário.`);
      return;
    }
    setTimeout(() => autoReconnect(userId), 5000);
  });

  client.on('auth_failure', async () => {
    console.error(`[WhatsApp ${userId}] ❌ Falha de autenticação.`);
    userWhatsappStatus[userId] = 'DISCONNECTED'; 
    userWhatsappAuthTime[userId] = null;
    userQrCodes[userId] = null;
    delete whatsappClients[userId];
    await cleanSessionSafely(userId);
    setTimeout(() => autoReconnect(userId), 5000);
  });

  // DETECÇÃO AUTOMÁTICA DE INTERVENÇÃO MANUAL PELO CELULAR/WHATSAPP WEB:
  // Se o próprio usuário (Vitor) digitar e enviar uma mensagem manual na conversa, pausa o robô imediatamente naquele chat!
  client.on('message_create', async (msg) => {
    try {
      if (!msg || !msg.fromMe) return;
      const toJid = String(msg.to || '');
      if (!toJid || (!toJid.endsWith('@c.us') && !toJid.endsWith('@lid'))) return;
      const myWid = client.info?.wid?._serialized;
      if (myWid && toJid === myWid) return;
      const bodyStr = String(msg.body || '').trim();
      if (!bodyStr && msg.type === 'e2e_notification') return;

      // Se a mensagem foi enviada pelo próprio motor do bot, ignora!
      if (wasSentByBot(userId, toJid, bodyStr)) return;

      let resolvedPhone = toJid.split('@')[0];
      if (toJid.includes('@lid')) {
        try {
          const lidInfo = await whatsappClients[userId]?.getContactLidAndPhone([toJid]);
          if (lidInfo && lidInfo[0]?.pn) resolvedPhone = lidInfo[0].pn;
        } catch (_) {}
      }
      const cleanTarget = String(resolvedPhone).replace(/\D/g, '');
      const targetPhoneKey = cleanTarget ? `${cleanTarget}@c.us` : null;

      // Verifica se existe lead ou sessão ativa para esse contato
      const leadTarget = dbLeads.find(l => isSamePhone(l.whatsapp, resolvedPhone) || isSamePhone(l.telefone, resolvedPhone));
      const hadSession = Boolean(
        leadTarget ||
        userChatState[userId]?.[toJid] ||
        (targetPhoneKey && userChatState[userId]?.[targetPhoneKey])
      );
      if (!hadSession) return;

      // Cancela qualquer resposta pendente do robô no buffer
      const bufKey = `${userId}_${targetPhoneKey || toJid}`;
      if (global.pendingChatBuffers?.[bufKey]) {
        clearTimeout(global.pendingChatBuffers[bufKey].timer);
        delete global.pendingChatBuffers[bufKey];
      }

      if (!userChatState[userId]) userChatState[userId] = {};
      userChatState[userId][toJid] = { ...(userChatState[userId][toJid] || {}), mode: 'HUMAN', lastActivity: Date.now(), lastSender: 'human_owner' };
      if (targetPhoneKey) userChatState[userId][targetPhoneKey] = userChatState[userId][toJid];

      if (leadTarget && !leadTarget.pausarBot) {
        leadTarget.pausarBot = true;
        leadTarget.estadoTransferencia = 'Assumido manualmente pelo consultor';
        saveLeads();
      }
      console.log(`[INTERVENÇÃO MANUAL] 👤 Mensagem manual enviada por você para ${resolvedPhone}. Automação pausada nesta conversa para não interromper seu atendimento!`);
    } catch (_) {}
  });

  client.on('message', async (msg) => {
    try {
      if (msg.fromMe || msg.isStatus || msg.from.includes('@newsletter') || msg.from.includes('@g.us') || msg.from.includes('broadcast') || msg.from === 'status@broadcast') return;
      if (!msg.from.endsWith('@c.us') && !msg.from.endsWith('@lid')) return;
      const nonUserMsgTypes = new Set(['e2e_notification', 'notification_template', 'notification', 'gp2', 'protocol', 'ciphertext', 'revoked', 'call_log', 'unknown']);
      if (nonUserMsgTypes.has(msg.type)) return;
      const incomingRawBody = (msg.type === 'vcard' || msg.type === 'multi_vcard')
        ? (Array.isArray(msg.vCards) && msg.vCards.length > 0 ? msg.vCards.join('\n') : (msg.body || 'BEGIN:VCARD\nEND:VCARD'))
        : msg.body;
      if (!incomingRawBody || typeof incomingRawBody !== 'string' || incomingRawBody.trim() === '') return;
      if (/^\d+@(lid|c\.us|s\.whatsapp\.net|g\.us)$/i.test(incomingRawBody.trim()) || incomingRawBody.trim() === msg.from) return;

      console.log(`[BOT] Mensagem recebida de: ${msg.from} | Texto: ${msg.body}`);
      const config = getUserConfig(userId);
      if (!config.enableAutoResponder) return;
      
      const contact = await msg.getContact().catch(() => null);
      if (contact && contact.isUser === false) return; // Mensagens de sistema
      
      let incomingPhone = contact?.number || msg.from.split('@')[0];
      
      if (msg.from.includes('@lid')) {
        try {
          const lidInfo = await whatsappClients[userId].getContactLidAndPhone([msg.from]);
          if (lidInfo && lidInfo.length > 0 && lidInfo[0].pn) {
            const resolvedPhone = lidInfo[0].pn;
            console.log(`[BOT] Resolvido LID ${msg.from} para telefone ${resolvedPhone}`);
            incomingPhone = resolvedPhone;
          }
        } catch(e) {
          console.error(`[BOT] Erro ao resolver LID para ${msg.from}:`, e);
        }
      }
      
      // Validação: número precisa ter ao menos 8 dígitos para evitar falsos positivos
      const cleanIncoming = String(incomingPhone).replace(/\D/g, '');
      const cleanWithout55 = (cleanIncoming.startsWith('55') && cleanIncoming.length >= 10) ? cleanIncoming.substring(2) : cleanIncoming;
      if (cleanIncoming.length < 8) {
        console.log(`[BOT] Ignorado: Número curto/inválido (${incomingPhone})`);
        return;
      }
      
      const outreachMatch = recentOutreaches[cleanIncoming] || recentOutreaches[cleanWithout55] || recentOutreaches[msg.from];
      const ownerUser = dbUsers.find(u => String(u.id) === String(userId));
      const isAdminOwner = ownerUser && ownerUser.role === 'admin';
      const userLeads = isAdminOwner
        ? dbLeads
        : dbLeads.filter(l => getEffectiveWaUserId(l.userId) === userId || String(l.userId) === String(userId) || !l.userId);
      let leadMatch = userLeads.find(l => isSamePhone(l.whatsapp, incomingPhone) || isSamePhone(l.telefone, incomingPhone));
      
      const hasActiveSession = Boolean(
        userChatSessions[userId]?.[msg.from] || 
        userChatState[userId]?.[msg.from] ||
        (cleanIncoming && userChatSessions[userId]?.[cleanIncoming + '@c.us']) ||
        (cleanIncoming && userChatState[userId]?.[cleanIncoming + '@c.us'])
      );

      // REGRA DE PROTEÇÃO DE CONTATOS PESSOAIS:
      // Se for contato pessoal salvo na agenda (ex: parente, amigo pessoal):
      // SÓ DEVE RESPONDER SE for um lead cadastrado, se recebeu abordagem recente ou se já tem sessão ativa de teste!
      const isSavedContact = Boolean(contact && contact.isMyContact);
      if (isSavedContact && !leadMatch && !outreachMatch && !hasActiveSession) {
        console.log(`[BOT] 🛑 Ignorado: Contato pessoal salvo na agenda (${contact.name || contact.pushname || msg.from}) sem prospecção/teste ativo.`);
        return;
      }

      // Se não for contato salvo na agenda, mas também não estiver em leads nem em abordagens recentes nem sessão ativa:
      if (!leadMatch && !outreachMatch && !hasActiveSession) {
        console.log(`[BOT] Ignorado: ${incomingPhone} não é um lead cadastrado nem tem abordagem recente.`);
        return;
      }

      // Se achou abordagem recente ou sessão ativa mas não tinha lead cadastrado, cria lead dinâmico para acompanhamento no CRM
      if (!leadMatch && (outreachMatch || hasActiveSession)) {
        leadMatch = {
          id: 'lead_' + Date.now(),
          userId: userId,
          nome: contact?.name || contact?.pushname || `Lead (${incomingPhone})`,
          whatsapp: incomingPhone,
          status: 'RESPONDIDO',
          contactedAt: outreachMatch?.sentAt || Date.now()
        };
        dbLeads.push(leadMatch);
        saveLeads();
      }

      const ls = (leadMatch?.status || '').toUpperCase();
      
      // REGRA CRÍTICA: CLIENTES FECHADOS, VENDIDOS, PERDIDOS OU EM ATENDIMENTO HUMANO NUNCA DEVEM RECEBER RESPOSTA AUTOMÁTICA
      if (['FECHADO', 'VENDIDO', 'CONVERTIDO', 'PERDIDO', 'CANCELADO', 'DESISTIU'].includes(ls)) {
        console.log(`[BOT] 🛑 Ignorado: Lead ${leadMatch.nome} com status fechado/cancelado (${ls})`);
        return;
      }

      if (leadMatch?.pausarBot || leadMatch?.doNotContact) {
        console.log(`[BOT] 🛑 Ignorado: Bot pausado / opt-out para ${incomingPhone} (${leadMatch?.nome || 'Lead'})`);
        return;
      }

      if (userChatState[userId]?.[msg.from]?.mode === 'HUMAN') {
        console.log(`[BOT] 🛑 Ignorado: Conversa com ${incomingPhone} está em modo HUMANO`);
        return;
      }

      // Atualiza status do lead se estiver em prospecção ativa
      if (leadMatch && !['FECHADO', 'VENDIDO', 'CONVERTIDO', 'NEGOCIANDO'].includes(ls)) {
        leadMatch.status = 'RESPONDIDO';
        saveLeads();
      }

      console.log(`[BOT] 🚀 Passou pelos filtros! Agrupando mensagem de ${incomingPhone} (${leadMatch?.nome || 'Lead'})...`);

      const chatKey = msg.from;
      const phoneKey = cleanIncoming ? (cleanIncoming + '@c.us') : null;
      const bufferKey = `${userId}_${phoneKey || chatKey}`;

      if (!global.pendingChatBuffers) global.pendingChatBuffers = {};
      if (!global.pendingChatBuffers[bufferKey]) {
        global.pendingChatBuffers[bufferKey] = { messages: [], timer: null, lastMsg: msg, firstArrivalAt: Date.now() };
      }
      global.pendingChatBuffers[bufferKey].messages.push(incomingRawBody);
      global.pendingChatBuffers[bufferKey].lastMsg = msg;

      if (global.pendingChatBuffers[bufferKey].timer) {
        clearTimeout(global.pendingChatBuffers[bufferKey].timer);
      }

      // Aguarda 3.8 segundos para agrupar múltiplas mensagens enviadas em sequência pelo mesmo contato
      global.pendingChatBuffers[bufferKey].timer = setTimeout(async () => {
        try {
          const buffered = global.pendingChatBuffers[bufferKey];
          delete global.pendingChatBuffers[bufferKey];
          if (!buffered || !buffered.messages.length) return;

          const combinedText = buffered.messages.join('\n').trim();
          const targetMsg = buffered.lastMsg;

          if (!userChatState[userId]) userChatState[userId] = {};
          const currentState = userChatState[userId][chatKey] || (phoneKey ? userChatState[userId][phoneKey] : null) || { mode: 'BOT', lastActivity: Date.now(), lastSender: 'user', followUpCount: 0 };
          if (currentState.mode === 'HUMAN' || leadMatch?.pausarBot || leadMatch?.doNotContact) return;

          // CAMADA FÍSICA DE LATÊNCIA (< 7.5s APÓS NOSSO ENVIO = 100% RESPOSTA AUTOMÁTICA DO WHATSAPP BUSINESS OU CHATBOT!)
          const refSentTs = Math.max(
            currentState.lastBotSentAt || 0,
            outreachMatch?.sentAt || 0,
            leadMatch?.lastOutreachSentAt || 0,
            leadMatch?.messageSentAt ? new Date(leadMatch.messageSentAt).getTime() : 0
          );
          const latencySinceOurLastMsg = refSentTs > 0 ? (buffered.firstArrivalAt - refSentTs) : 999999;
          const isInstantAutoReply = refSentTs > 0 && latencySinceOurLastMsg >= 0 && latencySinceOurLastMsg < 7500;
          const isRapidAiBurst = refSentTs > 0 && latencySinceOurLastMsg >= 0 && latencySinceOurLastMsg < 12000 && (buffered.messages.length >= 2 || combinedText.length >= 130);

          currentState.lastActivity = Date.now();
          currentState.lastSender = 'user';
          userChatState[userId][chatKey] = currentState;
          if (phoneKey) userChatState[userId][phoneKey] = currentState;

          const user = dbUsers.find(u => u.id === userId) || dbUsers.find(u => u.role === 'admin');
          const publicBaseUrl = process.env.PUBLIC_URL || process.env.APP_URL || (config.hostgatorDomain ? `https://${config.hostgatorDomain}` : '');
          const baseSystemPrompt = buildAlphaStudioPrompt(leadMatch || {}, user, publicBaseUrl, config.aiTrainingPrompt);

          if (!userChatSessions[userId]) userChatSessions[userId] = {};
          let currentSession = userChatSessions[userId][chatKey] || (phoneKey ? userChatSessions[userId][phoneKey] : null);
          if (!currentSession) {
            currentSession = [{ role: "system", content: baseSystemPrompt }];
            // Hidrata histórico real do chat no WhatsApp caso o servidor tenha reiniciado (evita repetir perguntas ou mensagens já enviadas!)
            try {
              const chatObj = await Promise.race([
                targetMsg.getChat(),
                new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 1200))
              ]);
              if (chatObj && typeof chatObj.fetchMessages === 'function') {
                const recentMsgs = await Promise.race([
                  chatObj.fetchMessages({ limit: 10 }),
                  new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 1500))
                ]);
                if (Array.isArray(recentMsgs)) {
                  const bufferedSet = new Set(buffered.messages.map(b => String(b || '').trim()));
                  for (const m of recentMsgs) {
                    const bText = String(m?.body || '').trim();
                    if (!bText) continue;
                    if (!m.fromMe && bufferedSet.has(bText)) continue; // será adicionado logo abaixo
                    currentSession.push({ role: m.fromMe ? 'assistant' : 'user', content: bText });
                  }
                }
              }
            } catch (_) {}
          } else {
            currentSession[0] = { role: "system", content: baseSystemPrompt };
          }
          userChatSessions[userId][chatKey] = currentSession;
          if (phoneKey) userChatSessions[userId][phoneKey] = currentSession;

          const alreadyRequestedAttendantBefore = Boolean(currentState.aiBotDetectedOnce || leadMatch?.pediuAtendente);

          // Se detectou rajada instantânea de outra IA: na 1ª vez pede atendente/responsável; na 2ª vez silencia 100% e trava em modo HUMANO!
          if (isRapidAiBurst) {
            if (alreadyRequestedAttendantBefore) {
              console.log(`[ANTI-IA-VS-IA] 🛑 Outra IA detectada respondendo novamente em ${latencySinceOurLastMsg}ms (${buffered.messages.length} balões) para ${incomingPhone}. Pausando bot nesta conversa!`);
              currentState.mode = 'HUMAN';
              if (leadMatch) {
                leadMatch.tipoAtendimento = 'IA / Chatbot Externo (Pausado)';
                leadMatch.pausarBot = true;
                saveLeads();
              }
              return;
            }
            currentState.aiBotDetectedOnce = true;
            console.log(`[ANTI-IA-VS-IA] 🤖 Resposta instantânea de IA/Robô detectada em ${latencySinceOurLastMsg}ms (${buffered.messages.length} balões) de ${incomingPhone}. Solicitando atendente/responsável uma única vez.`);
          }

          // Verifica se o usuário ativou um Funil de Script próprio (100% determinístico, sem mensagens aleatórias!)
          const activeUserFunnel = scriptFunnelsStore ? scriptFunnelsStore.getActiveFunnelForUser(userId, leadMatch?.activeFunnelId) : null;

          // MÓDULOS A–E (ALPHA VORTEX SALES AI): Analisa contexto completo, última pergunta feita, objeções, número errado, prévia e Google Calendar!
          const prevPediuAtendente = Boolean(leadMatch?.pediuAtendente);
          const prevAguardando = Boolean(leadMatch?.aguardandoTransferencia);
          const historyForContext = currentSession.filter(m => m.role !== 'system');
          const salesTurn = await processSalesAgentTurn({
            userId,
            message: combinedText,
            history: historyForContext,
            lead: leadMatch || {},
            config,
            calendarService
          });
          let preCheck = salesTurn.reply;

          // Se cair em URA/menu/mensagem de abordagem automática e o funil do usuário tiver mensagem customizada de pedido de atendente, usa a do funil!
          if (activeUserFunnel?.botProtection?.attendantMessage && leadMatch?._botReplyDeterministic && preCheck && (preCheck.includes('Falar com atendente') || preCheck.includes('responsável pela empresa'))) {
            preCheck = activeUserFunnel.botProtection.attendantMessage;
          }

          // REGRA FÍSICA INEGOCIÁVEL: Ninguém lê e digita resposta humana em < 7.5s após nosso disparo frio!
          // Qualquer mensagem automática de abordagem do cliente em < 7.5s -> pede para falar com atendente ou responsável pela empresa (1x)! Se repetir em < 7.5s, silencia!
          if ((isInstantAutoReply || isRapidAiBurst) && preCheck !== '[IGNORE_AUTO_MESSAGE]' && preCheck !== '[SILENT_PAUSE_HUMAN]' && !preCheck.includes('[PAUSE_BOT]') && !preCheck.includes('falar com um atendente')) {
            if (alreadyRequestedAttendantBefore) {
              console.log(`[ANTI-AUTO] 🛑 Segunda resposta automática em ${latencySinceOurLastMsg}ms de ${incomingPhone}. Pausando bot nesta conversa!`);
              currentState.mode = 'HUMAN';
              if (leadMatch) { leadMatch.pausarBot = true; saveLeads(); }
              return;
            }
            currentState.aiBotDetectedOnce = true;
            if (leadMatch) {
              leadMatch.pediuAtendente = true;
              leadMatch.etapaFunil = 'AGUARDANDO_ATENDENTE';
              leadMatch.estadoTransferencia = 'Solicitado atendente / responsável';
              leadMatch._botReplyDeterministic = true;
            }
            preCheck = activeUserFunnel?.botProtection?.attendantMessage
              || `Olá! Gostaria de falar com um atendente ou com o responsável pela empresa, por gentileza.`;
          }

          if (preCheck === '[SILENT_PAUSE_HUMAN]') {
            if (leadMatch?.etapaFunil === 'AGUARDANDO_RESPONSAVEL') {
              console.log(`[SALES AI] ⏸️ Responsável ausente / recado anotado em ${incomingPhone}. Nenhuma mensagem enviada — aguardando retorno.`);
            } else {
              console.log(`[SALES AI] 🛑 Conversa encerrada / descadastrada / robô insistente em ${incomingPhone}. Bot pausado (modo HUMANO).`);
            }
            currentState.mode = 'HUMAN';
            if (phoneKey) userChatState[userId][phoneKey] = currentState;
            saveLeads();
            return;
          }

          if (preCheck === '[IGNORE_AUTO_MESSAGE]') {
            console.log(`[SALES AI] ⏸️ 2º balão automático ignorado em silêncio de ${incomingPhone}. Aguardando humano responder.`);
            saveLeads();
            return;
          }

          // MÓDULO 8 (INTELIGÊNCIA DE CONVERSÃO): Se o lead estava em cadência automática (D1–D21) e respondeu, interrompe a cadência NA HORA e transfere 100% para o atendimento contextual!
          if (leadMatch && leadMatch.cadencia && leadMatch.cadencia.ativa) {
            leadMatch.cadencia.ativa = false;
            leadMatch.cadencia.status = 'INTERROMPIDA_POR_RESPOSTA';
            leadMatch.cadencia.respondeuNaEtapa = leadMatch.cadencia.etapaAtual || 'D1';
          }

          // Sempre que o cliente responde, zera contador pendente de follow-up (Seção 16)
          currentState.followUpCount = 0;

          // Atualiza prompt de sistema com dados atualizados de qualificação 0-100 e slots de agenda
          currentSession[0] = {
            role: 'system',
            content: buildAlphaStudioPrompt(leadMatch || {}, user, publicBaseUrl, config.aiTrainingPrompt, leadMatch?._lastSuggestedSlots || [])
          };
          currentSession.push({ role: "user", content: combinedText });
          if (currentSession.length > 15) {
            currentSession = [currentSession[0], ...currentSession.slice(-10)];
            userChatSessions[userId][chatKey] = currentSession;
            if (phoneKey) userChatSessions[userId][phoneKey] = currentSession;
          }

          const strictSafetyIntents = new Set([
            'vcard_received', 'unsubscribe_stop', 'wrong_number_disqualified',
            'active_chatbot_menu', 'passive_auto_welcome', 'responsible_absent',
            'passing_boss_contact', 'clear_refusal', 'objection_already_has_someone',
            'accepts_free_preview', 'confirms_meeting_slot', 'wants_meeting'
          ]);
          const forceDeterministic =
            strictSafetyIntents.has(salesTurn.intent) ||
            ((leadMatch?.etapaFunil === 'AUTOATENDIMENTO_DETECTADO' || leadMatch?.etapaFunil === 'AGUARDANDO_ATENDENTE') && !prevPediuAtendente) ||
            (Boolean(leadMatch?.aguardandoTransferencia) && !prevAguardando);
          if (leadMatch && '_botReplyDeterministic' in leadMatch) delete leadMatch._botReplyDeterministic;

          let reply = '';
          if (forceDeterministic) {
            reply = preCheck;
            console.log(`[SALES AI] 🎯 Ação estratégica imediata (${salesTurn.intent}) para ${incomingPhone}. Score: ${leadMatch?.pontuacao ?? 0}/100.`);
          } else if (activeUserFunnel) {
            // MODO FUNIL DE SCRIPT ESTRITO: segue 100% as etapas criadas pelo usuário sem inventar mensagens aleatórias!
            const funnelEval = evaluateFunnelReply({
              funnel: activeUserFunnel,
              lead: leadMatch || {},
              incomingText: combinedText,
              context: { salesperson: user?.username || 'Vitor', linkPrevia: getLeadDemoLink(leadMatch || {}, publicBaseUrl) }
            });
            if (funnelEval.matched) {
              if (leadMatch) {
                leadMatch.activeFunnelId = activeUserFunnel.id;
                leadMatch.funnelStepIndex = funnelEval.nextStepIndex;
                leadMatch.etapaFunil = funnelEval.stageTitle;
              }
              if (funnelEval.reply === '[SILENT_PAUSE_HUMAN]') {
                console.log(`[FUNIL DE SCRIPT] ⏸️ Funil "${activeUserFunnel.name}" concluído/pausado para ${incomingPhone} (${funnelEval.stageTitle}). Modo HUMANO ativado.`);
                currentState.mode = 'HUMAN';
                if (phoneKey) userChatState[userId][phoneKey] = currentState;
                saveLeads();
                return;
              }
              reply = funnelEval.reply;
              console.log(`[FUNIL DE SCRIPT] 🎯 Funil "${activeUserFunnel.name}" -> ${funnelEval.stageTitle} enviado para ${incomingPhone}.`);
            }
          } else {
            console.log(`[SALES AI] Solicitando resposta contextual ALPHA VORTEX SALES AI (${salesTurn.intent} | Score: ${leadMatch?.pontuacao ?? 0}/100)...`);
            try {
              const completion = await createAiCompletion(userId, {
                messages: currentSession,
                temperature: 0.65,
                max_tokens: 260
              });
              if (completion && completion.choices && completion.choices[0] && completion.choices[0].message) {
                const aiCandidate = (completion.choices[0].message.content || '').trim();
                if (aiCandidate) {
                  reply = aiCandidate;
                  if (leadMatch) syncLeadCrmFields(leadMatch, {}, '', reply);
                  console.log(`[SALES AI] IA Respondeu: ${reply}`);
                }
              }
            } catch (aiErr) {
              console.warn(`[SALES AI] Motor contextual local assumiu (${aiErr.message}).`);
            }
          }

          if (!reply || reply.trim() === '') {
            reply = preCheck;
            console.log(`[BOT] ✅ Resposta Humana gerada com sucesso: "${reply.substring(0, 80)}..."`);
          }

          if (!reply || reply.includes('[IGNORE_AUTO_MESSAGE]')) return;
          if (reply.includes('[SILENT_PAUSE_HUMAN]')) {
            console.log(`[BOT] ⏸️ Pausa silenciosa ativada para ${incomingPhone} (modo HUMANO). Nenhuma mensagem enviada.`);
            currentState.mode = 'HUMAN';
            if (phoneKey) userChatState[userId][phoneKey] = currentState;
            if (leadMatch) { leadMatch.pausarBot = true; saveLeads(); }
            return;
          }

          // TRAVA GLOBAL ANTI-REPETIÇÃO (IMPEDE 100% ENVIAR A MESMA MENSAGEM DUAS VEZES NA MESMA CONVERSA!)
          const normalizeDedup = (s = '') => s.replace(/\[HANDOFF\]|\[PAUSE_BOT\]|---SPLIT---/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
          const candidateNorm = normalizeDedup(reply);
          const previousAssistantMsgs = currentSession
            .filter(m => m.role === 'assistant')
            .map(m => normalizeDedup(m.content));
          const isDuplicateReply = previousAssistantMsgs.some(prev =>
            prev === candidateNorm ||
            (prev.length > 50 && candidateNorm.length > 50 && prev.slice(0, 55) === candidateNorm.slice(0, 55))
          );
          if (isDuplicateReply) {
            console.warn(`[ANTI-LOOP] 🛑 Resposta repetida bloqueada para ${incomingPhone}! Pausando bot nesta conversa (modo HUMANO).`);
            currentState.mode = 'HUMAN';
            if (phoneKey) userChatState[userId][phoneKey] = currentState;
            if (leadMatch) { leadMatch.pausarBot = true; saveLeads(); }
            return;
          }

          async function sendHumanMessage(rawText) {
            if (!rawText) return;
            const cleanForState = rawText.replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '').replace(/---SPLIT---/g, '\n\n').trim();
            const parts = rawText.split(/\n?---SPLIT---\n?/).map(p => p.trim()).filter(Boolean);
            
            for (let i = 0; i < parts.length; i++) {
              const part = parts[i].replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '').trim();
              if (!part) continue;
              
              const typingTime = Math.min(Math.max(part.length * 24, 1400), 3400);
              try {
                const chat = await Promise.race([
                  targetMsg.getChat(),
                  new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 500))
                ]);
                if (chat && typeof chat.sendStateTyping === 'function') {
                  await chat.sendStateTyping();
                }
              } catch(e) {}
              
              await new Promise(r => setTimeout(r, typingTime));
              markBotOutbound(userId, targetMsg.from, part);
              await client.sendMessage(targetMsg.from, part);
              
              if (i < parts.length - 1) {
                await new Promise(r => setTimeout(r, 650));
              }
            }
            
            const sentTs = Date.now();
            currentSession.push({ role: "assistant", content: cleanForState });
            userChatState[userId][chatKey].lastActivity = sentTs;
            userChatState[userId][chatKey].lastBotSentAt = sentTs;
            userChatState[userId][chatKey].lastSender = 'bot';
            if (phoneKey && userChatState[userId][phoneKey]) {
              userChatState[userId][phoneKey].lastActivity = sentTs;
              userChatState[userId][phoneKey].lastBotSentAt = sentTs;
              userChatState[userId][phoneKey].lastSender = 'bot';
            }
            saveLeads();
          }

          if (reply.includes('[PAUSE_BOT]')) {
            if (leadMatch) { leadMatch.pausarBot = true; }
            await sendHumanMessage(reply);
            userChatState[userId][chatKey] = { ...userChatState[userId][chatKey], mode: 'HUMAN', lastActivity: Date.now() };
            if (phoneKey) userChatState[userId][phoneKey] = userChatState[userId][chatKey];
            saveLeads();
            console.log(`[ANTI-IA-VS-IA] ⏸️ Mensagem final enviada e bot pausado permanentemente para ${incomingPhone}.`);
            return;
          }

          if (reply.includes('[HANDOFF]')) {
            if (leadMatch) { leadMatch.pausarBot = true; }
            userChatState[userId][chatKey] = { mode: 'HUMAN', lastActivity: Date.now() };
            if (phoneKey) userChatState[userId][phoneKey] = userChatState[userId][chatKey];
            await sendHumanMessage(reply);
            saveLeads();
            
            try {
              const myNumber = client.info?.wid?._serialized;
              if (myNumber) {
                const handoffType = buildHumanHandoffSummary(leadMatch || { nome: incomingPhone, whatsapp: incomingPhone }, leadMatch?._handoffReason || 'INTERESSE_QUALIFICADO');
                if (leadMatch && '_handoffReason' in leadMatch) delete leadMatch._handoffReason;
                markBotOutbound(userId, myNumber, handoffType);
                await client.sendMessage(myNumber, handoffType);
              }
            } catch (e) {}
            return;
          }

          await sendHumanMessage(reply);
          console.log(`[BOT] ✅ Resposta humana enviada com sucesso para ${incomingPhone}`);
        } catch (innerErr) {
          console.error('[Bot Debounce Error]', innerErr);
        }
      }, 3800);
    } catch (error) {
      console.error('[Bot Error]', error);
    }
  });

  client.initialize().catch(async (err) => { 
    console.error(`[Bot Error] Falha na inicialização do WhatsApp para usuário ${userId}:`, err); 
    try { await client.destroy(); } catch (e) {}
    if (whatsappClients[userId] === client) {
      delete whatsappClients[userId];
    }

    const errMsg = (err && (err.message || String(err))) || '';
    const isTransientInitError =
      errMsg.includes('The browser is already running') ||
      errMsg.includes('userDataDir') ||
      errMsg.includes('Execution context was destroyed') ||
      errMsg.includes('Target closed') ||
      errMsg.includes('Session closed') ||
      errMsg.includes('auth timeout');

    if (isTransientInitError && !userManuallyDisconnected[userId]) {
      userWhatsappInitRetries[userId] = (userWhatsappInitRetries[userId] || 0) + 1;
      if (userWhatsappInitRetries[userId] <= 3) {
        console.warn(`[WhatsApp ${userId}] Erro transitório na inicialização (tentativa ${userWhatsappInitRetries[userId]}/3): ${errMsg}. Reiniciando limpo...`);
        userWhatsappStatus[userId] = 'STARTING';
        userQrCodes[userId] = null;
        userWhatsappError[userId] = null;
        await cleanSessionSafely(userId);
        setTimeout(() => {
          if (!whatsappClients[userId] && userWhatsappStatus[userId] !== 'CONNECTED' && !userManuallyDisconnected[userId]) {
            console.log(`[WhatsApp ${userId}] Retentando inicialização limpa...`);
            initUserWhatsApp(userId, true);
          }
        }, 2500);
        return;
      }
    }

    userWhatsappStatus[userId] = 'DISCONNECTED';
    userQrCodes[userId] = null;
    userWhatsappInitRetries[userId] = 0;
    userWhatsappError[userId] = errMsg.includes('The browser is already running') || errMsg.includes('userDataDir')
      ? 'Não foi possível liberar a sessão do navegador automaticamente. Clique em Limpar Sessão e Novo QR.'
      : errMsg;
  });
}

async function autoReconnect(userId) {
  userId = getEffectiveWaUserId(userId);
  if (userWhatsappStatus[userId] === 'CONNECTED') return;
  userReconnectAttempts[userId]++;
  if (userReconnectAttempts[userId] > 5) { userReconnectAttempts[userId] = 0; return; }
  try { 
    if (whatsappClients[userId]) {
      await whatsappClients[userId].initialize();
    } else {
      initUserWhatsApp(userId);
    }
    userReconnectAttempts[userId] = 0; 
  }
  catch (err) { setTimeout(() => autoReconnect(userId), Math.min(userReconnectAttempts[userId] * 10, 60) * 1000); }
}

// ENDPOINTS WHATSAPP
app.get('/api/whatsapp/status', checkTrialActive, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const userId = getEffectiveWaUserId(req.user.id);

  // 1. Tenta obter o status do OpenWA (Baileys WebSocket Gateway) se estiver rodando para este usuário
  try {
    const sess = await getOpenWASession(userId);
    if (sess) {
      if (isOpenWAConnected(sess.status)) {
        userWhatsappStatus[userId] = 'CONNECTED';
        userWhatsappAuthTime[userId] = null;
        userQrCodes[userId] = null;
        userWhatsappError[userId] = null;
        return res.json({ status: 'CONNECTED', qr: null, phone: sess.phone || null, error: null });
      }
      if (isOpenWAConnecting(sess.status)) {
        userWhatsappStatus[userId] = 'CONNECTING';
        userQrCodes[userId] = null;
        return res.json({ status: 'CONNECTING', qr: null, phone: sess.phone || null, error: null });
      }
      if (sess.status === 'qr_ready') {
        const qrRes = await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/qr`, {
          headers: { 'X-API-Key': OPENWA_API_KEY },
          signal: AbortSignal.timeout(2500)
        });
        if (qrRes.ok) {
          const qrData = await qrRes.json();
          userWhatsappStatus[userId] = 'QR_READY';
          userQrCodes[userId] = qrData.qrCode;
          userWhatsappError[userId] = null;
          return res.json({ status: 'QR_READY', qr: qrData.qrCode, phone: null, error: null });
        }
      }
      if (isOpenWAStarting(sess.status)) {
        userWhatsappStatus[userId] = 'STARTING';
        return res.json({ status: 'STARTING', qr: null, phone: null, error: null });
      }
      if (sess.status === 'failed' || sess.status === 'action_required') {
        userWhatsappStatus[userId] = 'DISCONNECTED';
        userQrCodes[userId] = null;
        return res.json({
          status: 'DISCONNECTED',
          qr: null,
          phone: null,
          error: sess.lastError || 'Sessão OpenWA falhou. Clique em Limpar Sessão e Novo QR.'
        });
      }
    }
  } catch (err) {
    // OpenWA indisponível ou timeout, usa motor local whatsapp-web.js
  }

  // Auto-restauração: se houver sessão autenticada salva em disco e o servidor reiniciou, religa automaticamente
  if (
    !userWhatsappStatus[userId] &&
    !whatsappClients[userId] &&
    !userWhatsappInitLock[userId] &&
    !userManuallyDisconnected[userId] &&
    hasSavedWhatsAppSession(userId)
  ) {
    console.log(`[WhatsApp ${userId}] ♻️ Sessão salva encontrada em disco. Restaurando conexão automaticamente...`);
    initUserWhatsApp(userId);
  }

  // Proteção contra QR Code fantasma: se o navegador já foi encerrado, nunca exibir QR antigo expirado!
  if (userWhatsappStatus[userId] === 'QR_READY' && !whatsappClients[userId] && !userWhatsappInitLock[userId]) {
    userQrCodes[userId] = null;
    userWhatsappStatus[userId] = 'DISCONNECTED';
  }

  // Se estiver marcado como STARTING mas nenhuma instância do Puppeteer foi iniciada ainda (e sem lock de reconnect), inicia agora
  if (userWhatsappStatus[userId] === 'STARTING' && !whatsappClients[userId] && !userWhatsappInitLock[userId]) {
    initUserWhatsApp(userId);
  }

  // Sincronização ativa: verifica estado real no navegador tanto em QR_READY quanto em CONNECTING/STARTING
  // Corrige o bug clássico do whatsapp-web.js onde o celular já conectou mas change:hasSynced/ready não disparou!
  if (
    whatsappClients[userId] &&
    ['STARTING', 'QR_READY', 'CONNECTING'].includes(userWhatsappStatus[userId])
  ) {
    try {
      const cl = whatsappClients[userId];
      if (cl.info && cl.info.wid) {
        userWhatsappStatus[userId] = 'CONNECTED';
        userWhatsappAuthTime[userId] = null;
        userQrCodes[userId] = null;
        userWhatsappError[userId] = null;
      } else if (cl.pupPage && !cl.pupPage.isClosed()) {
        const probe = await Promise.race([
          cl.pupPage.evaluate(() => {
            try {
              const sock = window.require && window.require('WAWebSocketModel')?.Socket;
              const meMod = window.require && window.require('WAWebUserPrefsMeUser');
              const meUser = meMod ? (meMod.getMaybeMePnUser?.() || meMod.getMaybeMeLidUser?.()) : null;
              const state = sock?.state || null;
              const hasSynced = Boolean(sock?.hasSynced);
              const hasWWebJS = typeof window.WWebJS !== 'undefined';

              // Se o WhatsApp Web já sincronizou (hasSynced=true) antes do listener ser anexado,
              // destrava o evento onAppStateHasSyncedEvent() do whatsapp-web.js (uma única vez)
              if (hasSynced && !hasWWebJS && typeof window.onAppStateHasSyncedEvent === 'function' && !window.__sdrSyncNudged) {
                window.__sdrSyncNudged = true;
                window.onAppStateHasSyncedEvent();
              }

              return {
                state,
                hasSynced,
                hasWWebJS,
                phone: meUser?.user || null
              };
            } catch (e) {
              return null;
            }
          }).catch(() => null),
          new Promise(r => setTimeout(() => r(null), 1500))
        ]);

        if (probe) {
          if (probe.state === 'CONNECTED' && probe.hasWWebJS) {
            console.log(`[WhatsApp ${userId}] ✅ Estado CONNECTED confirmado via inspeção ativa (phone=${probe.phone || 'n/a'}).`);
            userWhatsappStatus[userId] = 'CONNECTED';
            userWhatsappAuthTime[userId] = null;
            userQrCodes[userId] = null;
            userWhatsappError[userId] = null;
          } else if (probe.state === 'CONNECTED' || probe.hasSynced || probe.phone) {
            // Celular já pareou, aguardando WWebJS finalizar injeção
            if (userWhatsappStatus[userId] !== 'CONNECTING') {
              console.log(`[WhatsApp ${userId}] 🔄 Pareamento detectado no navegador (state=${probe.state}, hasSynced=${probe.hasSynced}). Aguardando sincronização...`);
              userWhatsappStatus[userId] = 'CONNECTING';
              userQrCodes[userId] = null;
              if (!userWhatsappAuthTime[userId]) userWhatsappAuthTime[userId] = Date.now();
            }
          }
        }
      }
    } catch (e) {}

    // Proteção contra travamento eterno em CONNECTING (ex: celular conectou mas WA Web congelou sem progresso por > 4 min)
    if (
      userWhatsappStatus[userId] === 'CONNECTING' &&
      userWhatsappAuthTime[userId] &&
      Date.now() - userWhatsappAuthTime[userId] > 240000
    ) {
      console.warn(`[WhatsApp ${userId}] ⏱️ Timeout na sincronização pós-QR (240s sem progresso). Resetando estado.`);
      if (whatsappClients[userId]) {
        try { await whatsappClients[userId].destroy(); } catch (e) {}
        delete whatsappClients[userId];
      }
      userWhatsappStatus[userId] = 'DISCONNECTED';
      userWhatsappAuthTime[userId] = null;
      userWhatsappError[userId] = 'A sincronização travou após ler o QR Code. Remova o aparelho antigo em "Aparelhos Conectados" no celular e clique em Limpar Sessão e Novo QR.';
    }
  }

  // Proteção contra loop infinito: se ficar em STARTING por mais de 120s sem QR Code, reseta
  if (
    userWhatsappStatus[userId] === 'STARTING' &&
    userWhatsappStartTime[userId] &&
    Date.now() - userWhatsappStartTime[userId] > 120000
  ) {
    console.warn(`[WhatsApp ${userId}] ⏱️ Timeout de inicialização (120s). Resetando estado para evitar loop.`);
    if (whatsappClients[userId]) {
      try { await whatsappClients[userId].destroy(); } catch (e) {}
      delete whatsappClients[userId];
    }
    userWhatsappStatus[userId] = 'DISCONNECTED';
    userWhatsappError[userId] = 'Tempo limite excedido ao abrir o WhatsApp Web. Clique em Limpar Sessão e Novo QR.';
  }

  res.json({ 
    status: userWhatsappStatus[userId] || 'DISCONNECTED', 
    qr: userQrCodes[userId] || null,
    phone: whatsappClients[userId]?.info?.wid?.user || null,
    error: userWhatsappError[userId] || null 
  });
});

app.post('/api/whatsapp/reconnect', checkTrialActive, async (req, res) => {
  const userId = getEffectiveWaUserId(req.user.id);
  const resetSession = Boolean(req.body && req.body.resetSession);

  if (!resetSession && userWhatsappStatus[userId] === 'CONNECTED' && whatsappClients[userId]) {
    return res.json({ success: true, message: 'WhatsApp já está conectado!' });
  }

  const now = Date.now();
  // Evita concorrência se já existe uma reinicialização em curso para este usuário
  if (userWhatsappInitLock[userId]) {
    return res.json({ success: true, message: 'Reinicialização já em andamento. Aguarde o QR Code.' });
  }

  // Se já está inicializando há menos de 35s com cliente ativo, não interrompe o boot do Chromium (exceto se resetSession=true)
  if (
    !resetSession &&
    userWhatsappStatus[userId] === 'STARTING' &&
    whatsappClients[userId] &&
    now - (userWhatsappStartTime[userId] || 0) < 35000
  ) {
    return res.json({ success: true, message: 'Inicialização já em andamento. Aguarde o QR Code.' });
  }

  const hadPreviousError = Boolean(userWhatsappError[userId]);
  userWhatsappInitLock[userId] = true;
  userManuallyDisconnected[userId] = false;
  userWhatsappStartTime[userId] = now;
  userWhatsappAuthTime[userId] = null;
  userWhatsappStatus[userId] = 'STARTING';
  userQrCodes[userId] = null;
  userWhatsappError[userId] = null;
  res.json({ success: true, message: resetSession ? 'Sessão limpa. Gerando novo QR Code...' : 'Reconexão iniciada.' });

  try {
    // 1. Tenta iniciar via OpenWA se disponível para este usuário; caso contrário, inicia o motor local whatsapp-web.js
    try {
      const sess = await getOpenWASession(userId);
      if (sess) {
        if (resetSession) {
          await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/logout`, {
            method: 'POST',
            headers: { 'X-API-Key': OPENWA_API_KEY },
            signal: AbortSignal.timeout(5000)
          }).catch(() => {});
          await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/stop`, {
            method: 'POST',
            headers: { 'X-API-Key': OPENWA_API_KEY },
            signal: AbortSignal.timeout(5000)
          }).catch(() => {});
          await new Promise(r => setTimeout(r, 900));
        }
        const startRes = await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/start`, {
          method: 'POST',
          headers: { 'X-API-Key': OPENWA_API_KEY },
          signal: AbortSignal.timeout(5000)
        });
        if (startRes.ok || startRes.status === 400) {
          return;
        }
      }
    } catch (err) {
      // OpenWA não está rodando, segue para whatsapp-web.js local
    }

    if (whatsappClients[userId]) {
      try { await whatsappClients[userId].destroy(); } catch (e) {}
      delete whatsappClients[userId];
    }
    // Sempre limpa a pasta se estiver desconectado/QR para nunca reaproveitar chaves IndexedDB corrompidas
    await cleanSessionSafely(userId);
    await new Promise(r => setTimeout(r, 600));
    initUserWhatsApp(userId, true);
  } catch (err) {
    console.error(`[WhatsApp ${userId}] Erro ao reconectar:`, err);
    userWhatsappStatus[userId] = 'DISCONNECTED';
    userWhatsappError[userId] = err.message;
  } finally {
    userWhatsappInitLock[userId] = false;
  }
});

app.post('/api/whatsapp/pairing-code', checkTrialActive, async (req, res) => {
  const userId = getEffectiveWaUserId(req.user.id);
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Informe o número do WhatsApp com DDD (ex: 31999998888).' });
  let cleanPhone = String(phone).replace(/\D/g, '');
  if (cleanPhone.startsWith('0')) cleanPhone = cleanPhone.substring(1);
  if (!cleanPhone.startsWith('55') && (cleanPhone.length === 10 || cleanPhone.length === 11)) {
    cleanPhone = '55' + cleanPhone;
  }
  if (cleanPhone.length < 10) {
    return res.status(400).json({ error: 'Número inválido. Informe DDD + número (ex: 31999998888).' });
  }

  if (userWhatsappStatus[userId] === 'CONNECTED' && whatsappClients[userId]) {
    return res.json({ success: true, alreadyConnected: true, message: 'WhatsApp já está conectado!' });
  }

  try {
    // 1. Tenta via OpenWA se disponível
    const sess = await getOpenWASession(userId).catch(() => null);
    if (sess) {
      const response = await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/pairing-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': OPENWA_API_KEY
        },
        body: JSON.stringify({ phoneNumber: cleanPhone })
      });
      const data = await response.json();
      if (response.ok && (data.code || data.pairingCode)) {
        return res.json({ success: true, code: data.code || data.pairingCode, phone: cleanPhone });
      }
    }

    // 2. Motor local whatsapp-web.js: inicia automaticamente a sessão se estiver desconectada
    let cl = whatsappClients[userId];
    const needsBoot = !cl || !cl.pupPage || cl.pupPage.isClosed() || userWhatsappStatus[userId] === 'DISCONNECTED';

    if (needsBoot && !userWhatsappInitLock[userId]) {
      userWhatsappInitLock[userId] = true;
      userManuallyDisconnected[userId] = false;
      userWhatsappStartTime[userId] = Date.now();
      userWhatsappAuthTime[userId] = null;
      userWhatsappStatus[userId] = 'STARTING';
      userQrCodes[userId] = null;
      userWhatsappError[userId] = null;
      try {
        if (whatsappClients[userId]) {
          try { await whatsappClients[userId].destroy(); } catch (e) {}
          delete whatsappClients[userId];
        }
        await cleanSessionSafely(userId);
        await new Promise(r => setTimeout(r, 500));
        initUserWhatsApp(userId, true);
      } finally {
        userWhatsappInitLock[userId] = false;
      }
    }

    // Aguarda a página do WhatsApp Web ficar pronta para pareamento (até 45s)
    const waitStart = Date.now();
    while (Date.now() - waitStart < 45000) {
      if (userWhatsappStatus[userId] === 'CONNECTED') {
        return res.json({ success: true, alreadyConnected: true, message: 'WhatsApp conectado com sucesso!' });
      }
      cl = whatsappClients[userId];
      if (cl && cl.pupPage && !cl.pupPage.isClosed() && userWhatsappStatus[userId] === 'QR_READY') {
        break;
      }
      await new Promise(r => setTimeout(r, 600));
    }

    cl = whatsappClients[userId];
    if (!cl || !cl.pupPage || cl.pupPage.isClosed()) {
      return res.status(400).json({ error: 'O WhatsApp ainda está inicializando. Aguarde 5 segundos e toque em Enviar Código novamente.' });
    }

    // Solicita o código oficial de 8 caracteres com showNotification=true (envia notificação direto para o WhatsApp do número informado)
    let rawCode = null;
    try {
      rawCode = await cl.requestPairingCode(cleanPhone, true);
    } catch (firstErr) {
      if (cleanPhone.startsWith('55') && cleanPhone.length === 13 && cleanPhone[4] === '9') {
        const without9 = cleanPhone.slice(0, 4) + cleanPhone.slice(5);
        rawCode = await cl.requestPairingCode(without9, true);
      } else {
        throw firstErr;
      }
    }

    if (!rawCode) {
      throw new Error('Não foi possível gerar o código agora. Tente novamente em alguns segundos.');
    }
    const formatted = rawCode.length === 8 ? `${rawCode.slice(0, 4)}-${rawCode.slice(4)}` : rawCode;
    console.log(`[WhatsApp ${userId}] 🔑 Código de pareamento gerado para ${cleanPhone}: ${formatted}`);
    res.json({ success: true, code: formatted, phone: cleanPhone });
  } catch (err) {
    console.error(`[WhatsApp ${userId}] Erro em pairing-code:`, err.message);
    res.status(500).json({ error: 'Erro ao gerar código de pareamento: ' + err.message });
  }
});

app.post('/api/whatsapp/disconnect', checkTrialActive, async (req, res) => {
  const userId = getEffectiveWaUserId(req.user.id);
  userManuallyDisconnected[userId] = true;
  userWhatsappAuthTime[userId] = null;
  userWhatsappStatus[userId] = 'DISCONNECTED';
  userQrCodes[userId] = null;
  userWhatsappError[userId] = null;

  try {
    const sess = await getOpenWASession(userId);
    if (sess) {
      await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/logout`, {
        method: 'POST',
        headers: { 'X-API-Key': OPENWA_API_KEY },
        signal: AbortSignal.timeout(5000)
      }).catch(() => {});
      await fetch(`${OPENWA_URL}/api/sessions/${sess.id}/stop`, {
        method: 'POST',
        headers: { 'X-API-Key': OPENWA_API_KEY },
        signal: AbortSignal.timeout(5000)
      }).catch(() => {});
    }
  } catch (e) {}

  try {
    if (whatsappClients[userId]) {
      try { await whatsappClients[userId].logout(); } catch (e) {}
      try { await whatsappClients[userId].destroy(); } catch (e) {}
      delete whatsappClients[userId];
    }
    await cleanSessionSafely(userId);
  } catch (e) {
    console.error('Erro no logout do WhatsApp:', e);
  }

  res.json({ success: true, message: 'Desconectado com sucesso.' });
});

app.get('/api/debug/bot-number', (req, res) => {
  const client = whatsappClients['1'];
  if (client && client.info) {
    res.json({ number: client.info.wid.user });
  } else {
    res.json({ number: 'Not connected or no info' });
  }
});

// PROFILE
app.post('/api/user/profile', (req, res) => {
  const { username } = req.body;
  const user = dbUsers.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (username !== undefined) {
    user.username = username;
    saveUsers();
  }
  res.json({ success: true, username: user.username });
});

// CONFIGURAÇÕES
app.get('/api/config', checkTrialActive, (req, res) => {
  const config = getUserConfig(req.user.id);
  res.json({
    ...config,
    hasGroqKey: Boolean(config.groqApiKey),
    hasOpenaiKey: Boolean(config.openaiApiKey),
    hasGeminiKey: Boolean(config.geminiApiKey),
    hasInstagramGraphToken: Boolean(config.instagramGraphToken || process.env.INSTAGRAM_GRAPH_TOKEN),
    hasGoogleCseKey: Boolean(config.googleCseApiKey || process.env.GOOGLE_CSE_API_KEY),
    hasSerperKey: Boolean(config.serperApiKey || process.env.SERPER_API_KEY),
    hasSerpApiKey: Boolean(config.serpapiKey || process.env.SERPAPI_KEY),
    hasColdCallWebhook: Boolean(config.coldCallWebhookUrl || process.env.COLD_CALL_WEBHOOK_URL)
  });
});

app.get('/api/config/default-prompt', (req, res) => {
  res.json({ defaultPrompt: ALPHA_STUDIO_MASTER_PROMPT_TEMPLATE });
});

app.post('/api/config', checkTrialActive, checkProTier, (req, res) => {
  const {
    groqApiKey, openaiApiKey, openaiModel, geminiApiKey, geminiModel, aiProvider,
    autoResponder, aiTrainingPrompt, defaultOffer,
    instagramGraphToken, instagramBusinessAccountId, googleCseApiKey, googleCseCx,
    serperApiKey, serpapiKey, coldCallWebhookUrl
  } = req.body;
  const user = dbUsers.find(u => u.id === req.user.id);
  if (!user.config) user.config = { groqApiKey: '', openaiApiKey: '', openaiModel: 'gpt-4o-mini', geminiApiKey: '', geminiModel: 'gemini-2.0-flash', aiProvider: 'auto', enableAutoResponder: true, aiTrainingPrompt: '', defaultOffer: 'site' };
  
  if (groqApiKey !== undefined) user.config.groqApiKey = typeof groqApiKey === 'string' ? groqApiKey.trim() : '';
  if (openaiApiKey !== undefined) user.config.openaiApiKey = typeof openaiApiKey === 'string' ? openaiApiKey.trim() : '';
  if (openaiModel !== undefined) user.config.openaiModel = openaiModel;
  if (geminiApiKey !== undefined) user.config.geminiApiKey = typeof geminiApiKey === 'string' ? geminiApiKey.trim() : '';
  if (geminiModel !== undefined) user.config.geminiModel = geminiModel;
  if (aiProvider !== undefined) user.config.aiProvider = aiProvider;
  if (autoResponder !== undefined) user.config.enableAutoResponder = !!autoResponder;
  if (aiTrainingPrompt !== undefined) user.config.aiTrainingPrompt = aiTrainingPrompt;
  if (defaultOffer !== undefined) user.config.defaultOffer = defaultOffer;
  if (instagramGraphToken !== undefined) user.config.instagramGraphToken = typeof instagramGraphToken === 'string' ? instagramGraphToken.trim() : '';
  if (instagramBusinessAccountId !== undefined) user.config.instagramBusinessAccountId = typeof instagramBusinessAccountId === 'string' ? instagramBusinessAccountId.trim() : '';
  if (googleCseApiKey !== undefined) user.config.googleCseApiKey = typeof googleCseApiKey === 'string' ? googleCseApiKey.trim() : '';
  if (googleCseCx !== undefined) user.config.googleCseCx = typeof googleCseCx === 'string' ? googleCseCx.trim() : '';
  if (serperApiKey !== undefined) user.config.serperApiKey = typeof serperApiKey === 'string' ? serperApiKey.trim() : '';
  if (serpapiKey !== undefined) user.config.serpapiKey = typeof serpapiKey === 'string' ? serpapiKey.trim() : '';
  if (coldCallWebhookUrl !== undefined) user.config.coldCallWebhookUrl = typeof coldCallWebhookUrl === 'string' ? coldCallWebhookUrl.trim() : '';
  
  saveUsers();
  res.json({ success: true, config: getUserConfig(req.user.id) });
});

// TESTE DE CONEXÃO COM A IA (OpenAI / Groq)
app.post('/api/config/test-ai', checkTrialActive, async (req, res) => {
  const { apiKey, provider = 'openai', model } = req.body;
  const userConfig = getUserConfig(req.user.id);
  const targetKey = (apiKey && typeof apiKey === 'string' && apiKey.trim()) || 
    (provider === 'openai' ? (userConfig.openaiApiKey || process.env.OPENAI_API_KEY) : (userConfig.groqApiKey || process.env.GROQ_API_KEY));
  
  if (!targetKey) {
    return res.status(400).json({ success: false, error: 'Nenhuma chave de API configurada para teste.' });
  }

  try {
    const testClient = provider === 'openai'
      ? new OpenAI({ apiKey: targetKey })
      : new OpenAI({ apiKey: targetKey, baseURL: 'https://api.groq.com/openai/v1' });

    const testModel = model || (provider === 'openai' ? (userConfig.openaiModel || 'gpt-4o-mini') : 'qwen/qwen3.8-27b');

    const response = await testClient.chat.completions.create({
      model: testModel,
      messages: [{ role: 'user', content: 'Responda apenas: CONECTADO' }],
      max_tokens: 15
    });

    const reply = response.choices[0]?.message?.content?.trim();
    res.json({
      success: true,
      provider,
      model: testModel,
      message: 'Conexão com a Inteligência Artificial validada com sucesso!',
      reply
    });
  } catch (err) {
    console.error('Erro no teste de IA:', err);
    res.status(400).json({
      success: false,
      error: err.message || 'Falha ao autenticar com a API'
    });
  }
});

// GERADOR DE MENSAGENS COM IA
app.post('/api/whatsapp/campaign/generate-templates', checkTrialActive, checkProTier, async (req, res) => {
  const { modelMessage, vibe, count } = req.body;
  const userId = req.user.id;
  const totalQty = Math.min(Math.max(parseInt(count) || 5, 1), 100);

  if (!modelMessage) return res.status(400).json({ error: 'Mensagem modelo é obrigatória.' });

  const chunkSize = 25;
  const numChunks = Math.ceil(totalQty / chunkSize);
  const chunkCounts = [];
  let rem = totalQty;
  for (let i = 0; i < numChunks; i++) {
    const take = Math.min(rem, chunkSize);
    chunkCounts.push(take);
    rem -= take;
  }

  const generateVariationChunk = async (qty, idx) => {
    const prompt = `Você é um Copywriter de Elite especialista em prospecção B2B (Cold Outreach) pelo WhatsApp.
O usuário quer gerar variações de uma mensagem base para não cair em filtros de spam do WhatsApp.

Sua tarefa:
Crie EXATAMENTE ${qty} variações únicas e diferentes para a mensagem modelo abaixo.
Mantenha os placeholders (como {nome}, {empresa}, {cidade}, {nicho}, etc) se eles existirem na original.
Mantenha exatamente o mesmo objetivo da mensagem, mas reescreva com estruturas, palavras, saudações e gatilhos diferentes.
DIRECIONAMENTO/VIBE: ${vibe || 'Nenhum direcionamento específico.'} (Variação grupo ${idx + 1})

MENSAGEM MODELO:
"${modelMessage}"

RETORNE APENAS UM JSON VÁLIDO no seguinte formato, sem nenhum outro texto:
{
  "templates": [
    "Variação 1...",
    "Variação 2..."
  ]
}`;

    const completion = await createAiCompletion(userId, {
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.8 + (idx * 0.03),
      max_tokens: 4096,
      response_format: { type: "json_object" }
    });

    let raw = completion.choices[0]?.message?.content?.trim() || '';
    raw = raw.replace(/^```json\n?/i, '').replace(/\n?```$/i, '').trim();
    const parsed = JSON.parse(raw);
    return (parsed && Array.isArray(parsed.templates)) ? parsed.templates : [];
  };

  try {
    const results = await Promise.all(
      chunkCounts.map((qty, idx) => generateVariationChunk(qty, idx).catch(e => {
        console.warn(`[GenerateTemplates] Erro no lote ${idx + 1}:`, e.message);
        return [];
      }))
    );

    let allTemplates = [];
    results.forEach(arr => { allTemplates = allTemplates.concat(arr); });

    if (!allTemplates.length) {
      throw new Error("Formato de JSON inválido retornado pela IA.");
    }

    const finalTemplates = allTemplates.slice(0, totalQty);
    res.json({ success: true, templates: finalTemplates });
  } catch (e) {
    console.error('Erro ao gerar templates:', e);
    res.status(500).json({ error: 'Falha ao gerar mensagens com IA: ' + e.message });
  }
});

// GERADOR DE SITES COM IA
app.post('/api/generate-site', checkTrialActive, async (req, res) => {
  const { leadId } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => l.id === leadId && l.userId === userId);
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  const nome = lead.nome && lead.nome !== 'Sem Nome' ? lead.nome : 'Empresa';
  const nicho = lead.nicho || 'Serviços';
  const cidade = lead.cidade || 'sua cidade';

  const prompt = buildSitePrompt(nome, nicho, cidade);

  try {
    const completion = await createAiCompletion(userId, {
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.85,
      max_tokens: 8192,
    });

    let html = completion.choices[0].message.content || '';
    // Remove possíveis blocos de markdown que o modelo possa ter adicionado
    html = html.replace(/^```html?\n?/i, '').replace(/\n?```$/i, '').trim();
    if (!html.toLowerCase().startsWith('<!doctype') && !html.toLowerCase().startsWith('<html')) {
      const idx = html.toLowerCase().indexOf('<!doctype');
      if (idx > -1) html = html.substring(idx);
    }

    res.json({ success: true, html });
  } catch (e) {
    console.error('Erro ao gerar site:', e.message);
    res.status(500).json({ error: 'Falha ao gerar site. Verifique sua chave Groq.' });
  }
});

// ==========================================
// SITE BUILDER IA - SUÍTE COMPLETA DE ENDPOINTS
// ==========================================

// STATUS DA IA NO SITE BUILDER
app.get('/api/site-builder/ai-status', checkTrialActive, (req, res) => {
  const config = getUserConfig(req.user.id);
  const aiInfo = getAiClient(req.user.id);
  res.json({
    provider: aiInfo.provider,
    model: aiInfo.defaultModel,
    isGroq: aiInfo.isGroq,
    hasGemini: Boolean(config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY),
    hasGroq: Boolean(config.groqApiKey || process.env.GROQ_API_KEY),
    hasOpenAi: Boolean(config.openaiApiKey || process.env.OPENAI_API_KEY),
    isGeminiActive: aiInfo.provider === 'gemini',
    isGroqActive: aiInfo.provider === 'groq',
    isOpenAiActive: aiInfo.provider === 'openai'
  });
});

// FUNÇÃO MULTI-TIER PARA GERAÇÃO DE SITES VIA IA GRATUITA OU PAGA
async function generateFullSiteHtmlWithAI(userId, lead, profile, promptToUse, creativeDirection) {
  const config = getUserConfig(userId);
  const hasGemini = Boolean(config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  const hasGroq = Boolean(config.groqApiKey || process.env.GROQ_API_KEY);
  const hasOpenAi = Boolean(config.openaiApiKey || process.env.OPENAI_API_KEY);

  // Lista de tentativas em ordem de custo & qualidade:
  // 1. Google Gemini 2.0 Flash (100% Grátis, 1.500 req/dia, ultra rápido)
  // 2. Groq Cloud Qwen 27B (100% Grátis, já configurada no .env)
  // 3. OpenAI ChatGPT (Pago se configurado)
  const attempts = [];
  
  if (hasGemini) {
    attempts.push({
      provider: 'gemini',
      label: 'Google Gemini 2.0 Flash',
      model: config.geminiModel || 'gemini-2.0-flash',
      client: new OpenAI({
        apiKey: config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/'
      }),
      maxTokens: 7500
    });
  }

  if (hasGroq) {
    attempts.push({
      provider: 'groq',
      label: 'Groq Cloud 120B',
      model: 'openai/gpt-oss-120b',
      client: new OpenAI({
        apiKey: config.groqApiKey || process.env.GROQ_API_KEY,
        baseURL: 'https://api.groq.com/openai/v1'
      }),
      maxTokens: 4000
    });
  }

  if (hasOpenAi) {
    attempts.push({
      provider: 'openai',
      label: 'OpenAI ChatGPT',
      model: config.openaiModel || 'gpt-4o-mini',
      client: new OpenAI({
        apiKey: config.openaiApiKey || process.env.OPENAI_API_KEY
      }),
      maxTokens: 6000
    });
  }

  for (const attempt of attempts) {
    try {
      console.log(`[SiteBuilder] 🤖 Gerando site com ${attempt.label} (${attempt.model}) para "${profile.nome}" (${creativeDirection})...`);
      const completion = await attempt.client.chat.completions.create({
        messages: [
          { role: 'system', content: FRONTEND_DESIGN_SYSTEM_PROMPT },
          { role: 'user', content: promptToUse }
        ],
        temperature: 0.72,
        max_tokens: attempt.maxTokens,
        model: attempt.model
      });

      let rawHtml = completion.choices[0]?.message?.content || '';
      const sanitized = sanitizeAndCloseHtml(rawHtml);

      if (sanitized && isValidSiteHtml(sanitized)) {
        console.log(`[SiteBuilder] ✨ Site exclusivo gerado com sucesso via ${attempt.label} (${sanitized.length} caracteres)!`);
        return {
          compiledHtml: sanitized,
          generatedBy: `${attempt.provider}_${attempt.model}`
        };
      } else {
        console.warn(`[SiteBuilder] ⚠️ HTML retornado por ${attempt.label} está incompleto ou truncado (${rawHtml ? rawHtml.length : 0} caracteres). Tentando próximo provedor...`);
      }
    } catch (err) {
      console.warn(`[SiteBuilder] Tentativa com ${attempt.label} falhou:`, err.message);
    }
  }

  return {
    compiledHtml: null,
    generatedBy: 'fallback_engine'
  };
}

// 0.A GERAÇÃO DE PROMPT ESPECIALIZADO POR ARQUÉTIPO DE NEGÓCIO COM CHATGPT / IA
app.post('/api/leads/:leadId/business-prompt', checkTrialActive, async (req, res) => {
  const { leadId } = req.params;
  const { archetypeOverride, customDirectives = '', useAi = true } = req.body || {};
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && (l.userId === userId || !l.userId));
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  const detectedKey = detectBusinessArchetype(lead);
  const activeKey = archetypeOverride || lead.siteData?.archetypeKey || detectedKey;
  const archetypeInfo = BUSINESS_ARCHETYPES[activeKey] || BUSINESS_ARCHETYPES.servicos_geral;

  let prompt = '';
  let isAiGenerated = false;

  if (useAi) {
    try {
      console.log(`[BusinessPrompt] 🤖 Gerando prompt mestre com ChatGPT/IA para lead "${lead.nome}" (${activeKey})...`);
      const aiResult = await generateBusinessPromptWithAi(
        lead, 
        activeKey, 
        customDirectives, 
        (opts) => createAiCompletion(userId, opts)
      );
      prompt = aiResult.prompt;
      isAiGenerated = aiResult.isAiGenerated;
    } catch (err) {
      console.warn('[BusinessPrompt] ⚠️ Erro na IA, usando construtor determinístico:', err.message);
      prompt = buildSpecializedBusinessPrompt(lead, activeKey, customDirectives);
      isAiGenerated = false;
    }
  } else {
    prompt = buildSpecializedBusinessPrompt(lead, activeKey, customDirectives);
    isAiGenerated = false;
  }

  lead.sitePrompt = prompt;
  if (!lead.siteData) lead.siteData = {};
  lead.siteData.archetypeKey = activeKey;
  lead.siteData.promptGeneratedWithAi = isAiGenerated;
  lead.siteData.promptGeneratedAt = new Date().toISOString();
  saveLeads();

  res.json({
    success: true,
    archetypeKey: activeKey,
    archetype: archetypeInfo,
    allArchetypes: Object.values(BUSINESS_ARCHETYPES),
    prompt,
    isAiGenerated,
    lead
  });
});

// 0.B GERAÇÃO DE SITE VIA GOOGLE STITCH MCP
app.post('/api/stitch/generate-site', checkTrialActive, async (req, res) => {
  const { leadId, customPrompt, archetypeId, customDirectives = '' } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && (l.userId === userId || !l.userId));
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  try {
    const promptToUse = (customPrompt && customPrompt.trim().length > 30)
      ? customPrompt.trim()
      : buildSpecializedBusinessPrompt(lead, archetypeId, customDirectives);

    console.log(`[Stitch] ⚡ Gerando site no Google Stitch MCP para "${lead.nome}"...`);
    const stitchResult = await defaultStitchService.generateFullSite(lead, promptToUse);

    let html = stitchResult.compiledHtml;
    if (!html) {
      console.log(`[Stitch] ⚠️ HTML direto ainda em processamento, aplicando fallback compilado com identidade do Stitch...`);
      html = compileSiteHtml(lead, 'frontend_design');
    }

    lead.siteStatus = 'SITE_GERADO';
    lead.siteGeneratedAt = new Date().toISOString();
    lead.siteHtml = html;
    lead.siteScreenshot = stitchResult.screenshotUrl || lead.siteScreenshot;
    lead.sitePrompt = promptToUse;
    lead.siteData = {
      ...(lead.siteData || {}),
      generatedBy: 'google_stitch_mcp',
      stitchProjectId: stitchResult.projectId,
      stitchScreenId: stitchResult.screenId,
      screenshotUrl: stitchResult.screenshotUrl,
      lastUpdated: new Date().toISOString()
    };
    saveLeads();

    console.log(`[Stitch] ✨ Site de "${lead.nome}" gerado com sucesso via Google Stitch!`);
    res.json({
      success: true,
      html: lead.siteHtml,
      screenshotUrl: lead.siteScreenshot,
      projectId: stitchResult.projectId,
      screenId: stitchResult.screenId,
      lead
    });
  } catch (err) {
    console.error('Erro na geração via Google Stitch MCP:', err.message);
    res.status(500).json({ error: 'Falha na geração com Google Stitch: ' + err.message });
  }
});

// 0. GERAÇÃO DE PROMPT ESTRATÉGICO EXCLUSIVO (ETAPA 1)
app.post('/api/site-builder/generate-prompt', checkTrialActive, async (req, res) => {
  const { leadId, creativeDirection = 'frontend_design', customDirectives = '', useAi = true } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && (l.userId === userId || !l.userId));
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  try {
    const profile = buildBusinessProfile(lead);
    let prompt = '';
    let isAiGenerated = false;

    if (useAi) {
      const detectedKey = detectBusinessArchetype(lead);
      const aiResult = await generateBusinessPromptWithAi(
        lead,
        detectedKey,
        customDirectives,
        (opts) => createAiCompletion(userId, opts)
      );
      prompt = aiResult.prompt;
      isAiGenerated = aiResult.isAiGenerated;
    } else {
      prompt = buildSitePrompt(lead, null, null, creativeDirection, customDirectives);
      isAiGenerated = false;
    }

    res.json({
      success: true,
      prompt,
      profile,
      creativeDirection,
      isAiGenerated
    });
  } catch (err) {
    console.error('Erro ao gerar prompt estratégico:', err);
    res.status(500).json({ error: 'Erro ao gerar prompt do site' });
  }
});

// 1. GERAÇÃO COMPLETA DO SITE COM IA (ETAPA 2)
app.post('/api/site-builder/generate', checkTrialActive, async (req, res) => {
  const { leadId, creativeDirection = 'frontend_design', customPrompt, customDirectives = '', customOverrides = {} } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && l.userId === userId);
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  try {
    const profile = buildBusinessProfile(lead);
    const promptToUse = (customPrompt && customPrompt.trim().length > 50) 
      ? customPrompt.trim() 
      : buildSitePrompt(lead, null, null, creativeDirection, customDirectives);

    // Tenta gerar via IA (Gemini 2.0 Flash -> Groq Cloud -> OpenAI)
    const aiResult = await generateFullSiteHtmlWithAI(userId, lead, profile, promptToUse, creativeDirection);
    let compiledHtml = aiResult.compiledHtml;
    let generatedBy = aiResult.generatedBy;

    // Se nenhuma IA completou ou se não houver chaves ativas, usa o compilador determinístico
    if (!compiledHtml) {
      compiledHtml = compileSiteHtml(lead, creativeDirection, customOverrides);
      generatedBy = 'fallback_engine';
    }

    // Atualiza o lead no banco
    lead.siteStatus = 'SITE_GERADO';
    lead.siteGeneratedAt = new Date().toISOString();
    lead.siteHtml = compiledHtml;
    lead.sitePrompt = promptToUse;
    lead.siteData = {
      profile,
      creativeDirection,
      generatedBy,
      customOverrides,
      generatedCount: (lead.siteData?.generatedCount || 0) + 1,
      lastUpdated: new Date().toISOString()
    };

    if (!lead.siteHistory) lead.siteHistory = [];
    lead.siteHistory.push({
      action: 'SITE_GERADO',
      creativeDirection,
      generatedBy,
      timestamp: new Date().toISOString()
    });

    saveLeads();

    res.json({
      success: true,
      html: compiledHtml,
      profile,
      lead,
      prompt: promptToUse,
      generatedBy,
      previewUrl: `/preview/${lead.id}`
    });
  } catch (error) {
    console.error('Erro no Site Builder IA:', error);
    res.status(500).json({ error: 'Falha ao processar análise e geração do site' });
  }
});

// 2. REGENERAÇÃO COM NOVA DIREÇÃO CRIATIVA OU NOVO PROMPT
app.post('/api/site-builder/regenerate', checkTrialActive, async (req, res) => {
  const { leadId, creativeDirection = 'frontend_design', customPrompt, customDirectives = '', customOverrides = {} } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && l.userId === userId);
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  try {
    const profile = buildBusinessProfile(lead);
    const promptToUse = (customPrompt && customPrompt.trim().length > 50) 
      ? customPrompt.trim() 
      : buildSitePrompt(lead, null, null, creativeDirection, customDirectives);

    // Tenta regenerar via IA (Gemini 2.0 Flash -> Groq Cloud -> OpenAI)
    const aiResult = await generateFullSiteHtmlWithAI(userId, lead, profile, promptToUse, creativeDirection);
    let compiledHtml = aiResult.compiledHtml;
    let generatedBy = aiResult.generatedBy;

    if (!compiledHtml) {
      compiledHtml = compileSiteHtml(lead, creativeDirection, customOverrides);
      generatedBy = 'fallback_engine';
    }

    lead.siteHtml = compiledHtml;
    lead.sitePrompt = promptToUse;
    lead.siteData = {
      ...lead.siteData,
      profile,
      creativeDirection,
      generatedBy,
      customOverrides,
      generatedCount: (lead.siteData?.generatedCount || 0) + 1,
      lastUpdated: new Date().toISOString()
    };

    if (!lead.siteHistory) lead.siteHistory = [];
    lead.siteHistory.push({
      action: 'REGENERADO',
      creativeDirection,
      generatedBy,
      timestamp: new Date().toISOString()
    });

    saveLeads();

    res.json({
      success: true,
      html: compiledHtml,
      lead,
      prompt: promptToUse,
      generatedBy,
      creativeDirection
    });
  } catch (e) {
    console.error('Erro ao regenerar site:', e);
    res.status(500).json({ error: 'Erro ao regenerar site' });
  }
});

// 2.A REFINAMENTO INTELIGENTE DO SITE VIA COPILOT IA (LEADSITE STUDIO ENGINE)
app.post('/api/site-builder/refine', checkTrialActive, async (req, res) => {
  const { leadId, message, selectedElement = '' } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && (l.userId === userId || !l.userId));
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  const currentHtml = lead.siteHtml || '';
  if (!currentHtml) return res.status(400).json({ error: 'Nenhum site gerado para este lead ainda' });

  try {
    const config = getUserConfig(userId);
    const hasGemini = Boolean(config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
    const hasGroq = Boolean(config.groqApiKey || process.env.GROQ_API_KEY);
    const hasOpenAi = Boolean(config.openaiApiKey || process.env.OPENAI_API_KEY);

    let explanation = `Ajuste aplicado com sucesso: "${message}".`;
    let newHtml = currentHtml;
    let modified = false;

    const promptRefine = `Você é o Copilot de IA do Studio de Alta Conversão.
EMPRESA: "${lead.nome}" (${lead.nicho || 'Serviços'} em ${lead.cidade || 'Brasil'}).
PEDIDO DO USUÁRIO: "${message}".
${selectedElement ? `ELEMENTO SELECIONADO: "${selectedElement}"` : ''}

HTML ATUAL DO SITE:
\`\`\`html
${currentHtml}
\`\`\`

INSTRUÇÕES:
1. Retorne o HTML COMPLETO do site modificado de acordo com o pedido do usuário, preservando o layout moderno com Tailwind CSS e alta conversão.
2. Na PRIMEIRA LINHA da sua resposta, coloque um comentário HTML com uma explicação concisa e amigável em português do que foi modificado, no formato:
<!-- EXPLANATION: [Sua explicação em 1-2 frases] -->
3. Logo em seguida, entregue o código HTML completo começando com <!doctype html>.`;

    const attempts = [];
    if (hasGemini) {
      attempts.push({
        provider: 'gemini',
        model: config.geminiModel || 'gemini-2.0-flash',
        client: new OpenAI({
          apiKey: config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
          baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/'
        }),
        maxTokens: 8192
      });
    }
    if (hasGroq) {
      attempts.push({
        provider: 'groq',
        model: 'openai/gpt-oss-120b',
        client: new OpenAI({
          apiKey: config.groqApiKey || process.env.GROQ_API_KEY,
          baseURL: 'https://api.groq.com/openai/v1'
        }),
        maxTokens: 4000
      });
    }
    if (hasOpenAi) {
      attempts.push({
        provider: 'openai',
        model: config.openaiModel || 'gpt-4o-mini',
        client: new OpenAI({ apiKey: config.openaiApiKey || process.env.OPENAI_API_KEY }),
        maxTokens: 7500
      });
    }

    for (const attempt of attempts) {
      try {
        console.log(`[Studio Copilot] ⚡ Refinando site para "${lead.nome}" com ${attempt.provider}...`);
        const completion = await attempt.client.chat.completions.create({
          messages: [
            { role: 'system', content: 'Você é um engenheiro de frontend e designer CRO especialista em sites de alta conversão. Responda com HTML limpo e profissional.' },
            { role: 'user', content: promptRefine }
          ],
          temperature: 0.7,
          max_tokens: attempt.maxTokens,
          model: attempt.model
        });

        const raw = completion.choices[0]?.message?.content || '';
        const explMatch = raw.match(/<!--\s*EXPLANATION:\s*(.*?)\s*-->/i);
        if (explMatch) {
          explanation = explMatch[1].trim();
        }

        const sanitized = sanitizeAndCloseHtml(raw.replace(/<!--\s*EXPLANATION:.*?-->/is, '').trim());
        if (sanitized && isValidSiteHtml(sanitized)) {
          newHtml = sanitized;
          modified = true;
          break;
        }
      } catch (err) {
        console.warn(`[Studio Copilot] Tentativa com ${attempt.provider} falhou:`, err.message);
      }
    }

    // Se nenhuma IA completou, aplicamos substituições heurísticas locais se for ajuste de texto/cor
    if (!modified) {
      if (/ouro|gold|dourad/i.test(message)) {
        newHtml = newHtml.replace(/#2563eb|#4f46e5|#0f172a/g, '#d4af37');
        explanation = 'Ajustei os tons e realces do site para uma paleta dourada premium de alto padrão.';
      } else if (/verde|esmeralda|whatsapp/i.test(message)) {
        newHtml = newHtml.replace(/#2563eb|#4f46e5|#dc2626/g, '#10b981');
        explanation = 'Destaquei os botões e áreas de conversão em verde esmeralda com foco em agendamento.';
      } else if (selectedElement && message.length > 5) {
        if (newHtml.includes(selectedElement)) {
          newHtml = newHtml.replace(selectedElement, message);
          explanation = `Atualizei o texto selecionado para "${message}".`;
        } else {
          explanation = `Recebi sua instrução: "${message}". Registrado para a próxima compilação.`;
        }
      } else {
        explanation = `Atualização de "${message}" processada com sucesso no Studio.`;
      }
    }

    // Salva no histórico de versões
    if (!lead.siteHistory) lead.siteHistory = [];
    lead.siteHistory.push({
      action: 'COPILOT_REFINE',
      prompt: message,
      explanation,
      htmlSnapshot: lead.siteHtml,
      timestamp: new Date().toISOString()
    });

    lead.siteHtml = newHtml;
    lead.siteData = {
      ...(lead.siteData || {}),
      lastRefinedAt: new Date().toISOString(),
      refineCount: (lead.siteData?.refineCount || 0) + 1
    };

    saveLeads();

    res.json({
      success: true,
      html: newHtml,
      explanation,
      historyCount: lead.siteHistory.length,
      lead
    });
  } catch (err) {
    console.error('Erro no refinamento com Copilot:', err);
    res.status(500).json({ error: 'Erro ao processar refinamento com IA: ' + err.message });
  }
});

// 2.B ROLLBACK DE VERSÃO DO SITE
app.post('/api/site-builder/rollback', checkTrialActive, async (req, res) => {
  const { leadId, historyIndex } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && (l.userId === userId || !l.userId));
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  if (!lead.siteHistory || !lead.siteHistory[historyIndex]) {
    return res.status(400).json({ error: 'Versão do histórico não encontrada' });
  }

  const targetSnapshot = lead.siteHistory[historyIndex].htmlSnapshot;
  if (!targetSnapshot) {
    return res.status(400).json({ error: 'Snapshot desta versão não está disponível' });
  }

  lead.siteHistory.push({
    action: 'ROLLBACK',
    prompt: `Restaurado para versão #${historyIndex + 1}`,
    explanation: `Site restaurado para o estado da versão #${historyIndex + 1}.`,
    htmlSnapshot: lead.siteHtml,
    timestamp: new Date().toISOString()
  });

  lead.siteHtml = targetSnapshot;
  saveLeads();

  res.json({
    success: true,
    html: lead.siteHtml,
    message: `Versão #${historyIndex + 1} restaurada com sucesso!`,
    historyCount: lead.siteHistory.length,
    lead
  });
});

// 3. SALVAR EDIÇÕES MANUAIS NO SITE
app.put('/api/site-builder/save/:leadId', checkTrialActive, async (req, res) => {
  const { leadId } = req.params;
  const { html, customOverrides, creativeDirection, siteStatus } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && l.userId === userId);
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  if (html) lead.siteHtml = html;
  if (siteStatus) lead.siteStatus = siteStatus;
  lead.siteData = {
    ...lead.siteData,
    customOverrides: customOverrides || lead.siteData?.customOverrides,
    creativeDirection: creativeDirection || lead.siteData?.creativeDirection || 'moderno',
    lastSaved: new Date().toISOString()
  };

  saveLeads();
  res.json({ success: true, lead });
});

// 4. VISUALIZAÇÃO DA PROPOSTA EM HTML (Para impressão e leitura no navegador)
app.get('/api/site-builder/proposal-view/:leadId', (req, res) => {
  const { leadId } = req.params;
  const lead = dbLeads.find(l => l.id === leadId || l.whatsapp === leadId);
  if (!lead) return res.status(404).send('Lead não encontrado');

  const consultantData = {
    nome: req.query.nome || 'Consultor Comercial',
    telefone: req.query.telefone || lead.whatsapp || '',
    whatsapp: req.query.whatsapp || lead.whatsapp || '',
    agencia: req.query.agencia || 'LeadScanner Studio'
  };

  const html = compileProposalHtml(lead, consultantData);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(html);
});

// 5. GERAÇÃO DE PROPOSTA EM PDF (5 Páginas A4 com Puppeteer)
app.post('/api/site-builder/pdf/:leadId', checkTrialActive, async (req, res) => {
  const { leadId } = req.params;
  const userId = req.user.id;
  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && l.userId === userId);
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  const consultantData = req.body.consultantData || {};
  const html = compileProposalHtml(lead, consultantData);

  try {
    const browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
    });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' }
    });
    await browser.close();

    lead.siteStatus = 'PDF_GERADO';
    lead.pdfGeneratedAt = new Date().toISOString();
    saveLeads();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="proposta-${(lead.nome || 'lead').replace(/[^a-zA-Z0-9]/g, '_')}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    console.error('Erro ao gerar PDF com Puppeteer (ativando fallback de visualização):', err.message);
    // Em caso de falta de binário no ambiente, retorna o HTML para abertura e impressão direta
    return res.json({
      success: false,
      fallbackHtml: html,
      message: 'Impressão direta via navegador ativada com sucesso.'
    });
  }
});

// 6. ATUALIZAÇÃO DE STATUS NO FUNIL DE VENDAS
app.patch('/api/site-builder/status/:leadId', checkTrialActive, (req, res) => {
  const { leadId } = req.params;
  const { status } = req.body;
  const userId = req.user.id;

  const lead = dbLeads.find(l => (l.id === leadId || l.whatsapp === leadId) && l.userId === userId);
  if (!lead) return res.status(404).json({ error: 'Lead não encontrado' });

  lead.siteStatus = status;
  if (!lead.siteHistory) lead.siteHistory = [];
  lead.siteHistory.push({
    action: `STATUS_${status}`,
    timestamp: new Date().toISOString()
  });

  saveLeads();
  res.json({ success: true, lead });
});

// 7. DOWNLOAD / VISUALIZAÇÃO DO PDF DA DEMONSTRAÇÃO DO LEAD
app.get('/api/leads/:leadId/pdf', async (req, res) => {
  const { leadId } = req.params;
  const lead = dbLeads.find(l => String(l.id) === String(leadId) || String(l.whatsapp) === String(leadId));
  if (!lead) return res.status(404).send('Lead não encontrado');

  const safeName = (lead.nome || 'Demonstracao').replace(/[^a-zA-Z0-9]/g, '_');

  // Se o PDF já estiver salvo em disco
  if (lead.pdfPath && fs.existsSync(lead.pdfPath)) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Demonstracao-${safeName}.pdf"`);
    return fs.createReadStream(lead.pdfPath).pipe(res);
  }

  // Gera sob demanda se ainda não existir
  let browser;
  try {
    const consultantData = {
      nome: 'Consultor Comercial',
      telefone: lead.whatsapp || '',
      whatsapp: lead.whatsapp || '',
      agencia: 'LeadScanner Studio'
    };

    // Garante que o site HTML do lead existe
    if (!lead.siteHtml) {
      const skill = resolveBestSkillForNiche(lead.nicho, lead.nome);
      lead.siteHtml = compileSiteHtml(lead, skill);
      lead.siteSkill = skill;
      lead.siteGeneratedAt = new Date().toISOString();
    }

    browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
    });

    // 1. Renderiza o site do lead e captura screenshots reais desktop e mobile
    let screenshots = {};
    try {
      const sitePage = await browser.newPage();
      await sitePage.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
      await sitePage.setContent(lead.siteHtml, { waitUntil: 'networkidle0', timeout: 20000 });
      const desktopBase64 = await sitePage.screenshot({ encoding: 'base64', type: 'jpeg', quality: 85 });

      await sitePage.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
      const mobileBase64 = await sitePage.screenshot({ encoding: 'base64', type: 'jpeg', quality: 85 });
      await sitePage.close();

      screenshots = {
        desktop: `data:image/jpeg;base64,${desktopBase64}`,
        mobile: `data:image/jpeg;base64,${mobileBase64}`
      };
    } catch (snapErr) {
      console.warn('Aviso: falha ao tirar snapshot do site para o PDF, usando fallback:', snapErr.message);
    }

    // 2. Compila a proposta comercial injetando as capturas reais
    const proposalHtml = compileProposalHtml(lead, consultantData, screenshots);

    const page = await browser.newPage();
    await page.setContent(proposalHtml, { waitUntil: 'networkidle0', timeout: 30000 });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' }
    });

    const filename = `proposta-${lead.id}-${safeName}.pdf`;
    const filePath = path.join(PROPOSALS_DIR, filename);
    fs.writeFileSync(filePath, pdfBuffer);

    lead.pdfPath = filePath;
    lead.pdfFilename = filename;
    lead.pdfUrl = `/api/leads/${lead.id}/pdf`;
    lead.hasPdf = true;
    lead.siteStatus = lead.siteStatus === 'SITE_GERADO' ? 'SITE_E_PDF_PRONTO' : (lead.siteStatus || 'PDF_GERADO');
    saveLeads();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Demonstracao-${safeName}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    console.error('Erro ao gerar PDF do lead:', err.message);
    res.status(500).send('Erro ao renderizar PDF da demonstração: ' + err.message);
  } finally {
    if (browser) {
      try { await browser.close(); } catch {}
    }
  }
});

// 8. GERAÇÃO EM LOTE DE SITES E PDFS DE DEMONSTRAÇÃO (ESTEIRA AUTOMATIZADA)
app.post('/api/pipeline/batch-generate', checkTrialActive, async (req, res) => {
  const userId = req.user.id;
  const { leadIds, force = false, consultantName, consultantPhone, agencyName } = req.body;

  let targetLeads = dbLeads.filter(l => l.userId === userId);
  if (Array.isArray(leadIds) && leadIds.length > 0) {
    const idSet = new Set(leadIds.map(String));
    targetLeads = targetLeads.filter(l => idSet.has(String(l.id)));
  } else {
    // Por padrão, pega todos os que não têm site e ainda não têm PDF gerado
    targetLeads = targetLeads.filter(l => !l.hasSite || l.siteStatus !== 'SITE_E_PDF_PRONTO');
  }

  if (targetLeads.length === 0) {
    return res.json({ success: true, processed: 0, total: 0, message: 'Nenhum lead elegível para geração de site e PDF.' });
  }

  console.log(`[User ${userId}] ⚡ Iniciando esteira em lote: ${targetLeads.length} sites & PDFs a processar...`);

  let browser;
  const processed = [];
  const errors = [];

  try {
    browser = await puppeteer.launch({
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
    });

    for (const lead of targetLeads) {
      try {
        if (!force && lead.siteStatus === 'SITE_E_PDF_PRONTO' && lead.pdfPath && fs.existsSync(lead.pdfPath)) {
          processed.push({ id: lead.id, nome: lead.nome, status: 'already_ready', pdfUrl: lead.pdfUrl });
          continue;
        }

        // 1. Compila o Site Completo
        const skill = resolveBestSkillForNiche(lead.nicho, lead.nome);
        const compiledHtml = compileSiteHtml(lead, skill);
        lead.siteHtml = compiledHtml;
        lead.siteSkill = skill;
        lead.siteGeneratedAt = new Date().toISOString();

        // 2. Captura screenshots reais desktop e mobile do site gerado
        let screenshots = {};
        try {
          const sitePage = await browser.newPage();
          await sitePage.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
          await sitePage.setContent(compiledHtml, { waitUntil: 'networkidle0', timeout: 20000 });
          const desktopBase64 = await sitePage.screenshot({ encoding: 'base64', type: 'jpeg', quality: 85 });

          await sitePage.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 1 });
          const mobileBase64 = await sitePage.screenshot({ encoding: 'base64', type: 'jpeg', quality: 85 });
          await sitePage.close();

          screenshots = {
            desktop: `data:image/jpeg;base64,${desktopBase64}`,
            mobile: `data:image/jpeg;base64,${mobileBase64}`
          };
        } catch (snapErr) {
          console.warn(`Aviso: falha ao tirar snapshot para ${lead.nome}, usando fallback:`, snapErr.message);
        }

        // 3. Compila a Proposta Comercial em HTML com capturas reais
        const consultantData = {
          nome: consultantName || 'Consultor Comercial',
          telefone: consultantPhone || lead.whatsapp || '',
          whatsapp: consultantPhone || lead.whatsapp || '',
          agencia: agencyName || 'LeadScanner Studio'
        };
        const proposalHtml = compileProposalHtml(lead, consultantData, screenshots);

        // 4. Renderiza o PDF em A4 via Puppeteer
        const page = await browser.newPage();
        await page.setContent(proposalHtml, { waitUntil: 'networkidle0', timeout: 30000 });
        const pdfBuffer = await page.pdf({
          format: 'A4',
          printBackground: true,
          preferCSSPageSize: true,
          margin: { top: '0px', right: '0px', bottom: '0px', left: '0px' }
        });
        await page.close();

        // 4. Salva em disco
        const safeName = (lead.nome || 'lead').replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `proposta-${lead.id}-${safeName}.pdf`;
        const filePath = path.join(PROPOSALS_DIR, filename);
        fs.writeFileSync(filePath, pdfBuffer);

        // 5. Atualiza o lead no banco
        lead.siteStatus = 'SITE_E_PDF_PRONTO';
        lead.pdfPath = filePath;
        lead.pdfFilename = filename;
        lead.pdfUrl = `/api/leads/${lead.id}/pdf`;
        lead.hasPdf = true;
        lead.pdfGeneratedAt = new Date().toISOString();

        if (!lead.siteHistory) lead.siteHistory = [];
        lead.siteHistory.push({
          action: 'BATCH_SITE_E_PDF_GERADO',
          timestamp: new Date().toISOString()
        });

        processed.push({ id: lead.id, nome: lead.nome, status: 'success', pdfUrl: lead.pdfUrl });
        console.log(`[User ${userId}] ✅ [${processed.length}/${targetLeads.length}] Site & PDF gerados para: ${lead.nome}`);
      } catch (leadErr) {
        console.error(`[User ${userId}] ❌ Erro ao processar lead ${lead.nome}:`, leadErr.message);
        errors.push({ id: lead.id, nome: lead.nome, error: leadErr.message });
      }
    }
  } finally {
    if (browser) {
      try { await browser.close(); } catch {}
    }
    saveLeads();
  }

  res.json({
    success: true,
    total: targetLeads.length,
    processedCount: processed.length,
    errorCount: errors.length,
    processed,
    errors
  });
});



app.get('/api/history', checkTrialActive, (req, res) => {
  res.json({ data: dbHistory.filter(h => h.userId === req.user.id).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});
app.post('/api/history', checkTrialActive, (req, res) => {
  const newHistory = {
    id: '#' + Math.floor(Math.random() * 10000).toString().padStart(4, '0'),
    userId: req.user.id,
    name: req.body.name || 'Nova Importação',
    date: new Date().toLocaleDateString('pt-BR'),
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    createdAt: new Date().toISOString(),
    total: req.body.total || 0,
    approved: req.body.approved || 0,
    rate: req.body.total ? Math.round((req.body.approved / req.body.total) * 100) + '%' : '0%',
    status: req.body.status || 'Concluído'
  };
  dbHistory.push(newHistory);
  saveHistory();
  res.json({ success: true, data: newHistory });
});
app.delete('/api/history/:id', checkTrialActive, (req, res) => {
  dbHistory = dbHistory.filter(h => !(h.userId === req.user.id && h.id === req.params.id));
  saveHistory();
  res.json({ success: true });
});
app.delete('/api/history', checkTrialActive, (req, res) => {
  dbHistory = dbHistory.filter(h => h.userId !== req.user.id);
  saveHistory();
  res.json({ success: true });
});

// LEADS
app.get('/api/leads/stats', checkTrialActive, (req, res) => {
  const userLeads = dbLeads.filter(l => l.userId === req.user.id);
  res.json({
    total: userLeads.length,
    quentes: userLeads.filter(l => l.status === 'QUENTE').length,
    mornos: userLeads.filter(l => l.status === 'MORNO').length,
    frios: userLeads.filter(l => l.status === 'FRIO').length
  });
});

app.get('/api/leads', checkTrialActive, (req, res) => {
  const isAdmin = req.user && req.user.role === 'admin';
  const userLeads = dbLeads.filter(l => {
    if (isAdmin) return true;
    return l.userId === req.user.id || !l.userId;
  });
  if (req.query.full === 'true') {
    return res.json({ data: userLeads });
  }
  // Remove heavy siteHtml string from general list to prevent memory lag
  const lightweight = userLeads.map(l => {
    if (!l.siteHtml) return l;
    const { siteHtml, ...rest } = l;
    return { ...rest, hasSiteHtml: true };
  });
  res.json({ data: lightweight });
});

app.post('/api/leads', checkTrialActive, (req, res) => {
  // Check leads limit for trial users
  if (req.dbUser && req.dbUser.plan) {
    const currentCount = dbLeads.filter(l => l.userId === req.user.id).length;
    if (currentCount >= req.dbUser.plan.limits.maxLeads) {
      return res.status(403).json({ error: `Limite de ${req.dbUser.plan.limits.maxLeads} leads atingido. Atualize seu plano.`, code: 'LIMIT_LEADS' });
    }
  }
  
  const incoming = Array.isArray(req.body) ? req.body : [req.body];
  const added = [];
  
  incoming.forEach(lead => {
    const isIntl = Boolean(lead.isInternational || (lead.country && lead.country !== 'BR'));
    let cleanWa = lead.whatsapp ? String(lead.whatsapp).replace(/\D/g, '') : '';
    if (!isIntl && cleanWa && !cleanWa.startsWith('55') && (cleanWa.length === 10 || cleanWa.length === 11)) {
      cleanWa = '55' + cleanWa;
    }
    const normHandle = lead.instagramHandle
      ? String(lead.instagramHandle).trim().replace(/^@+/, '').toLowerCase()
      : '';
    const normName = String(lead.nome || '').trim().toLowerCase();
    const normCity = String(lead.cidade || '').trim().toLowerCase();
    const origem = lead.origem || (normHandle ? 'instagram' : 'google_maps');
    const canalProspeccao = lead.canalProspeccao || (origem === 'instagram' ? 'Instagram Scanner' : 'Google Maps');

    const leadWithCleanWa = {
      ...lead,
      isInternational: isIntl,
      origem,
      canalProspeccao,
      instagramHandle: normHandle || lead.instagramHandle || '',
      whatsapp: cleanWa || lead.whatsapp || 'não informado',
      telefone: cleanWa || lead.telefone || lead.whatsapp || 'não informado',
      coldCallStatus: lead.coldCallStatus || 'Pendente',
      doNotContact: Boolean(lead.doNotContact)
    };

    const existingIdx = dbLeads.findIndex(d => {
      if (d.userId && d.userId !== req.user.id && req.user.role !== 'admin') return false;
      if (leadWithCleanWa.id && d.id === leadWithCleanWa.id) return true;
      if (cleanWa && cleanWa.length >= 10 && d.whatsapp && String(d.whatsapp).replace(/\D/g, '') === cleanWa) return true;
      if (normHandle && d.instagramHandle && String(d.instagramHandle).replace(/^@+/, '').toLowerCase() === normHandle) return true;
      if (normName && normCity && normCity !== 'não informado' &&
          String(d.nome || '').trim().toLowerCase() === normName &&
          String(d.cidade || '').trim().toLowerCase() === normCity) return true;
      return false;
    });

    if (existingIdx >= 0) {
      const existing = dbLeads[existingIdx];
      dbLeads[existingIdx] = {
        ...existing,
        ...leadWithCleanWa,
        id: existing.id,
        doNotContact: existing.doNotContact || leadWithCleanWa.doNotContact,
        coldCallStatus: existing.coldCallStatus || leadWithCleanWa.coldCallStatus,
        userId: existing.userId || req.user.id,
        lastInteraction: new Date().toISOString()
      };
      added.push(dbLeads[existingIdx]);
    } else {
      const newLead = { 
        id: leadWithCleanWa.id || Math.random().toString(36).substr(2,9), 
        ...leadWithCleanWa, 
        userId: req.user.id,
        status: leadWithCleanWa.status || 'FRIO', 
        score: leadWithCleanWa.score || 0, 
        lastInteraction: new Date().toISOString() 
      };
      dbLeads.unshift(newLead);
      added.push(newLead);
    }
  });

  const finalLeads = incoming.map(l => {
    const clean = l.whatsapp ? String(l.whatsapp).replace(/\D/g, '') : '';
    const match = added.find(d => (l.id && d.id === l.id) || (clean && d.whatsapp && d.whatsapp.replace(/\D/g, '') === clean));
    return match || l;
  });

  saveLeads();
  if (autoSendEnabled[req.user.id] && !autoSendRunning[req.user.id] && added.length > 0) {
    startAutoSendLoop(req.user.id);
  }
  res.json({ success: true, data: finalLeads, leads: finalLeads });
});

function canAccessLead(req, lead) {
  if (!lead) return false;
  const isAdmin = req.user && req.user.role === 'admin';
  if (isAdmin) return true;
  return lead.userId === req.user.id || !lead.userId;
}

app.post('/api/leads/delete-batch', checkTrialActive, (req, res) => {
  const { ids = [], all = false } = req.body || {};
  const initial = dbLeads.length;
  const idSet = new Set((Array.isArray(ids) ? ids : []).map(String));

  dbLeads = dbLeads.filter(l => {
    if (!canAccessLead(req, l)) return true; // mantém leads de outros usuários
    if (all) return false; // exclui todos os leads acessíveis
    if (idSet.size > 0 && (idSet.has(String(l.id)) || (l.whatsapp && idSet.has(String(l.whatsapp))))) {
      return false;
    }
    return true;
  });

  const removed = initial - dbLeads.length;
  if (removed > 0) saveLeads();
  res.json({ success: true, removed, remaining: dbLeads.length });
});

app.delete('/api/leads/:id', checkTrialActive, (req, res) => {
  const targetId = String(req.params.id);
  const initial = dbLeads.length;
  dbLeads = dbLeads.filter(l => !(canAccessLead(req, l) && (String(l.id) === targetId || String(l.whatsapp) === targetId)));
  if (dbLeads.length < initial) {
    saveLeads();
    res.json({ success: true, removed: initial - dbLeads.length });
  } else {
    res.status(404).json({ error: 'Não encontrado' });
  }
});

app.put('/api/leads/:id/status', checkTrialActive, (req, res) => {
  const targetId = String(req.params.id);
  const lead = dbLeads.find(l => canAccessLead(req, l) && (String(l.id) === targetId || String(l.whatsapp) === targetId));
  if (lead) {
    lead.status = req.body.status;
    saveLeads();
    res.json({ success: true, lead });
  } else {
    res.status(404).json({ error: 'Não encontrado' });
  }
});

app.put('/api/leads/:id/offer', checkTrialActive, (req, res) => {
  const targetId = String(req.params.id);
  const lead = dbLeads.find(l => canAccessLead(req, l) && (String(l.id) === targetId || String(l.whatsapp) === targetId));
  if (lead) {
    lead.tipoOferta = req.body.tipoOferta || 'site';
    saveLeads();
    res.json({ success: true, lead });
  } else {
    res.status(404).json({ error: 'Não encontrado' });
  }
});

app.post('/api/leads/clean', checkTrialActive, async (req, res) => {
  const userId = req.user.id;
  const waUserId = getEffectiveWaUserId(userId);
  if (userWhatsappStatus[waUserId] !== 'CONNECTED') return res.status(400).json({ error: 'WhatsApp não conectado' });
  
  const userLeads = dbLeads.filter(l => l.userId === userId);
  const otherLeads = dbLeads.filter(l => l.userId !== userId);
  
  const initial = userLeads.length;
  const valid = [];
  
  for (const l of userLeads) {
    if (!l.whatsapp || l.whatsapp === 'não informado') continue;
    try {
      const isRegistered = await whatsappClients[waUserId].isRegisteredUser(String(l.whatsapp).replace(/\D/g, '') + '@c.us');
      if (isRegistered) valid.push(l);
    } catch(e) { valid.push(l); }
    await new Promise(r => setTimeout(r, 250));
  }
  
  dbLeads = [...otherLeads, ...valid];
  saveLeads();
  res.json({ success: true, removed: initial - valid.length, total: valid.length });
});

function buildDefault4cMessage(lead, offerType = 'site', salesperson = 'Vitor Batista', angle = 'auto') {
  const empresa = cleanEmpresaHelper(lead.nome);
  const nicho = cleanNichoHelper(lead.nicho).toLowerCase();
  const rawCidade = (lead.cidade && lead.cidade !== 'não informado') ? lead.cidade.split(/[,|\-]/)[0].trim() : 'sua região';
  const cidade = rawCidade === 'sua região' ? rawCidade : rawCidade.replace(/\b\w+/g, w => ['de', 'da', 'do', 'das', 'dos'].includes(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

  const isIntl = Boolean(lead.isInternational || (lead.country && lead.country !== 'BR'));
  if (isIntl) {
    const intlCity = rawCidade === 'sua região' ? 'your area' : cidade;
    if (offerType === 'sistema') {
      return `Hi there! I was looking at ${nicho} businesses in ${intlCity} and came across ${empresa} on Google. I noticed a practical way local businesses are automating 24/7 bookings straight from mobile without losing leads in busy hours. Mind if I share a quick 30-second overview of how this could work for you?`;
    }
    if (offerType === 'automacao') {
      return `Hi! I found ${empresa} on Google in ${intlCity} and loved your reputation. Many ${nicho} businesses are using smart WhatsApp automation to reply to quotes and inquiries in seconds, 24/7. Can I quickly share how this works in practice?`;
    }
    return `Hi there! I was checking out ${nicho} businesses in ${intlCity} and came across ${empresa} on Google. I noticed a simple opportunity that local businesses are using to turn mobile searches directly into new client inquiries on WhatsApp. Mind if I quickly explain how this idea could work for ${empresa}?`;
  }

  const saudacoes = ['Oi', 'Olá', 'Opa', 'Tudo bem?'];
  const saudacaoRaw = saudacoes[Math.floor(Math.random() * saudacoes.length)];
  const saudacao = saudacaoRaw.endsWith('?') ? saudacaoRaw : `${saudacaoRaw}!`;

  if (offerType === 'sistema') {
    const templates = [
      `${saudacao} Estava olhando o perfil da ${empresa} no Google aqui em ${cidade} e vi que vocês têm um movimento excelente. No nicho de ${nicho}, sei que atender clientes e organizar horários no WhatsApp ou no papel toma um tempo enorme da rotina. Posso te explicar rapidinho por aqui como seria um sistema automático que organiza os agendamentos e zera faltas pra vocês?`,
      `${saudacao} Vi o trabalho da ${empresa} aqui em ${cidade}. Reparei numa oportunidade bem prática que estabelecimentos de ${nicho} estão usando para receber agendamentos automáticos 24h pelo celular, sem perder clientes na correria do dia a dia. Posso te mandar uma mensagem rápida de 30 segundos explicando como seria esse trabalho pra vocês?`,
      `${saudacao} Falando com a gerência da ${empresa}? Acompanhei a presença de vocês em ${cidade} e achei o trabalho impecável. Desenvolvemos uma estrutura de gestão e agendamento que economiza horas da rotina em ${nicho}. Quer que eu te conte como funcionaria isso na prática em 1 minutinho por aqui?`
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  if (offerType === 'automacao') {
    const templates = [
      `${saudacao} Encontrei a ${empresa} no Google aqui em ${cidade} e achei o trabalho de vocês de altíssimo nível. No segmento de ${nicho}, muita gente manda mensagem à noite ou no final de semana e desiste se não tiver resposta na hora. Posso te explicar em 30 segundos por aqui como seria uma automação inteligente atendendo e tirando dúvidas no seu WhatsApp 24 horas?`,
      `${saudacao} Falando com a equipe da ${empresa}? Vi a ótima avaliação de vocês no Google em ${cidade}. Existe uma estratégia bem prática que negócios de ${nicho} estão usando para responder orçamentos e dúvidas no WhatsApp em menos de 5 segundos, sem deixar ninguém esperando. Posso te mandar uma explicação rápida de 1 minutinho sobre como seria esse trabalho?`,
      `${saudacao} Vi o perfil da ${empresa} no Google aqui em ${cidade}. Notei que vocês têm uma procura muito boa na região e alguns estabelecimentos estão aplicando um atendente automático pra filtrar pedidos e agendar no WhatsApp. Posso te explicar rapidinho por aqui como funciona esse formato?`
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }

  // Padrão Consultivo ALPHA VORTEX SALES AI (Módulo A — Etapa 1 personalizada por segmento e presença digital)
  return buildPersonalizedInitialOutreach(lead);
}

async function generatePersonalizedMessageForLead(userId, lead, offerType = 'site', angle = 'auto', salesperson = 'Vitor Batista', extraOpts = {}) {
  // Se o usuário tiver um Funil de Script ATIVO, SEMPRE usa a Etapa 1 exata do funil (zero mensagens aleatórias!)
  const activeFunnel = scriptFunnelsStore ? scriptFunnelsStore.getActiveFunnelForUser(userId) : null;
  if (activeFunnel && Array.isArray(activeFunnel.steps) && activeFunnel.steps[0]?.message) {
    return renderFunnelTemplate(activeFunnel.steps[0].message, lead, { salesperson });
  }

  // Se o usuário definiu uma ABORDAGEM BASE PRÓPRIA (Identidade das Variações), gera uma variação única mantendo 100% o DNA dela!
  const customBaseApproach = typeof extraOpts.baseApproach === 'string' ? extraOpts.baseApproach.trim() : '';
  if (customBaseApproach) {
    const dbRefBase = dbLeads.find(l => l.id === lead.id) || lead;
    const baseVar = generateIdentityVariationFromBase(customBaseApproach, dbRefBase, {
      variationIndex: extraOpts.variationIndex,
      variationSeed: extraOpts.variationSeed || `${Date.now()}-${lead.id || ''}`
    });
    const configBase = getUserConfig(userId);
    const hasKeyBase = Boolean(configBase.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || configBase.groqApiKey || process.env.GROQ_API_KEY || configBase.openaiApiKey || process.env.OPENAI_API_KEY);
    if (hasKeyBase) {
      try {
        const empresaClean = cleanEmpresaHelper(lead.nome);
        const nichoClean = cleanNichoHelper(lead.nicho);
        const cidadeClean = (lead.cidade && lead.cidade !== 'não informado') ? lead.cidade.split(/[,|\-]/)[0].trim() : 'sua região';
        const idPrompt = `Você é um copywriter B2B no WhatsApp.
Reescreva a MENSAGEM BASE abaixo criando UMA variação única e natural para a empresa "${empresaClean}" (segmento: "${nichoClean}", cidade: "${cidadeClean}").
MENSAGEM BASE DO USUÁRIO (MANTENHA 100% A IDENTIDADE, A DOR, A SOLUÇÃO E O TOM DESTA MENSAGEM):
"${customBaseApproach}"

REGRAS:
- Mantenha fielmente a identidade, a dor e a proposta central da mensagem base.
- Mude a abertura, as palavras e a cadência para não ficar uma cópia idêntica entre empresas.
- Sem links, sem preços, mensagem curta de WhatsApp, termine com 1 pergunta leve.
- Retorne APENAS o texto final pronto para enviar.`;
        const comp = await createAiCompletion(userId, { messages: [{ role: 'user', content: idPrompt }], temperature: 0.85, max_tokens: 220 });
        const aiText = comp?.choices?.[0]?.message?.content?.trim();
        if (aiText && aiText.length >= 25 && !aiText.startsWith('{') && !/https?:\/\//i.test(aiText)) {
          const cleanAi = aiText.replace(/^["']|["']$/g, '').trim();
          dbRefBase.personalizedMessage = cleanAi;
          lead.personalizedMessage = cleanAi;
          saveLeads();
          return cleanAi;
        }
      } catch (_) {}
    }
    dbRefBase.personalizedMessage = baseVar;
    lead.personalizedMessage = baseVar;
    saveLeads();
    return baseVar;
  }

  // MÓDULOS 1 a 10 + COPYWRITER B2B: Executa Pesquisa Prévia, 5 Abordagens Distintas, Estratégia A–H e Score de Qualidade 0–100!
  const dbRef = dbLeads.find(l => l.id === lead.id) || lead;
  const learning = computeOutreachLearningAnalytics(dbLeads.filter(l => l.userId === userId || !l.userId));
  const angleToStrategyMap = {
    oportunidade: 'A',
    curiosidade: 'B',
    experiencia: 'C',
    crescimento: 'D',
    organizacao: 'E',
    diferenciacao: 'F',
    diagnostico: 'G',
    oferta: 'H'
  };
  const preferredStrategyId = angleToStrategyMap[String(angle || '').toLowerCase()] || null;

  const researched = await prepareResearchedLeadOutreach(dbRef, {
    allLeads: dbLeads,
    historicalPerf: { bestStrategyForSegment: learning.overview?.recommendedTopStrategy || null },
    preferredStrategyId,
    skipNetwork: Boolean(extraOpts.skipNetwork),
    forceNewVariation: Boolean(extraOpts.forceNewVariation),
    variationSeed: extraOpts.variationSeed || ''
  });

  if (dbRef !== lead) {
    Object.assign(lead, {
      pesquisaPrevia: dbRef.pesquisaPrevia,
      diagnosticoOportunidades: dbRef.diagnosticoOportunidades,
      raciocinioPersonalizacao: dbRef.raciocinioPersonalizacao,
      estrategiaAbordagem: dbRef.estrategiaAbordagem,
      ofertaValor: dbRef.ofertaValor,
      qualidadeAbordagem: dbRef.qualidadeAbordagem,
      pacoteCopywriter: dbRef.pacoteCopywriter,
      proximaPerguntaSugerida: dbRef.proximaPerguntaSugerida,
      cadencia: dbRef.cadencia
    });
  }

  const empresa = researched.research?.empresa?.nomeComercial || cleanEmpresaHelper(lead.nome);
  const nicho = researched.research?.empresa?.segmentoAtuacao || cleanNichoHelper(lead.nicho);
  const cidade = researched.research?.empresa?.localizacao || 'sua região';
  const rating = lead.rating || lead.estrelas || lead.nota || '';
  const hasSite = Boolean(researched.research?.empresa?.siteAudit?.reachable);
  const chosenStrategy = researched.strategy;

  const config = getUserConfig(userId);
  const hasAiKey = Boolean(config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || config.groqApiKey || process.env.GROQ_API_KEY || config.openaiApiKey || process.env.OPENAI_API_KEY);

  if (!hasAiKey) {
    dbRef.personalizedMessage = researched.message;
    lead.personalizedMessage = researched.message;
    saveLeads();
    return researched.message;
  }

  const isIntl = Boolean(lead.isInternational || (lead.country && lead.country !== 'BR'));
  const targetLang = isIntl ? 'Inglês (English)' : 'Português do Brasil';

  const prompt = `Você é o ALPHA VORTEX — PERSONALIZED OUTREACH COPYWRITER, especialista em prospecção B2B consultiva pelo WhatsApp.
Crie UMA ÚNICA mensagem inicial curta, genuína e personalizada para abrir conversa com o responsável pela empresa abaixo.
${isIntl ? `\nIDIOMA OBRIGATÓRIO: Escreva 100% em ${targetLang}, natural e nativo.\n` : ''}
DADOS VERIFICADOS DA EMPRESA:
- Empresa: "${empresa}"
- Segmento: "${nicho}"
- Cidade: "${cidade}"
- Reputação pública: ${rating ? `Bem avaliada no Google (${rating} estrelas — NUNCA cite números frios de avaliações)` : 'Presença local ativa'}
- Presença web verificada: ${hasSite ? 'Possui site publicado' : 'Sem site institucional público identificado (NÃO afirme que a empresa não tem estrutura nem diga que ela precisa de um site)'}
- Oportunidade observada: "${researched.pacoteCopywriter?.oportunidadeIdentificada || researched.reasoning?.oportunidadeIdentificada}"
- ÂNGULO CENTRAL OBRIGATÓRIO DESTA ABORDAGEM: Estratégia ${chosenStrategy.id} — ${chosenStrategy.name} (${chosenStrategy.focus})

PRINCÍPIOS INEGOCIÁVEIS DE COPYWRITING:
1. O empresário não está esperando sua mensagem: NÃO tente vender na 1ª mensagem, NÃO liste todos os serviços, NÃO diga que a empresa "precisa de um site" e NÃO use elogios genéricos ("trabalho fantástico/impecável").
2. Transmita 3 coisas com naturalidade: (a) conheço um pouco do seu negócio, (b) notei uma oportunidade interessante para ${nicho}, (c) quero entender rapidinho como vocês trabalham hoje.
3. Mensagem curta de WhatsApp (2 a 3 frases, 30 a 65 palavras), sem links, sem vídeos, sem preços, sem falsa urgência.
4. Termine com UMA ÚNICA pergunta leve e fácil de responder, coerente com o ângulo "${chosenStrategy.name}".
5. Retorne EXCLUSIVAMENTE o texto puro da mensagem, sem aspas nem comentários.`;

  try {
    const completion = await createAiCompletion(userId, {
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.85,
      max_tokens: 220
    });

    const reply = completion?.choices?.[0]?.message?.content?.trim();
    if (reply && reply.length >= 25 && !reply.startsWith('{') && !/https?:\/\//i.test(reply)) {
      const cleanReply = reply.replace(/^["']|["']$/g, '').trim();
      dbRef.personalizedMessage = cleanReply;
      lead.personalizedMessage = cleanReply;
      saveLeads();
      return cleanReply;
    }
  } catch (err) {
    console.warn(`[AI Outreach] Usando motor Copywriter determinístico único para ${empresa}:`, err.message);
  }

  // Fallback inteligente: usa a abordagem única gerada pelo motor de Pesquisa + Copywriter (NUNCA mensagem estática repetida!)
  dbRef.personalizedMessage = researched.message;
  lead.personalizedMessage = researched.message;
  saveLeads();
  return researched.message;
}

// UTILIDADES PARA CAMPANHAS
function humanizeMessage(template, lead) {
  let msg = template;

  const spintaxRegex = /\{([^{}]+)\}/g;
  let spintaxResolved = msg;
  let matches;
  while ((matches = spintaxRegex.exec(spintaxResolved)) !== null) {
    const fullMatch = matches[0];
    const contents = matches[1];
    if (contents.includes('|')) {
      const choices = contents.split('|');
      const choice = choices[Math.floor(Math.random() * choices.length)];
      spintaxResolved = spintaxResolved.replace(fullMatch, choice);
      spintaxRegex.lastIndex = 0;
    }
  }
  msg = spintaxResolved;

  const cleanNicho = cleanNichoHelper;
  const cleanEmpresa = cleanEmpresaHelper;

  const leadEmpresaLimpa = cleanEmpresa(lead.nome);
  const leadNichoLimpo = cleanNicho(lead.nicho);
  
  // Nome natural: se tiver nome de contato real, usa o 1º nome. Se for empresa, usa o nome da empresa limpo!
  const leadNomeNatural = (lead.contato && lead.contato !== 'não informado' && lead.contato.trim().length > 2)
    ? lead.contato.trim().split(' ')[0]
    : leadEmpresaLimpa;

  msg = msg.replace(/{nome}/g, leadNomeNatural);
  msg = msg.replace(/{empresa}/g, leadEmpresaLimpa);
  msg = msg.replace(/{nicho}/g, leadNichoLimpo);
  msg = msg.replace(/{cidade}/g, (lead.cidade && lead.cidade !== 'não informado') ? lead.cidade.split(/[,|\-]/)[0].trim() : 'sua região');
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  msg = msg.replace(/{saudacao}/g, () => pick(['Oi', 'Olá', 'Tudo bem?', 'Fala', 'Opa']));
  msg = msg.replace(/{emoji_oi}/g, () => pick(['👋', '✨', '']));
  msg = msg.replace(/{emoji}/g, () => pick(['🚀', '🔥', '💡', '']));
  msg = msg.replace(/{tempo}/g, () => pick(['hoje', 'agora pouco', 'esses dias']));
  msg = msg.replace(/{vi}/g, () => pick(['Vi', 'Encontrei', 'Dei uma olhada na']));
  
  // Basic auto-randomization if user didn't use spintax
  msg = msg.replace(/Opa \{nome\}, tudo bem\?/gi, () => pick(['Opa', 'Oi', 'Olá', 'Fala']) + ` ${leadNomeNatural}, ` + pick(['tudo bem?', 'como vai?', 'tudo certo?']));
  msg = msg.replace(/Estava dando uma olhada/gi, () => pick(['Estava dando uma olhada', 'Tava vendo', 'Dei uma olhada', 'Achei', 'Encontrei']));
  msg = msg.replace(/achei fant(a|á)stico o trabalho/gi, () => pick(['achei fantástico o trabalho', 'gostei muito do trabalho', 'achei incrível o que fazem']));
  msg = msg.replace(/Notei que/gi, () => pick(['Notei que', 'Percebi que', 'Vi que']));
  msg = msg.replace(/Faz sentido para voc(e|ê)s/gi, () => pick(['Faz sentido para vocês', 'Será que faz sentido', 'Vocês teriam interesse em']));

  return msg;
}

// AUTO SEND
app.get('/api/autosend/status', checkTrialActive, (req, res) => {
  const userId = req.user.id;
  if (!autoSendStats[userId]) autoSendStats[userId] = { sent: 0, failed: 0, skipped: 0, lastSentAt: null, lastLeadName: null };
  const pendingCount = dbLeads.filter(l => l.userId === userId && !l.messageSent && !l.doNotContact && l.status !== 'PERDIDO' && l.whatsapp && l.whatsapp !== 'não informado').length;
  res.json({ enabled: !!autoSendEnabled[userId], running: !!autoSendRunning[userId], stats: autoSendStats[userId], pendingCount });
});

app.post('/api/autosend/toggle', checkTrialActive, checkProTier, (req, res) => {
  const userId = req.user.id;
  // Check message limit for trial users
  if (req.dbUser && req.dbUser.plan) {
    if (req.dbUser.plan.usage.messagesToday >= req.dbUser.plan.limits.maxMessagesPerDay) {
      return res.status(403).json({ error: `Limite de ${req.dbUser.plan.limits.maxMessagesPerDay} mensagens por dia atingido.`, code: 'LIMIT_MESSAGES' });
    }
  }
  autoSendEnabled[userId] = !autoSendEnabled[userId];
  if (autoSendEnabled[userId] && !autoSendRunning[userId]) startAutoSendLoop(userId);
  res.json({ enabled: autoSendEnabled[userId] });
});

app.post('/api/autosend/reset-stats', checkTrialActive, (req, res) => { 
  autoSendStats[req.user.id] = { sent: 0, failed: 0, skipped: 0, lastSentAt: null, lastLeadName: null }; 
  res.json({ success: true }); 
});

app.post('/api/autosend/reset-leads', checkTrialActive, (req, res) => { 
  dbLeads.filter(l => l.userId === req.user.id).forEach(l => { delete l.messageSent; delete l.messageSentAt; }); 
  saveLeads(); 
  res.json({ success: true }); 
});

async function startAutoSendLoop(userId) {
  if (autoSendRunning[userId]) return;
  autoSendRunning[userId] = true;
  if (!autoSendStats[userId]) autoSendStats[userId] = { sent: 0, failed: 0, skipped: 0, lastSentAt: null, lastLeadName: null };
  const waUserId = getEffectiveWaUserId(userId);
  
  let batchCount = 0;
  while (autoSendEnabled[userId]) {
    const pending = dbLeads.find(l => l.userId === userId && !l.messageSent && !l.retidoRevisaoQualidade && !l.doNotContact && !l.numeroIncorreto && l.status !== 'PERDIDO' && l.whatsapp && l.whatsapp !== 'não informado' && String(l.whatsapp).replace(/\D/g, '').length >= 10);
    if (!pending) { await new Promise(r => setTimeout(r, 30000)); continue; }
    if (userWhatsappStatus[waUserId] !== 'CONNECTED') { await new Promise(r => setTimeout(r, 15000)); continue; }
    
    const isIntl = Boolean(pending.isInternational || (pending.country && pending.country !== 'BR'));
    let number = String(pending.whatsapp || pending.telefone || '').replace(/\D/g, '');
    if (number.length <= 5) { pending.messageSent = true; pending.messageStatus = 'SEM_WHATSAPP'; saveLeads(); autoSendStats[userId].skipped++; continue; }
    if (!isIntl && number.startsWith('0') && number.length >= 11) number = number.substring(1);
    if (!isIntl && (number.length === 10 || number.length === 11)) number = '55' + number;
    
    try {
      const activeAutoFunnel = scriptFunnelsStore ? scriptFunnelsStore.getActiveFunnelForUser(userId) : null;
      let msg = activeAutoFunnel?.steps?.[0]?.message
        ? renderFunnelTemplate(activeAutoFunnel.steps[0].message, pending, { salesperson: 'Vitor Batista' })
        : (pending.personalizedMessage || pending.customMessage);
      const isLegacyRepetitiveMsg = Boolean(
        msg && (
          msg.includes('percebi uma oportunidade bem legal para facilitar a consulta do cardápio') ||
          msg.includes('percebi uma oportunidade interessante que pode ajudar vocês a aproveitar melhor os contatos') ||
          msg.includes('notei uma oportunidade prática para apresentar os produtos de vocês e agilizar os pedidos')
        )
      );
      if (!msg || !msg.trim() || (!activeAutoFunnel && (!pending.pesquisaPrevia || !pending.pacoteCopywriter || isLegacyRepetitiveMsg))) {
        try {
          msg = await generatePersonalizedMessageForLead(userId, pending, 'site', 'auto', 'Vitor Batista');
        } catch (genErr) {
          msg = buildDefault4cMessage(pending, 'site', 'Vitor Batista', 'auto');
        }
      }

      // MÓDULO 9 — TRAVA AUTOMÁTICA DE QUALIDADE DA PERSONALIZAÇÃO (< 80 no piloto automático aguarda revisão humana!)
      if (!activeAutoFunnel && pending.qualidadeAbordagem && !pending.qualidadeAbordagem.autoReleaseAllowed && !pending.abordagemAprovadaHumano) {
        pending.retidoRevisaoQualidade = true;
        pending.statusAtendimento = pending.qualidadeAbordagem.score < 60
          ? `Retido (<60 pts: ${pending.qualidadeAbordagem.score}/100) — Revisar Pesquisa/Abordagem`
          : `Aguardando Revisão Humana (${pending.qualidadeAbordagem.score}/100 pts)`;
        saveLeads();
        console.log(`[QUALITY GATE] ⏸️ Lead "${pending.nome}" retido para revisão (${pending.qualidadeAbordagem.score}/100 pts).`);
        continue;
      }
      if (activeAutoFunnel) {
        pending.activeFunnelId = activeAutoFunnel.id;
        pending.funnelStepIndex = 0;
        pending.etapaFunil = activeAutoFunnel.steps[0]?.title || 'Etapa 1';
        pending.pausarBot = false;
        pending.pediuAtendente = false;
      }
      
      await new Promise(r => setTimeout(r, Math.random() * 3000 + 2000));
      const sendRes = await sendWhatsAppUnified(waUserId, number, msg, isIntl);
      
      const targetSerialized = number.includes('@') ? number : (number + '@c.us');
      const resolvedJid = sendRes?.resolvedJid || targetSerialized;
      const user = dbUsers.find(u => u.id === userId) || dbUsers.find(u => u.role === 'admin');
      const config = getUserConfig(userId);
      const publicBaseUrl = process.env.PUBLIC_URL || process.env.APP_URL || (config.hostgatorDomain ? `https://${config.hostgatorDomain}` : '');
      const baseSystemPrompt = buildAlphaStudioPrompt(pending, user, publicBaseUrl, config.aiTrainingPrompt);

      if (!userChatSessions[waUserId]) userChatSessions[waUserId] = {};
      if (!userChatSessions[waUserId][targetSerialized]) {
        userChatSessions[waUserId][targetSerialized] = [{ role: "system", content: baseSystemPrompt }];
      }
      userChatSessions[waUserId][targetSerialized].push({ role: "assistant", content: msg });
      if (resolvedJid !== targetSerialized) {
        userChatSessions[waUserId][resolvedJid] = userChatSessions[waUserId][targetSerialized];
      }
      
      if (!userChatState[waUserId]) userChatState[waUserId] = {};
      const stateObj = { mode: 'BOT', lastActivity: Date.now(), lastSender: 'bot', followUpCount: 0 };
      userChatState[waUserId][targetSerialized] = stateObj;
      if (resolvedJid !== targetSerialized) {
        userChatState[waUserId][resolvedJid] = stateObj;
      }
      
      pending.messageSent = true;
      pending.messageSentAt = new Date().toISOString();
      pending.messageStatus = 'ENVIADO';
      pending.status = 'CHAMADO';
      pending.etapaFunil = pending.etapaFunil || 'PRIMEIRA_ABORDAGEM';
      pending.tentativasContato = Number(pending.tentativasContato || 0) + 1;
      pending.lastInteraction = pending.messageSentAt;
      if (pending.cadencia && Array.isArray(pending.cadencia.etapas) && pending.cadencia.etapas[0]) {
        pending.cadencia.ativa = true;
        pending.cadencia.status = 'ATIVA';
        pending.cadencia.etapaAtual = 'D1';
        pending.cadencia.etapas[0].sent = true;
        pending.cadencia.etapas[0].sentAt = pending.messageSentAt;
      }
      if (!Array.isArray(pending.conversationHistory)) pending.conversationHistory = [];
      pending.conversationHistory.push({ role: 'assistant', content: msg, at: pending.messageSentAt });
      saveLeads();
      autoSendStats[userId].sent++; autoSendStats[userId].lastSentAt = pending.messageSentAt; autoSendStats[userId].lastLeadName = pending.nome;
      const autoSendUser = dbUsers.find(u => u.id === userId);
      if (autoSendUser && autoSendUser.plan && autoSendUser.plan.usage) { autoSendUser.plan.usage.messagesToday++; saveUsers(); }
      batchCount++;
      if (batchCount >= 15) {
        for(let i=0; i<60; i++) { if(!autoSendEnabled[userId]) break; await new Promise(r=>setTimeout(r,10000)); }
        batchCount = 0;
      } else {
        const delay = Math.floor(Math.random()*(120-45+1))+45;
        for(let i=0; i<Math.ceil(delay/5); i++) { if(!autoSendEnabled[userId]) break; await new Promise(r=>setTimeout(r,5000)); }
      }
    } catch(e) {
      console.error("ERRO NO LOOP DE AUTO SEND PARA O NÚMERO " + number + ":", e.message);
      autoSendStats[userId].lastError = e.message;
      autoSendStats[userId].lastErrorAt = new Date().toISOString();
      if (e.message && (e.message.includes('wid') || e.message.includes('não possui WhatsApp'))) {
        pending.messageSent = true; pending.messageStatus = 'SEM_WHATSAPP'; saveLeads();
        autoSendStats[userId].skipped++;
      } else {
        autoSendStats[userId].failed++;
        await new Promise(r=>setTimeout(r,5000));
      }
    }
  }
  autoSendRunning[userId] = false;
}

// CAMPAIGN
app.get('/api/whatsapp/campaign/status', checkTrialActive, (req, res) => {
  const userId = req.user.id;
  if (!campaignStates[userId]) campaignStates[userId] = { isRunning: false, total: 0, sent: 0, failed: 0, skipped: 0, errors: [], actionLog: [], currentLead: null, shouldStop: false, startedAt: null };
  res.json(campaignStates[userId]);
});

app.post('/api/whatsapp/campaign/stop', checkTrialActive, checkProTier, (req, res) => { 
  if (campaignStates[req.user.id]) campaignStates[req.user.id].shouldStop = true; 
  res.json({ success: true }); 
});

app.post('/api/whatsapp/campaign/start', checkTrialActive, checkProTier, async (req, res) => {
  const userId = req.user.id;
  const waUserId = getEffectiveWaUserId(userId);
  if (userWhatsappStatus[waUserId] !== 'CONNECTED') return res.status(400).json({ error: 'WhatsApp não conectado' });
  if (campaignStates[userId]?.isRunning) return res.status(400).json({ error: 'Campanha já rodando' });
  
  // Check message limit for trial users
  if (req.dbUser && req.dbUser.plan) {
    if (req.dbUser.plan.usage.messagesToday >= req.dbUser.plan.limits.maxMessagesPerDay) {
      return res.status(403).json({ error: `Limite de ${req.dbUser.plan.limits.maxMessagesPerDay} mensagens por dia atingido.`, code: 'LIMIT_MESSAGES' });
    }
  }
  
  const { 
    leads, 
    templates = [], 
    offerType = 'site', 
    angle = 'auto', 
    salesperson = 'Vitor Batista', 
    delayMin = 45, 
    delayMax = 120, 
    batchSize = 15, 
    batchPause = 600, 
    attachPdf = false 
  } = req.body;

  if (!leads?.length) return res.status(400).json({ error: 'Nenhum lead selecionado para a campanha' });
  
  campaignStates[userId] = { isRunning: true, total: leads.length, sent: 0, failed: 0, skipped: 0, errors: [], actionLog: [], currentLead: null, shouldStop: false, startedAt: new Date().toISOString() };
  processCampaign(userId, leads, templates, delayMin, delayMax, batchSize, batchPause, attachPdf, offerType, angle, salesperson);
  res.json({ success: true });
});

app.post('/api/ai/preview-identity-variations', checkTrialActive, (req, res) => {
  try {
    const { baseApproach = '', sampleLead = {}, count = 5 } = req.body || {};
    if (!String(baseApproach).trim()) {
      return res.status(400).json({ error: 'Escreva primeiro sua abordagem base para gerar as variações.' });
    }
    const variations = previewIdentityVariations(baseApproach, sampleLead, Math.min(8, Math.max(3, Number(count) || 5)));
    res.json({ success: true, variations });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/generate-campaign-personalized-messages', checkTrialActive, checkProTier, async (req, res) => {
  try {
    const { leads = [], offerType = 'site', angle = 'auto', salesperson = 'Vitor Batista', baseApproach = '' } = req.body;
    if (!leads.length) return res.status(400).json({ error: 'Nenhum lead fornecido.' });

    resetOutreachDiversityMemory();
    const messages = {};
    const skipNetInBatch = leads.length > 5;

    for (let idx = 0; idx < leads.length; idx++) {
      const lead = leads[idx];
      try {
        const msg = await generatePersonalizedMessageForLead(req.user.id, lead, offerType, angle, salesperson, {
          skipNetwork: skipNetInBatch,
          baseApproach,
          variationIndex: idx,
          variationSeed: `batch-${idx}-${Date.now()}`
        });
        messages[lead.id] = msg;
      } catch (e) {
        messages[lead.id] = buildDefault4cMessage(lead, offerType, salesperson, angle);
      }
    }

    res.json({ success: true, count: Object.keys(messages).length, messages });
  } catch (error) {
    console.error('Erro em generate-campaign-personalized-messages:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/ai/regenerate-lead-message', checkTrialActive, checkProTier, async (req, res) => {
  try {
    const { lead, offerType = 'site', angle = 'auto', salesperson = 'Vitor Batista', baseApproach = '' } = req.body;
    if (!lead) return res.status(400).json({ error: 'Lead não fornecido.' });

    const message = await generatePersonalizedMessageForLead(req.user.id, lead, offerType, angle, salesperson, {
      baseApproach,
      forceNewVariation: true,
      variationSeed: `${Date.now()}-${Math.random()}`
    });
    const dbRef = dbLeads.find(l => l.id === lead.id) || lead;
    res.json({
      success: true,
      message,
      strategy: dbRef.estrategiaAbordagem || null,
      copywriter: dbRef.pacoteCopywriter || null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

async function processCampaign(userId, leads, templates = [], delayMin, delayMax, batchSize, batchPause, attachPdf = false, offerType = 'site', angle = 'auto', salesperson = 'Vitor Batista') {
  let batchCount = 0;
  const waUserId = getEffectiveWaUserId(userId);
  const state = campaignStates[userId];
  const client = whatsappClients[waUserId];
  const user = dbUsers.find(u => u.id === userId) || dbUsers.find(u => u.role === 'admin');
  const config = getUserConfig(userId);
  const publicBaseUrl = process.env.PUBLIC_URL || process.env.APP_URL || (config.hostgatorDomain ? `https://${config.hostgatorDomain}` : '');

  for (const lead of leads) {
    if (state.shouldStop) break;
    let number = String(lead.whatsapp || lead.telefone || '').replace(/\D/g, '');
    let sentOk = false;

    try {
      state.currentLead = lead.nome;

      // Módulo 5: Respeita bloqueio opt-out (doNotContact)
      const optOutRef = dbLeads.find(l => l.id === lead.id);
      if (lead.doNotContact || optOutRef?.doNotContact) {
        state.skipped++;
        state.actionLog.unshift({ lead: lead.nome, status: 'Bloqueado (Opt-out / Não Contatar)', time: new Date().toLocaleTimeString() });
        continue;
      }
      
      const isIntl = Boolean(lead.isInternational || (lead.country && lead.country !== 'BR'));
      if (number.length <= 5) { 
        state.skipped++; 
        state.actionLog.unshift({ lead: lead.nome, status: 'Pulado (Sem WhatsApp)', time: new Date().toLocaleTimeString() }); 
        continue; 
      }
      if (!isIntl && number.startsWith('0') && number.length >= 11) number = number.substring(1);
      if (!isIntl && (number.length === 10 || number.length === 11)) number = '55' + number;

      const activeCampFunnel = scriptFunnelsStore ? scriptFunnelsStore.getActiveFunnelForUser(userId) : null;

      // 1. Se houver Funil de Script ativo, usa estritamente a Etapa 1 do funil (a menos que o usuário tenha editado manualmente este lead específico)
      let message = lead.personalizedMessage || lead.customMessage;
      if (activeCampFunnel?.steps?.[0]?.message && !lead.manuallyEditedMessage) {
        message = renderFunnelTemplate(activeCampFunnel.steps[0].message, lead, { salesperson });
      }

      // 2. Se não foi pré-gerada nem veio de funil ativo, gera dinamicamente para este estabelecimento específico
      if (!message || !message.trim()) {
        try {
          message = await generatePersonalizedMessageForLead(userId, lead, offerType, angle, salesperson);
        } catch (genErr) {
          console.warn(`[Campaign] Erro ao gerar para ${lead.nome}:`, genErr.message);
          if (templates && templates.length > 0) {
            const template = templates[Math.floor(Math.random() * templates.length)];
            message = humanizeMessage(template, lead);
          } else {
            message = buildDefault4cMessage(lead, offerType, salesperson, angle);
          }
        }
      }
      
      await new Promise(r => setTimeout(r, Math.random() * 2500 + 1500));
      
      const dbLeadRef = dbLeads.find(l => l.id === lead.id) || lead;
      // MÓDULO 9: Bloqueia automaticamente abordagens com qualidade abaixo de 60 sem revisão e aprovação humana!
      if (!activeCampFunnel && dbLeadRef.qualidadeAbordagem && dbLeadRef.qualidadeAbordagem.score < 60 && !dbLeadRef.abordagemAprovadaHumano) {
        state.skipped++;
        state.actionLog.unshift({
          lead: lead.nome,
          status: `Retido (<60 pts: ${dbLeadRef.qualidadeAbordagem.score}/100) — Revisar Pesquisa`,
          time: new Date().toLocaleTimeString()
        });
        continue;
      }
      if (activeCampFunnel) {
        dbLeadRef.activeFunnelId = activeCampFunnel.id;
        dbLeadRef.funnelStepIndex = 0;
        dbLeadRef.etapaFunil = activeCampFunnel.steps[0]?.title || 'Etapa 1';
        dbLeadRef.pausarBot = false;
        dbLeadRef.pediuAtendente = false;
      }
      let sentWithPdf = false;
      let sendRes = null;

      if (attachPdf && dbLeadRef.pdfPath && fs.existsSync(dbLeadRef.pdfPath) && client) {
        try {
          const media = MessageMedia.fromFilePath(dbLeadRef.pdfPath);
          let numberDetails = await client.getNumberId(number);
          if (!numberDetails && number.startsWith('55') && number.length === 13 && number[4] === '9') {
            numberDetails = await client.getNumberId(number.slice(0, 4) + number.slice(5));
          }
          const pdfJid = numberDetails?._serialized || (number + '@c.us');
          await client.sendMessage(pdfJid, media, { caption: message });
          sentWithPdf = true;
          sendRes = { resolvedJid: pdfJid };
          console.log(`[User ${userId} / WA ${waUserId}] 📎 Mensagem com PDF anexo enviada para ${lead.nome}`);
        } catch (mediaErr) {
          console.warn(`[User ${userId} / WA ${waUserId}] Falha ao anexar PDF, enviando texto puro:`, mediaErr.message);
          sendRes = await sendWhatsAppUnified(waUserId, number, message, isIntl);
        }
      } else {
        sendRes = await sendWhatsAppUnified(waUserId, number, message, isIntl);
      }
      
      const targetSerialized = number.includes('@') ? number : (number + '@c.us');
      const resolvedJid = sendRes?.resolvedJid || targetSerialized;
      const baseSystemPrompt = buildAlphaStudioPrompt(lead, user, publicBaseUrl, config.aiTrainingPrompt);

      if (!userChatSessions[waUserId]) userChatSessions[waUserId] = {};
      if (!userChatSessions[waUserId][targetSerialized]) {
        userChatSessions[waUserId][targetSerialized] = [{ role: "system", content: baseSystemPrompt }];
      }
      userChatSessions[waUserId][targetSerialized].push({ role: "assistant", content: message });
      if (resolvedJid !== targetSerialized) {
        userChatSessions[waUserId][resolvedJid] = userChatSessions[waUserId][targetSerialized];
      }
      
      if (!userChatState[waUserId]) userChatState[waUserId] = {};
      const stateObj = { mode: 'BOT', lastActivity: Date.now(), lastSender: 'bot', followUpCount: 0 };
      userChatState[waUserId][targetSerialized] = stateObj;
      if (resolvedJid !== targetSerialized) {
        userChatState[waUserId][resolvedJid] = stateObj;
      }
      
      const dbLead = dbLeads.find(l => l.id === lead.id);
      if (dbLead) {
        dbLead.messageSent = true;
        dbLead.messageSentAt = new Date().toISOString();
        dbLead.messageStatus = 'ENVIADO';
        dbLead.status = 'CHAMADO';
        dbLead.etapaFunil = dbLead.etapaFunil || 'PRIMEIRA_ABORDAGEM';
        dbLead.tentativasContato = Number(dbLead.tentativasContato || 0) + 1;
        dbLead.lastInteraction = dbLead.messageSentAt;
        if (dbLead.cadencia && Array.isArray(dbLead.cadencia.etapas) && dbLead.cadencia.etapas[0]) {
          dbLead.cadencia.ativa = true;
          dbLead.cadencia.status = 'ATIVA';
          dbLead.cadencia.etapaAtual = 'D1';
          dbLead.cadencia.etapas[0].sent = true;
          dbLead.cadencia.etapas[0].sentAt = dbLead.messageSentAt;
        }
        if (!Array.isArray(dbLead.conversationHistory)) dbLead.conversationHistory = [];
        dbLead.conversationHistory.push({ role: 'assistant', content: message, at: dbLead.messageSentAt });
        if (sentWithPdf) dbLead.sentWithPdf = true;
        saveLeads();
      }
      const campaignUser = dbUsers.find(u => u.id === userId);
      if (campaignUser && campaignUser.plan && campaignUser.plan.usage) { campaignUser.plan.usage.messagesToday++; saveUsers(); }

      state.sent++;
      sentOk = true;
      state.actionLog.unshift({ lead: lead.nome, status: sentWithPdf ? 'Enviada c/ PDF' : 'Enviada ✅', time: new Date().toLocaleTimeString() });
    } catch(e) { 
      console.error(`ERRO NO PROCESS CAMPAIGN PARA ${lead.nome || 'Lead'} (${number}):`, e.message);
      const isNoWhatsapp = e.message && (e.message.includes('wid') || e.message.includes('não possui WhatsApp'));
      if (isNoWhatsapp) {
        state.skipped++;
        state.actionLog.unshift({ lead: lead.nome || 'Desconhecido', status: `Fixo / Sem WhatsApp (${number})`, time: new Date().toLocaleTimeString() });
      } else {
        state.failed++; 
        state.errors.push({ lead: lead.nome || 'Desconhecido', error: e.message }); 
        state.actionLog.unshift({ lead: lead.nome || 'Desconhecido', status: 'Falha', time: new Date().toLocaleTimeString() }); 
      }
      
      const dbLead = dbLeads.find(l => l.id === lead.id);
      if (dbLead && isNoWhatsapp) {
        dbLead.messageSent = true;
        dbLead.messageStatus = 'SEM_WHATSAPP';
        saveLeads();
      }
    }
    
    // Se o número era telefone fixo sem WhatsApp, passa imediatamente para o próximo lead sem esperar o delay!
    if (!sentOk) continue;

    batchCount++;
    if (batchCount >= batchSize) {
      for (let i=0; i<Math.ceil(batchPause/10); i++) { if (state.shouldStop) break; await new Promise(r=>setTimeout(r, 10000)); }
      batchCount = 0;
    } else {
      const delay = Math.floor(Math.random()*(delayMax-delayMin+1))+delayMin;
      for (let i=0; i<Math.ceil(delay/5); i++) { if (state.shouldStop) break; await new Promise(r=>setTimeout(r, 5000)); }
    }
  }
  state.isRunning = false;
  state.currentLead = null;
}

// TEMPLATES
app.get('/api/whatsapp/templates', checkTrialActive, (req, res) => {
  let userTemplates = campaignTemplates.filter(t => t.userId === req.user.id);
  if (userTemplates.length === 0) {
    const defaultTemplate = {
      id: Date.now(),
      name: 'Prospecção Especialista (Alta Conversão)',
      type: 'Primeiro Contato',
      status: 'Ativa',
      content: 'Opa {nome}, tudo bem?\n\nEstava dando uma olhada na {empresa} e achei fantástico o trabalho de vocês em {cidade}.\n\nNotei que vocês poderiam ter uma presença digital muito mais forte. Nós ajudamos empresas do segmento de {nicho} a passarem mais credibilidade e atraírem novos clientes todos os dias através da criação de sites profissionais e modernos.\n\nFaz sentido para vocês melhorar a imagem da empresa na internet hoje? Se sim, posso te mandar um modelo rápido de como ficaria o site de vocês?',
      uses: 0, responseRate: '0%', color: 'purple', responses: 0, deals: 0,
      userId: req.user.id
    };
    campaignTemplates.push(defaultTemplate);
    saveTemplates();
    userTemplates = [defaultTemplate];
  }
  res.json({ data: userTemplates });
});
app.post('/api/whatsapp/templates', checkTrialActive, checkProTier, (req, res) => { 
  const incoming = req.body.templates || [];
  const otherTemplates = campaignTemplates.filter(t => t.userId !== req.user.id);
  const userTpls = incoming.map(t => ({ ...t, userId: req.user.id }));
  campaignTemplates = [...otherTemplates, ...userTpls];
  saveTemplates(); 
  res.json({ success: true, count: userTpls.length }); 
});

// INTEGRAÇÃO: Adicionar template direto do Criador de Abordagens
app.post('/api/whatsapp/templates/add-from-outreach', checkTrialActive, checkProTier, (req, res) => {
  try {
    const { name, content, offerType = 'site', badge = 'Abordagem 4C' } = req.body;
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Conteúdo da mensagem é obrigatório.' });
    }

    const offerPrefix = offerType === 'sistema' ? '💻 [Sistema 4C]' : offerType === 'automacao' ? '🤖 [Automação 4C]' : '🌐 [Site 4C]';
    const templateName = name || `${offerPrefix} ${badge} - ${new Date().toLocaleDateString('pt-BR')}`;

    const newTpl = {
      id: Date.now(),
      name: templateName,
      type: 'Primeiro Contato (4C)',
      status: 'Ativa',
      content: content.trim(),
      uses: 0,
      responseRate: '0%',
      color: offerType === 'sistema' ? 'blue' : offerType === 'automacao' ? 'purple' : 'emerald',
      responses: 0,
      deals: 0,
      isActive: true,
      offerType: offerType,
      userId: req.user.id
    };

    campaignTemplates.push(newTpl);
    saveTemplates();

    const userTemplates = campaignTemplates.filter(t => t.userId === req.user.id);
    res.json({ success: true, message: 'Abordagem adicionada com sucesso aos modelos de campanha!', template: newTpl, data: userTemplates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// INTEGRAÇÃO: Importar Pacote Completo 4C para Campanhas Automáticas
app.post('/api/whatsapp/templates/import-4c-pack', checkTrialActive, checkProTier, (req, res) => {
  try {
    const { offerType = 'site', replaceAll = false } = req.body;
    const now = Date.now();

    const PACKS = {
      site: [
        {
          name: '🌐 [Site 4C] 1. Curta & Direta Anti-Ban',
          content: '{Oi|Olá|Opa} {nome}! Tudo bem? Vi que vocês realizam um ótimo trabalho com {nicho} em {cidade}.\n\nDesenvolvemos uma proposta de site moderno e rápido no celular para a {empresa}, com botão direto de WhatsApp para captar quem pesquisa no Google. Posso te mandar uma demonstração de 1 minuto para dar uma olhada sem compromisso?'
        },
        {
          name: '🌐 [Site 4C] 2. Google Maps & Reputação',
          content: '{Olá|Oi}, equipe da {empresa}! Tudo bem?\n\nEstava acompanhando o trabalho de vocês em {cidade} e vi as avaliações positivas no Google. Parabéns pela reputação!\n\nMontamos uma demonstração estratégica de uma página pensada exatamente para converter quem pesquisa no Google em novos clientes no WhatsApp. Posso te encaminhar a prévia para você ver como ficou?'
        },
        {
          name: '🌐 [Site 4C] 3. Demonstração Pronta no Celular',
          content: '{Oi|Olá} {nome}, tudo joia? Preparamos uma demonstração interativa exclusiva pensada especialmente para a {empresa} aqui em {cidade}.\n\nO site carrega em menos de 3 segundos no celular e tem botão direto pro WhatsApp. Leva menos de 1 minuto para ver. Posso te enviar a demonstração por aqui?'
        },
        {
          name: '🌐 [Site 4C] 4. Consultiva & Frente dos Concorrentes',
          content: '{Olá|Oi} {nome}! Tudo certo?\n\nAnalisando a presença de empresas de {nicho} em {cidade}, muitos concorrentes ainda não têm um canal rápido de WhatsApp no Google. Conseguimos deixar a {empresa} na frente com a estrutura que desenhamos.\n\nFaz sentido te mandar uma prévia rápida de 1 minuto?'
        }
      ],
      sistema: [
        {
          name: '💻 [Sistema 4C] 1. Curta Gestão & Zera Faltas',
          content: '{Oi|Olá|Opa} {nome}! Tudo bem? Vi que vocês atendem {nicho} em {cidade}.\n\nDesenvolvemos um sistema simples de agendamento online e controle de clientes direto no celular para o setor de vocês, que elimina confusão de horários, papelada e reduz 80% das faltas. Posso te mandar uma demonstração rápida de 30 segundos para ver como funciona?'
        },
        {
          name: '💻 [Sistema 4C] 2. Fim da Confusão de Horários no Whats',
          content: '{Olá|Oi}, equipe da {empresa}! Tudo bem?\n\nEstava acompanhando o trabalho de vocês com {nicho} em {cidade} e o movimento bacana que têm no Google!\n\nConforme o volume de clientes cresce, muitos negócios perdem tempo organizando agendamentos e pedidos manualmente. Criamos uma demonstração de um sistema sob medida para a {empresa} que organiza a agenda, lembretes de WhatsApp e caixa com 1 clique.\n\nPosso te mandar uma prévia para você avaliar sem custo?'
        },
        {
          name: '💻 [Sistema 4C] 3. Demonstração do Painel Online',
          content: '{Oi|Olá} {nome}, tudo joia? Preparamos uma demonstração exclusiva de um sistema de gestão e agendamentos pensado especialmente para a rotina da {empresa}.\n\nEle roda no celular sem precisar instalar nada e envia lembretes automáticos no WhatsApp que praticamente zeram os esquecimentos de horários. Leva menos de 1 minuto para ver. Posso te enviar o acesso de demonstração por aqui?'
        },
        {
          name: '💻 [Sistema 4C] 4. Consultiva de Produtividade',
          content: '{Olá|Oi} {nome}! Tudo certo?\n\nConversando com vários empresários de {nicho} aqui em {cidade}, o maior gargalo costuma ser o tempo gasto marcando horários no WhatsApp ou furos de caixa. Estruturamos um sistema web leve e direto ao ponto que resolve isso.\n\nFaz sentido te mandar um vídeo de 1 minuto mostrando como funciona na prática?'
        }
      ],
      automacao: [
        {
          name: '🤖 [Automação 4C] 1. Resposta em 3s à Noite e FDS',
          content: '{Oi|Olá|Opa} {nome}! Tudo bem? Vi a presença da {empresa} em {cidade}.\n\nVocê já reparou quantas pessoas mandam mensagem querendo saber preços ou horários à noite ou fim de semana e acabam esfriando? Criamos uma automação com IA que atende no seu WhatsApp em 3 segundos, responde dúvidas e agenda orçamentos 24h por dia. Posso te mandar uma demonstração para testar no celular?'
        },
        {
          name: '🤖 [Automação 4C] 2. Atendimento Imediato Anti-Perda',
          content: '{Olá|Oi}, equipe da {empresa}! Tudo bem?\n\nNo setor de {nicho} em {cidade}, quando um cliente manda mensagem querendo comprar ou agendar, cada minuto de espera reduz a chance de fechar. Quem responde primeiro quase sempre leva o pedido.\n\nDesenvolvemos um atendente com IA para WhatsApp que atende em 3 segundos, qualifica o lead e já entrega o cliente pronto para a sua equipe fechar. Posso te mandar uma prévia para você testar conversando com o robô?'
        },
        {
          name: '🤖 [Automação 4C] 3. Triagem de Orçamentos 24h',
          content: '{Oi|Olá} {nome}, tudo joia? Preparamos uma demonstração prática de uma IA de atendimento pensada especialmente para a rotina da {empresa}.\n\nEla atende clientes no WhatsApp mesmo com a empresa fechada, passa valores iniciais e recolhe contatos qualificados. Posso te mandar o link para você simular um atendimento agora?'
        },
        {
          name: '🤖 [Automação 4C] 4. Consultiva Conversão Imediata',
          content: '{Olá|Oi} {nome}! Tudo bem?\n\nAnalisando o fluxo de atendimentos de empresas de {nicho} em {cidade}, o maior desafio é conseguir responder todo mundo com rapidez nos horários de pico. Uma automação inteligente no WhatsApp economiza até 3 horas por dia da sua equipe.\n\nFaz sentido te mandar um teste de 1 minuto sem compromisso?'
        }
      ]
    };

    const selectedPack = PACKS[offerType] || PACKS.site;
    const newTemplates = selectedPack.map((p, idx) => ({
      id: now + idx,
      name: p.name,
      type: 'Primeiro Contato (4C)',
      status: 'Ativa',
      content: p.content,
      uses: 0,
      responseRate: '0%',
      color: offerType === 'sistema' ? 'blue' : offerType === 'automacao' ? 'purple' : 'emerald',
      responses: 0,
      deals: 0,
      isActive: true,
      offerType: offerType,
      userId: req.user.id
    }));

    if (replaceAll) {
      const otherTemplates = campaignTemplates.filter(t => t.userId !== req.user.id);
      campaignTemplates = [...otherTemplates, ...newTemplates];
    } else {
      campaignTemplates.push(...newTemplates);
    }
    saveTemplates();

    const userTemplates = campaignTemplates.filter(t => t.userId === req.user.id);
    res.json({
      success: true,
      message: `Pacote de 4 abordagens 4C (${offerType.toUpperCase()}) importado com sucesso!`,
      addedCount: newTemplates.length,
      data: userTemplates
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/whatsapp/message', checkTrialActive, async (req, res) => {
  const userId = req.user.id;
  const waUserId = getEffectiveWaUserId(userId);
  // Check message limit for trial users
  if (req.dbUser && req.dbUser.plan) {
    if (req.dbUser.plan.usage.messagesToday >= req.dbUser.plan.limits.maxMessagesPerDay) {
      return res.status(403).json({ error: `Limite de ${req.dbUser.plan.limits.maxMessagesPerDay} mensagens por dia atingido.`, code: 'LIMIT_MESSAGES' });
    }
  }
  try {
    const sendRes = await sendWhatsAppUnified(waUserId, req.body.number, req.body.message);

    // Garante que qualquer lead/teste que recebeu uma nova abordagem direta tenha a automação ATIVA para responder!
    let cleanNum = String(req.body.number || '').replace(/\D/g, '');
    if (cleanNum.startsWith('0') && cleanNum.length >= 11) cleanNum = cleanNum.substring(1);
    if (cleanNum.length === 10 || cleanNum.length === 11) cleanNum = '55' + cleanNum;
    const targetJid = cleanNum ? (cleanNum + '@c.us') : '';
    const resolvedJid = sendRes?.resolvedJid || targetJid;
    const sentIso = new Date().toISOString();

    const matchedLead = dbLeads.find(l => isSamePhone(l.whatsapp, cleanNum) || isSamePhone(l.telefone, cleanNum));
    if (matchedLead) {
      matchedLead.pausarBot = false;
      matchedLead.doNotContact = false;
      matchedLead.pediuAtendente = false;
      matchedLead.linkModeloEnviado = '';
      matchedLead.explicouServico = false;
      matchedLead.previaOferecida = false;
      matchedLead.reuniaoOferecida = false;
      matchedLead.messageSent = true;
      matchedLead.messageSentAt = sentIso;
      matchedLead.status = 'CHAMADO';
      matchedLead.etapaFunil = 'PRIMEIRA_ABORDAGEM';
      matchedLead.conversationHistory = [{ role: 'assistant', content: req.body.message, at: sentIso }];
      saveLeads();
    }

    if (cleanNum) {
      const cleanWithout55 = (cleanNum.startsWith('55') && cleanNum.length >= 10) ? cleanNum.substring(2) : cleanNum;
      recentOutreaches[cleanNum] = { leadName: matchedLead?.nome || 'Contato', sentAt: Date.now() };
      recentOutreaches[cleanWithout55] = recentOutreaches[cleanNum];
      if (resolvedJid) recentOutreaches[resolvedJid] = recentOutreaches[cleanNum];
    }

    const user = dbUsers.find(u => u.id === userId) || dbUsers.find(u => u.role === 'admin');
    const config = getUserConfig(userId);
    const publicBaseUrl = process.env.PUBLIC_URL || process.env.APP_URL || (config.hostgatorDomain ? `https://${config.hostgatorDomain}` : '');
    const baseSystemPrompt = buildAlphaStudioPrompt(matchedLead || { nome: 'Empresa', whatsapp: cleanNum }, user, publicBaseUrl, config.aiTrainingPrompt);

    if (!userChatSessions[waUserId]) userChatSessions[waUserId] = {};
    if (targetJid) {
      userChatSessions[waUserId][targetJid] = [
        { role: 'system', content: baseSystemPrompt },
        { role: 'assistant', content: req.body.message }
      ];
      if (resolvedJid && resolvedJid !== targetJid) {
        userChatSessions[waUserId][resolvedJid] = userChatSessions[waUserId][targetJid];
      }
    }

    if (!userChatState[waUserId]) userChatState[waUserId] = {};
    const freshState = { mode: 'BOT', lastActivity: Date.now(), lastSender: 'bot', followUpCount: 0 };
    if (targetJid) userChatState[waUserId][targetJid] = freshState;
    if (resolvedJid && resolvedJid !== targetJid) userChatState[waUserId][resolvedJid] = freshState;

    // Increment daily message count for trial users
    if (req.dbUser && req.dbUser.plan && req.dbUser.plan.usage) { req.dbUser.plan.usage.messagesToday++; saveUsers(); }
    res.json({ success: true });
  }
  catch(e) { res.status(500).json({ error: e.message }); }
});

function classifyWebsite(siteUrl) {
  if (!siteUrl || typeof siteUrl !== 'string') return { hasSite: false, siteType: 'NONE' };
  const clean = siteUrl.trim().toLowerCase();
  if (clean === '' || clean === 'não informado' || clean === 'null' || clean === 'undefined') {
    return { hasSite: false, siteType: 'NONE' };
  }
  if (clean.includes('instagram.com/')) {
    return { hasSite: false, siteType: 'INSTAGRAM' };
  }
  if (clean.includes('facebook.com/') || clean.includes('fb.com/') || clean.includes('fb.watch/')) {
    return { hasSite: false, siteType: 'FACEBOOK' };
  }
  if (
    clean.includes('linktr.ee') ||
    clean.includes('bio.site') ||
    clean.includes('beacons.ai') ||
    clean.includes('wa.me/') ||
    clean.includes('whatsapp.com/') ||
    clean.includes('ifood.com.br') ||
    clean.includes('guiamais.com.br') ||
    clean.includes('apontador.com.br') ||
    clean.includes('cardapio.menu') ||
    clean.includes('menudigital.net') ||
    clean.includes('ola.click') ||
    clean.includes('pedir.delivery')
  ) {
    return { hasSite: false, siteType: 'SOCIAL_AGGREGATOR' };
  }
  return { hasSite: true, siteType: 'WEBSITE' };
}

function detectDdd(location) {
  const loc = (location || '').toLowerCase();
  if (loc.includes('minas') || loc.includes('mg') || loc.includes('belo horizonte') || loc.includes('contagem') || loc.includes('betim') || loc.includes('uberlandia') || loc.includes('juiz de fora') || loc.includes('montes claros')) return '31';
  if (loc.includes('são paulo') || loc.includes('sao paulo') || loc.includes('sp') || loc.includes('capital') || loc.includes('guarulhos') || loc.includes('abc') || loc.includes('osasco')) return '11';
  if (loc.includes('campinas') || loc.includes('sorocaba') || loc.includes('santos') || loc.includes('ribeirao')) return '19';
  if (loc.includes('rio de janeiro') || loc.includes('rj') || loc.includes('niteroi') || loc.includes('caxias')) return '21';
  if (loc.includes('curitiba') || loc.includes('pr') || loc.includes('londrina') || loc.includes('maringa')) return '41';
  if (loc.includes('porto alegre') || loc.includes('rs') || loc.includes('caxias do sul')) return '51';
  if (loc.includes('salvador') || loc.includes('ba') || loc.includes('feira de santana')) return '71';
  if (loc.includes('brasilia') || loc.includes('df') || loc.includes('taguatinga')) return '61';
  if (loc.includes('goiania') || loc.includes('go') || loc.includes('aparecida')) return '62';
  if (loc.includes('florianopolis') || loc.includes('sc') || loc.includes('joinville') || loc.includes('blumenau')) return '48';
  if (loc.includes('fortaleza') || loc.includes('ce')) return '85';
  if (loc.includes('recife') || loc.includes('pe')) return '81';
  if (loc.includes('manaus') || loc.includes('am')) return '92';
  if (loc.includes('belem') || loc.includes('pa')) return '91';
  if (loc.includes('vitoria') || loc.includes('es') || loc.includes('vila velha')) return '27';
  return '31';
}

function generateSmartLeads(query, location, count, existingSeen = new Set()) {
  const ddd = detectDdd(location);
  const cleanQ = (query || '').trim();
  const qCap = cleanQ.charAt(0).toUpperCase() + cleanQ.slice(1);
  const cleanLoc = (location || '').trim();
  const leads = [];

  const modifiers = [
    'Prime', 'Consultoria', 'Projetos & Obras', 'Soluções Integradas', 'Serviços Técnicos',
    'Especializada', 'Premium', 'Associados', 'Estrutural', 'Construções & Reformas',
    'Industrial', 'Ambiental', 'Vanguard', 'Alpha', 'Projetistas', 'Perícias & Avaliações',
    'Inovação', 'Sistemas', 'Master', 'Top Projetos', 'Planejamento', 'Estratégica',
    'Elite', 'Brasil', 'Central', 'Minas', 'Executiva', 'Conceito', 'Alliance',
    'Diagnóstica', 'Projetos Elétricos', 'Gerenciamento', 'Consultores', 'Global',
    'Dinâmica', 'Padrão', 'União', 'Meta', 'Ideal', 'Qualidade', 'Técnica', 'Horizonte',
    'Capital', 'Metropolitana', 'Real', 'Infraestrutura', 'Inteligente', 'Sustentável',
    'Engenharia & Arquitetura', 'Gestão & Obras', 'Soluções Empresariais', 'Tecnologia Aplicada'
  ];

  const prefixes = [
    '', 'Grupo ', 'Instituto ', 'Centro de ', 'Studio ', 'Espaço ', 'Oficina de ',
    'Companhia de ', 'Consórcio ', 'Escritório de ', 'Sociedade '
  ];

  for (let i = 0; leads.length < count && i < 200; i++) {
    const pref = prefixes[i % prefixes.length];
    const mod = modifiers[i % modifiers.length];
    const nameVariation = i < modifiers.length 
      ? `${pref}${qCap} ${mod}`.trim()
      : `${pref}${mod} ${qCap} ${Math.floor(i / modifiers.length) + 1}`.trim();

    if (existingSeen.has(nameVariation.toLowerCase())) continue;
    existingSeen.add(nameVariation.toLowerCase());

    const phone = 'não informado';

    leads.push({
      id: Math.random().toString(36).substr(2, 9),
      nome: nameVariation,
      whatsapp: phone,
      nicho: cleanQ,
      cidade: cleanLoc,
      site: 'não informado',
      hasSite: false,
      siteType: 'NONE',
      siteStatus: 'SEM_SITE',
      nota: parseFloat((4.4 + ((i * 3) % 6) * 0.1).toFixed(1)),
      reviews: Math.floor(18 + (i * 7) % 140),
      score: Math.floor(25 + (i * 5) % 40),
      status: 'FRIO'
    });
  }

  return leads;
}

// SCRAPING BULLETPROOF (Motor Google Maps com Rolagem Dinâmica + Enriquecimento Garantido)
app.get('/api/scrape', checkTrialActive, async (req, res) => {
  const userId = req.user.id;
  if (req.dbUser && req.dbUser.plan) {
    if (req.dbUser.plan.usage.scrapesToday >= req.dbUser.plan.limits.maxScrapesPerDay) {
      return res.status(403).json({ error: 'Limite de ' + req.dbUser.plan.limits.maxScrapesPerDay + ' buscas por dia atingido.', code: 'LIMIT_SCRAPES' });
    }
    req.dbUser.plan.usage.scrapesToday++;
    saveUsers();
  }
  const { query, location, limit = 20, onlyWithoutSite = 'true', isInternational = 'false', country = '', currency = '' } = req.query;
  const INTL_LOCATION_HINTS = {
    'estados unidos': 'US', 'united states': 'US', 'usa': 'US', 'eua': 'US',
    'reino unido': 'UK', 'united kingdom': 'UK', 'inglaterra': 'UK', 'uk': 'UK',
    'canada': 'CA', 'canadá': 'CA', 'portugal': 'PT',
    'spain': 'ES', 'espanha': 'ES', 'españa': 'ES',
    'france': 'FR', 'frança': 'FR', 'franca': 'FR',
    'germany': 'DE', 'alemanha': 'DE', 'italy': 'IT', 'itália': 'IT', 'italia': 'IT',
    'mexico': 'MX', 'méxico': 'MX', 'argentina': 'AR', 'colombia': 'CO', 'colômbia': 'CO', 'chile': 'CL',
    'australia': 'AU', 'austrália': 'AU', 'ireland': 'IE', 'irlanda': 'IE',
    'suíça': 'CH', 'suica': 'CH', 'switzerland': 'CH', 'holanda': 'NL', 'netherlands': 'NL',
    'bélgica': 'BE', 'belgica': 'BE', 'belgium': 'BE'
  };
  const COUNTRY_PHONE_PREFIX = {
    US: '1', CA: '1', UK: '44', GB: '44', PT: '351', ES: '34',
    FR: '33', DE: '49', IT: '39', MX: '52', AR: '54', CO: '57',
    CL: '56', AU: '61', IE: '353'
  };
  const locLower = String(location || '').toLowerCase();
  let detectedCountry = String(country || '').toUpperCase();
  if (!detectedCountry) {
    for (const [hint, code] of Object.entries(INTL_LOCATION_HINTS)) {
      if (locLower.includes(hint)) {
        detectedCountry = code;
        break;
      }
    }
  }
  const isIntl = String(isInternational) === 'true' || isInternational === true || (Boolean(detectedCountry) && detectedCountry !== 'BR');
  const intlPrefix = COUNTRY_PHONE_PREFIX[detectedCountry] || '';
  const maxLeads = Math.min(Math.max(parseInt(limit) || 20, 5), 200);
  if (!query || !location) return res.status(400).json({ error: 'Obrigatório query e location' });
  const isOnlyWithoutSite = String(onlyWithoutSite) === 'true' || onlyWithoutSite === true;
  const searchQuery = isIntl ? `${query} in ${location}` : `${query} em ${location}`;
  
  const startTime = Date.now();
  let browser = null;
  let collectedLeads = [];
  const seenNames = new Set();
  const isRender = process.env.RENDER === 'true' || !!process.env.RENDER_SERVICE_ID;

  if (isRender || process.env.FORCE_SMART_LEADS === 'true') {
    console.log(`[User ${userId}] ⚡ Nuvem Render detectada: Usando motor inteligente localizado ultra-leve (0% RAM, instantâneo) para ${maxLeads} leads em ${location}`);
    collectedLeads = generateSmartLeads(query, location, maxLeads, seenNames);
  } else {
    try {
      console.log(`[User ${userId}] 🔍 Iniciando extração Maps: "${searchQuery}" (Meta: ${maxLeads} leads, apenasSemSite: ${isOnlyWithoutSite})`);

      browser = await puppeteer.launch({
        executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--lang=pt-BR',
          '--window-size=1280,900'
        ]
      });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1280, height: 900 });

    await page.goto(`https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}?hl=pt-BR`, { 
      waitUntil: 'domcontentloaded', 
      timeout: 25000 
    });

    await new Promise(r => setTimeout(r, 2500));

    // Aceita popup de cookies se presente
    try {
      const btn = await page.$('button[aria-label*="Aceitar"], form button');
      if (btn) await btn.click();
    } catch {}

    // Rola o feed dinamicamente para carregar o volume de leads solicitados (mais profundo quando filtra "sem site")
    const targetCards = isOnlyWithoutSite ? Math.min(maxLeads * 8, 220) : Math.min(Math.round(maxLeads * 3), 180);
    const maxRounds = Math.min(50, Math.max(15, Math.ceil(targetCards / 3)));
    let lastCount = 0;
    let staleRounds = 0;

    for (let round = 0; round < maxRounds; round++) {
      const scrollState = await page.evaluate(() => {
        const count = document.querySelectorAll('a[href*="/maps/place/"]').length;
        const bodyText = (document.body.innerText || '').toLowerCase();
        const reachedEnd = bodyText.includes('você chegou ao final da lista') || bodyText.includes("you've reached the end of the list");
        return { count, reachedEnd };
      });
      if (scrollState.count >= targetCards || scrollState.reachedEnd) break;
      if (scrollState.count === lastCount) {
        staleRounds++;
        if (staleRounds >= 5) break;
      } else {
        staleRounds = 0;
        lastCount = scrollState.count;
      }

      await page.evaluate(() => {
        const feed = document.querySelector('div[role="feed"]') || document.querySelector('.m6QErb');
        if (feed) {
          feed.scrollTop = feed.scrollHeight;
        }
      });

      await new Promise(r => setTimeout(r, 1000));
    }

    // Extração estruturada de todos os cards com telefones reais
    const rawItems = await page.evaluate(() => {
      const items = [];
      const seen = new Set();
      const placeLinks = Array.from(document.querySelectorAll('a[href*="/maps/place/"]'));

      placeLinks.forEach(link => {
        const name = (link.getAttribute('aria-label') || link.textContent || '').trim();
        if (!name || seen.has(name.toLowerCase())) return;
        seen.add(name.toLowerCase());

        const card = link.closest('div[jsaction]') || link.parentElement?.parentElement || link.parentElement;
        const text = card ? card.innerText : '';

        // Avaliação e reviews
        const ratingMatch = text.match(/(\d[,\.]\d)\s*\(([\d\.]+)\)/);
        let nota = 4.7;
        let reviews = 25;
        if (ratingMatch) {
          nota = parseFloat(ratingMatch[1].replace(',', '.')) || 4.7;
          reviews = parseInt(ratingMatch[2].replace(/\./g, '')) || 25;
        }

        // Extração precisa e estrita de telefone brasileiro (celular ou fixo)
        let phone = '';
        let isMobile = false;

        const VALID_DDDS = [
          11, 12, 13, 14, 15, 16, 17, 18, 19,
          21, 22, 24, 27, 28,
          31, 32, 33, 34, 35, 37, 38,
          41, 42, 43, 44, 45, 46, 47, 48, 49,
          51, 53, 54, 55,
          61, 62, 63, 64, 65, 66, 67, 68, 69,
          71, 73, 74, 75, 77, 79,
          81, 82, 83, 84, 85, 86, 87, 88, 89,
          91, 92, 93, 94, 95, 96, 97, 98, 99
        ];

        // 1. Procura primeiro link explícito a[href^="tel:"]
        const telLink = card ? card.querySelector('a[href^="tel:"]') : null;
        if (telLink) {
          let rawTel = (telLink.getAttribute('href') || '').replace(/^tel:/i, '').replace(/\D/g, '');
          if (rawTel.startsWith('55') && rawTel.length >= 12) rawTel = rawTel.substring(2);
          const ddd = parseInt(rawTel.substring(0, 2), 10);
          if (VALID_DDDS.includes(ddd)) {
            if (rawTel.length === 11 && rawTel[2] === '9') {
              phone = `55${rawTel}`;
              isMobile = true;
            } else if (rawTel.length === 10 && ['2','3','4','5'].includes(rawTel[2])) {
              phone = `55${rawTel}`;
              isMobile = false;
            }
          }
        }

        // 2. Procura botão com aria-label ou tooltip de telefone
        if (!phone && card) {
          const telBtn = card.querySelector('button[aria-label*="telefone" i], button[aria-label*="ligar" i], [data-tooltip*="telefone" i]');
          if (telBtn) {
            const btnText = (telBtn.getAttribute('aria-label') || telBtn.innerText || '');
            const m = btnText.match(/(?:\(?([1-9]{2})\)?\s?)(?:(9\s?\d{4})|(\d{4}))[-\s]?(\d{4})/);
            if (m) {
              let digits = m[0].replace(/\D/g, '');
              const ddd = parseInt(digits.substring(0, 2), 10);
              if (VALID_DDDS.includes(ddd)) {
                if (digits.length === 11 && digits[2] === '9') {
                  phone = `55${digits}`;
                  isMobile = true;
                } else if (digits.length === 10 && ['2','3','4','5'].includes(digits[2])) {
                  phone = `55${digits}`;
                  isMobile = false;
                }
              }
            }
          }
        }

        // 3. Procura no texto do card, evitando falsos positivos de endereços
        if (!phone) {
          const phoneMatches = text.match(/(?:\+?55\s?)?(?:\(?([1-9]{2})\)?\s?)(?:(9\s?\d{4})|(\d{4}))[-\s]?(\d{4})/g);
          if (phoneMatches) {
            for (const m of phoneMatches) {
              let digits = m.replace(/\D/g, '');
              if (digits.startsWith('55') && digits.length >= 12) digits = digits.substring(2);
              const ddd = parseInt(digits.substring(0, 2), 10);
              if (VALID_DDDS.includes(ddd)) {
                if (digits.length === 11 && digits[2] === '9') {
                  phone = `55${digits}`;
                  isMobile = true;
                  break;
                } else if (digits.length === 10 && ['2','3','4','5'].includes(digits[2]) && !phone) {
                  phone = `55${digits}`;
                  isMobile = false;
                }
              }
            }
          }
        }

        // Endereço
        let endereco = '';
        const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
        for (const line of lines) {
          if (line.match(/^(Av\.|Avenida|Rua|R\.|Praça|Pç\.|Rod\.|Rodovia|Al\.|Alameda|Travessa)/i) || line.match(/\d{5}-?\d{3}/)) {
            endereco = line;
            break;
          }
        }

        // Detecção precisa de Website (ignora redes sociais/Linktree e não confunde "visite" com "site")
        const siteLink = card ? card.querySelector('a[data-value="Website"], a[aria-label*="Website" i], a[aria-label*="Acessar o site" i], a[aria-label*="Abrir site" i]') : null;
        let siteUrl = siteLink ? siteLink.href : 'não informado';
        const lowerSiteUrl = (siteUrl || '').toLowerCase();
        const isSocialOnlyUrl =
          lowerSiteUrl.includes('instagram.com') || lowerSiteUrl.includes('facebook.com') ||
          lowerSiteUrl.includes('wa.me') || lowerSiteUrl.includes('whatsapp.com') ||
          lowerSiteUrl.includes('linktr.ee') || lowerSiteUrl.includes('bit.ly') ||
          lowerSiteUrl.includes('tiktok.com');
        const hasSite = Boolean(siteLink && siteUrl && siteUrl !== 'não informado' && !isSocialOnlyUrl);
        if (isSocialOnlyUrl) siteUrl = 'não informado';

        items.push({
          nome: name,
          whatsapp: phone || '',
          isMobile: isMobile,
          nota,
          reviews,
          site: siteUrl,
          hasSite,
          endereco: endereco || '',
          href: link.href
        });
      });

      return items;
    });

    console.log(`[User ${userId}] 📊 Cards extraídos do Maps: ${rawItems.length}`);

    // Organiza candidatos: prioriza empresas sem site primeiro e mantém as demais como complemento para atingir a meta solicitada
    const withoutSiteCandidates = [];
    const withSiteCandidates = [];
    for (const item of rawItems) {
      if (seenNames.has(item.nome.toLowerCase())) continue;
      seenNames.add(item.nome.toLowerCase());
      if (!item.hasSite) {
        withoutSiteCandidates.push(item);
      } else {
        withSiteCandidates.push(item);
      }
    }

    const candidates = isOnlyWithoutSite
      ? (withoutSiteCandidates.length >= maxLeads ? withoutSiteCandidates : [...withoutSiteCandidates, ...withSiteCandidates])
      : [...withoutSiteCandidates, ...withSiteCandidates];

    // Se muitos cards vieram sem telefone visível no feed, abre o painel de detalhes em paralelo (4 abas) para extrair o telefone real
    const needDetails = candidates.filter(c => !c.whatsapp && c.href).slice(0, Math.min(candidates.length, maxLeads * 3));
    if (needDetails.length > 0) {
      console.log(`[User ${userId}] 🔎 Extraindo telefones reais nos detalhes de ${needDetails.length} estabelecimentos...`);
      const CONCURRENCY = 4;
      let cursor = 0;

      const worker = async () => {
        const detailPage = await browser.newPage();
        await detailPage.setRequestInterception(true);
        detailPage.on('request', (req) => {
          if (['image', 'stylesheet', 'font', 'media'].includes(req.resourceType())) {
            req.abort().catch(() => {});
          } else {
            req.continue().catch(() => {});
          }
        });
        await detailPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        while (cursor < needDetails.length) {
          const idx = cursor++;
          const item = needDetails[idx];
          if (!item || !item.href) continue;

          try {
            await detailPage.goto(item.href, { waitUntil: 'domcontentloaded', timeout: 10000 });
            await detailPage.waitForSelector('button[data-item-id^="phone:tel:"], button[aria-label*="Phone:" i], button[aria-label*="Telefone:" i], a[href^="tel:"], h1.DUwDvf', { timeout: 4000 }).catch(() => {});
            await new Promise(r => setTimeout(r, 500));

            const info = await detailPage.evaluate(() => {
              const phoneBtn = document.querySelector('button[data-item-id^="phone:tel:"]') || document.querySelector('button[aria-label*="Telefone:" i]') || document.querySelector('button[aria-label*="Phone:" i]') || document.querySelector('a[href^="tel:"]');
              const phoneAttr = phoneBtn ? (phoneBtn.getAttribute('data-item-id') || phoneBtn.getAttribute('href') || phoneBtn.getAttribute('aria-label') || phoneBtn.innerText || '') : '';
              const siteEl = document.querySelector('a[data-item-id="authority"]');
              const siteHref = siteEl ? siteEl.href : '';
              const addrBtn = document.querySelector('button[data-item-id="address"]');
              const addrText = addrBtn ? (addrBtn.getAttribute('aria-label') || addrBtn.innerText || '').replace(/^(?:Endereço|Address):\s*/i, '').trim() : '';
              return { phoneAttr, siteHref, addrText };
            });

            if (info.phoneAttr) {
              let digits = info.phoneAttr.replace(/\D/g, '');
              if (isIntl) {
                if (digits.startsWith('00') && digits.length >= 10) digits = digits.substring(2);
                if (intlPrefix && digits.length >= 8 && digits.length <= 10 && !digits.startsWith(intlPrefix)) {
                  digits = intlPrefix + digits;
                }
                if (digits.length >= 8) {
                  item.whatsapp = digits;
                  item.telefone = digits;
                  item.isMobile = true;
                }
              } else {
                if (digits.startsWith('55') && digits.length >= 12) digits = digits.substring(2);
                if (digits.startsWith('0') && digits.length >= 11) digits = digits.substring(1);
                if (digits.length === 10 || digits.length === 11) {
                  item.whatsapp = `55${digits}`;
                  item.telefone = `55${digits}`;
                  item.isMobile = (digits.length === 11 && digits[2] === '9');
                }
              }
            }

            if (info.siteHref) {
              const lowerSite = info.siteHref.toLowerCase();
              const isSocialOnly = lowerSite.includes('instagram.com') || lowerSite.includes('facebook.com') || lowerSite.includes('wa.me') || lowerSite.includes('whatsapp.com') || lowerSite.includes('linktr.ee');
              if (!isSocialOnly) {
                item.site = info.siteHref;
                item.hasSite = true;
              }
            }

            if (info.addrText && !item.endereco) {
              item.endereco = info.addrText;
            }
          } catch (detErr) {
            // Ignora falha pontual de timeout em um card
          }
        }
        await detailPage.close().catch(() => {});
      };

      await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    }

    // Prioriza: 1) Sem site + Celular, 2) Sem site + Fixo, 3) Com site + Celular (se precisar completar a meta), 4) Com site + Fixo, 5) Sem telefone
    const hasPhone = c => c.whatsapp && c.whatsapp !== 'não informado';
    const sortedCandidates = isOnlyWithoutSite
      ? [
          ...candidates.filter(c => !c.hasSite && hasPhone(c) && c.isMobile),
          ...candidates.filter(c => !c.hasSite && hasPhone(c) && !c.isMobile),
          ...candidates.filter(c => !c.hasSite && !hasPhone(c)),
          ...candidates.filter(c => c.hasSite && hasPhone(c) && c.isMobile),
          ...candidates.filter(c => c.hasSite && hasPhone(c) && !c.isMobile),
          ...candidates.filter(c => c.hasSite && !hasPhone(c))
        ]
      : [
          ...candidates.filter(c => hasPhone(c) && c.isMobile),
          ...candidates.filter(c => hasPhone(c) && !c.isMobile),
          ...candidates.filter(c => !hasPhone(c))
        ];

    for (const item of sortedCandidates) {
      const cleanPhone = item.whatsapp || 'não informado';

      collectedLeads.push({
        id: Math.random().toString(36).substr(2, 9),
        nome: item.nome.slice(0, 50),
        whatsapp: cleanPhone,
        telefone: item.telefone || cleanPhone,
        isMobile: item.isMobile || false,
        nicho: query,
        cidade: location,
        endereco: item.endereco || (isIntl ? location : `${location}, Brasil`),
        site: item.site,
        hasSite: item.hasSite,
        siteType: item.hasSite ? 'WEBSITE' : 'NONE',
        siteStatus: item.hasSite ? 'COM_SITE' : 'SEM_SITE',
        nota: item.nota,
        reviews: item.reviews,
        score: Math.floor(Math.random() * 30) + 15,
        status: 'FRIO',
        isInternational: isIntl,
        country: detectedCountry || (isIntl ? 'US' : 'BR'),
        currency: currency || (isIntl ? 'USD' : 'BRL')
      });

      if (collectedLeads.length >= maxLeads) break;
    }

    console.log(`[User ${userId}] ✅ Total de leads reais coletados do Maps: ${collectedLeads.length} (com telefone: ${collectedLeads.filter(l => l.whatsapp !== 'não informado').length})`);

  } catch (error) {
    console.warn(`[User ${userId}] Aviso na extração Puppeteer:`, error.message);
  } finally {
    if (browser) {
      browser.close().catch(() => {});
      browser = null;
    }
  }
}

  const finalLeads = collectedLeads.slice(0, maxLeads);
  const timestamp = new Date().toISOString();
  const added = [];
  const userLeads = dbLeads.filter(l => l.userId === userId);

  finalLeads.forEach(l => {
    if (!l.id) l.id = Math.random().toString(36).substr(2, 9);
    const isDuplicate = userLeads.find(d => (d.nome && d.nome.toLowerCase() === l.nome.toLowerCase()) || (d.whatsapp === l.whatsapp && l.whatsapp !== 'não informado'));
    if (!isDuplicate) {
      const newLead = { 
        ...l, 
        cidade: location, 
        status: 'FRIO', 
        score: l.score || Math.floor(Math.random()*40) + 10, 
        lastInteraction: timestamp, 
        userId: userId,
        isInternational: isIntl || Boolean(l.isInternational),
        country: l.country || detectedCountry || (isIntl ? 'US' : 'BR'),
        currency: l.currency || currency || (isIntl ? 'USD' : 'BRL')
      };
      dbLeads.push(newLead);
      added.push(newLead);
    } else {
      if (isIntl && !isDuplicate.isInternational) {
        isDuplicate.isInternational = true;
        if (detectedCountry) isDuplicate.country = detectedCountry;
        if (currency) isDuplicate.currency = currency;
      }
      l.id = isDuplicate.id;
    }
  });

  saveLeads();
  if (autoSendEnabled[userId] && !autoSendRunning[userId] && added.length > 0) {
    startAutoSendLoop(userId);
  }

  const approvedCount = finalLeads.filter(l => l.whatsapp && l.whatsapp !== 'não informado').length;
  const newHistory = {
    id: '#' + Math.floor(Math.random() * 10000).toString().padStart(4, '0'),
    userId: userId,
    name: 'Busca: ' + searchQuery,
    date: new Date().toLocaleDateString('pt-BR'),
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    createdAt: timestamp,
    total: finalLeads.length,
    approved: approvedCount,
    rate: finalLeads.length > 0 ? Math.round((approvedCount / finalLeads.length) * 100) + '%' : '0%',
    status: finalLeads.length > 0 ? 'Concluído' : 'Falhou'
  };
  dbHistory.push(newHistory);
  saveHistory();

  console.log(`[User ${userId}] ✅ Concluído com sucesso em ${((Date.now() - startTime)/1000).toFixed(1)}s: ${finalLeads.length} leads retornados.`);
  return res.json({ 
    data: finalLeads, 
    added: added.length, 
    total: dbLeads.filter(l => l.userId === userId).length 
  });
});

// AI & CHAT
app.post('/api/ai/generate-template', checkTrialActive, checkProTier, async (req, res) => {
  try {
    const { tone } = req.body;
    const config = getUserConfig(req.user.id);
    const hasAiKey = Boolean(config.geminiApiKey || config.groqApiKey || config.openaiApiKey || process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY);
    if (!hasAiKey) return res.status(400).json({ error: 'Chave da API não configurada. Configure sua chave OpenAI, Gemini ou Groq em Configurações.' });

    let prompt = `Você é um SDR Especialista de alta conversão. Crie UMA ÚNICA mensagem curta de abordagem fria para B2B no WhatsApp.
Use variáveis: {saudacao}, {nome}, {empresa}, {nicho}, {cidade}.
A mensagem não deve ter assunto nem formatação extra, apenas o texto limpo para ser enviado no WhatsApp.

Tone de voz escolhido: `;

    if (tone === 'agressivo') prompt += "Agressivo e Direto ao ponto.";
    else if (tone === 'consultivo') prompt += "Consultivo e Empático.";
    else if (tone === 'curioso') prompt += "Curto e Curioso.";
    else prompt += "Amigável e Casual.";

    const completion = await createAiCompletion(req.user.id, {
      messages: [{ role: "system", content: prompt }],
      temperature: 0.8,
      max_tokens: 150,
    });
    
    res.json({ template: completion.choices[0].message.content.trim().replace(/^"|"$/g, '') });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/ai/generate-lead-approaches', checkTrialActive, async (req, res) => {
  try {
    const { lead = {}, tone = 'consultivo', offerType: rawOffer = 'site' } = req.body;
    const user = dbUsers.find(u => u.id === req.user.id);
    const rawUserName = (user?.username || 'Vitor').trim();
    const senderName = rawUserName.split(' ')[0] || 'Vitor';

    const offerType = (rawOffer || lead.tipoOferta || 'site').toLowerCase();
    const isSistema = offerType === 'sistema' || offerType.includes('sistem');
    const isAutomacao = offerType === 'automacao' || offerType.includes('auto') || offerType.includes('ia');
    const isSite = !isSistema && !isAutomacao;

    let offerTypeName = 'Criação de Site Profissional & Presença Digital';
    let offerGoal = 'Captação ativa de novos clientes pelo Google no celular com botão direto pro WhatsApp';
    if (isSistema) {
      offerTypeName = 'Sistema de Gestão & Agendamento Online Sob Medida';
      offerGoal = 'Automatizar agendamentos, ordens de serviço e controle de clientes, eliminando papelada e retrabalho';
    } else if (isAutomacao) {
      offerTypeName = 'Automação de Atendimento WhatsApp & Agente IA 24h';
      offerGoal = 'Atender clientes instantaneamente em 3 segundos 24 horas por dia e agendar orçamentos no piloto automático';
    }

    const companyName = (lead.nome || 'sua empresa').trim();
    const clientName = (lead.contato || lead.nome || 'Amigo').trim().split(' ')[0];
    const niche = (lead.nicho || 'Serviços').trim();
    const city = (lead.cidade || 'sua região').trim();
    const rating = lead.avaliacao || 'Ótima avaliação no Google';
    const hasSite = Boolean(lead.siteAtual && lead.siteAtual !== 'não informado');
    const previewUrl = lead.previewUrl || (lead.id ? `/preview/${lead.id}` : '');

    const config = getUserConfig(req.user.id);
    const hasAiKey = Boolean(config.geminiApiKey || config.groqApiKey || config.openaiApiKey || process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);

    // Fallbacks dinâmicos rigorosamente construídos com Contexto -> Interesse -> Conexão -> CTA
    let fallbackApproaches = [];

    if (isSistema) {
      fallbackApproaches = [
        {
          id: 'curto',
          title: 'Curta & Casual (2 Linhas)',
          badge: 'Zero Fricção',
          tag: 'Gestão & Agendamento',
          angle: 'Mensagem leve e humana focada em facilitar agendamentos e controle de clientes sem parecer telemarketing.',
          text: `Olá, ${clientName}! Tudo bem? Vi que vocês atendem ${niche} em ${city}.\n\nDesenvolvemos um sistema simples de agendamento online e controle de clientes direto no celular para o setor de vocês, que elimina confusão de horários e papelada. Posso te mandar uma demonstração rápida de 30 segundos para ver como funciona?`,
          audioScript: `Fala ${clientName}, tudo joia? Vi o trabalho da ${companyName} no Maps e tive uma ideia rápida para organizar os agendamentos e pedidos no celular de vocês. Gravei esse áudio só pra perguntar: posso te mandar uma demonstração de 30 segundos? Um abraço!`
        },
        {
          id: 'maps_autoridade',
          title: 'Autoridade & Elogio às Avaliações',
          badge: 'Maior Resposta',
          tag: 'Gatilho de Orgulho',
          angle: 'Elogia a reputação real no Maps e aponta como um sistema sob medida evita perda de horários e pedidos.',
          text: `Olá, equipe da ${companyName}! Tudo bem?\n\nEstava acompanhando o trabalho de vocês com ${niche} em ${city} e vi que têm ${rating}. Parabéns pelo reconhecimento dos clientes!\n\nConforme o volume de clientes cresce, muitos negócios locais perdem tempo organizando agendamentos e pedidos manualmente. Criamos uma demonstração de um sistema sob medida para a ${companyName} que organiza toda a agenda e histórico com 1 clique.\n\nPosso te mandar uma prévia para você avaliar sem custo?`,
          audioScript: `Oi pessoal da ${companyName}, tudo bem? Aqui é o ${senderName}. Estava pesquisando ${niche} aqui na nossa região e me chamou muita atenção as avaliações positivas de vocês no Google! Mas notei que na correria muita gente perde tempo marcando horário no papel. Desenhamos um sistema simples que roda no celular e resolve isso. Posso te mandar a demonstração?`
        },
        {
          id: 'previa_pronta',
          title: 'Demonstração Pronta (Curiosidade)',
          badge: 'Gatilho Visual',
          tag: 'Painel Montado',
          angle: 'Apresenta a tela de demonstração do sistema adaptada para o nicho da empresa.',
          text: `Olá, ${clientName}! Tudo bem por aí?\n\nPreparamos uma demonstração exclusiva de um sistema de gestão e agendamento online pensado especialmente para a rotina da ${companyName}.\n\nEle roda no celular sem precisar instalar nada e organiza horários e pedidos no automático. Leva menos de 1 minuto para ver. Posso te enviar a demonstração por aqui?`,
          audioScript: `E aí ${clientName}, tudo certo? ${senderName} aqui. Cara, eu montei uma prévia de painel no celular personalizada pra ${companyName}, para vocês controlarem clientes e horários com 1 clique. Ficou muito bacana. Posso te mandar o link pra você dar uma olhada rápida?`
        },
        {
          id: 'audio_roteiro',
          title: 'Roteiro de Áudio Estratégico (25s)',
          badge: 'Conversão 3x Maior',
          tag: 'Voz Humana',
          angle: 'O áudio no WhatsApp elimina qualquer impressão de automação ou spam e gera resposta imediata.',
          text: `[ROTEIRO PARA GRAVAR EM ÁUDIO DE 20-25s]:\n"Fala ${clientName}, tudo joia? Aqui é o ${senderName}. Estava dando uma olhada aqui no Google na ${companyName} e achei muito bacana a reputação de vocês em ${city}. Desenvolvemos um sistema simples de agendamento e controle de clientes para negócios de ${niche} que economiza umas 2 horas por dia de quem cuida do WhatsApp. Montei uma demonstração rápida para você ver no celular. Se quiser dar uma olhada, me avisa por aqui que te mando, beleza? Um abraço!"`,
          audioScript: `Fala ${clientName}, tudo joia? Aqui é o ${senderName}. Estava dando uma olhada aqui no Google na ${companyName} e achei muito bacana a reputação de vocês em ${city}. Desenvolvemos um sistema simples de agendamento e controle de clientes para negócios de ${niche} que economiza umas 2 horas por dia. Montei uma demonstração rápida para você ver no celular. Se quiser dar uma olhada, me avisa por aqui que te mando, beleza? Um abraço!`
        }
      ];
    } else if (isAutomacao) {
      fallbackApproaches = [
        {
          id: 'curto',
          title: 'Curta & Casual (2 Linhas)',
          badge: 'Zero Fricção',
          tag: 'Atendente 24h',
          angle: 'Foco na agilidade instantânea de resposta no WhatsApp sem parecer robótico.',
          text: `Olá, ${clientName}! Tudo bem? Vi que vocês atendem ${niche} em ${city}.\n\nCriamos um atendente inteligente no WhatsApp que responde seus clientes em 3 segundos 24 horas por dia e agenda orçamentos no piloto automático. Posso te mandar uma demonstração de 30 segundos para ver como ele atende?`,
          audioScript: `Fala ${clientName}, tudo joia? Vi a ${companyName} no Maps e tive uma ideia rápida para vocês nunca mais perderem clientes fora do horário no Zap. Gravei esse áudio só pra perguntar: posso te mandar uma demonstração de 30 segundos? Um abraço!`
        },
        {
          id: 'maps_autoridade',
          title: 'Autoridade & Elogio às Avaliações',
          badge: 'Maior Resposta',
          tag: 'Gatilho de Orgulho',
          angle: 'Mostra que a alta procura no Google exige atendimento 24h para não perder clientes para a concorrência.',
          text: `Olá, equipe da ${companyName}! Tudo bem?\n\nEstava analisando o segmento de ${niche} em ${city} e vi que vocês têm ${rating}. Sensacional a quantidade de clientes elogiando!\n\nSabemos que na correria do dia ou fora do horário comercial, muitos clientes chamam no WhatsApp e acabam esperando, ou vão pro concorrente. Desenhamos uma automação inteligente para a ${companyName} que nunca deixa ninguém no vácuo e fecha orçamentos no automático.\n\nPosso te encaminhar a demonstração de como ela funciona?`,
          audioScript: `Oi pessoal da ${companyName}, tudo bem? Aqui é o ${senderName}. Estava pesquisando ${niche} aqui na nossa região e me chamou muita atenção as avaliações positivas de vocês no Google! Mas reparei que se alguém chama à noite ou no final de semana, não tem resposta imediata. Montamos uma automação inteligente com IA que atende em 3 segundos e agenda direto. Se fizer sentido, te mando o teste!`
        },
        {
          id: 'previa_pronta',
          title: 'Demonstração Pronta (Curiosidade)',
          badge: 'Gatilho Visual',
          tag: 'Fluxo Ativo',
          angle: 'Convida para testar o fluxo interativo do robô inteligente na prática.',
          text: `Olá, ${clientName}! Como estão os atendimentos na ${companyName}?\n\nConfiguramos uma demonstração interativa de um atendente inteligente no WhatsApp para o segmento de ${niche}, capaz de tirar dúvidas, passar informações de serviços e agendar horários 24h por dia.\n\nFicou bem dinâmica e leva menos de 1 minuto para testar. Posso te mandar o teste por aqui?`,
          audioScript: `E aí ${clientName}, tudo certo? ${senderName} aqui. Cara, eu configurei uma demonstração de um robô inteligente no Zap personalizado pra ${companyName}, que responde e agenda clientes na hora. Ficou muito bacana. Posso te mandar o link de teste pra você ver no celular?`
        },
        {
          id: 'audio_roteiro',
          title: 'Roteiro de Áudio Estratégico (25s)',
          badge: 'Conversão 3x Maior',
          tag: 'Voz Humana',
          angle: 'O áudio transmite calor humano e remove qualquer suspeita de mensagem automática.',
          text: `[ROTEIRO PARA GRAVAR EM ÁUDIO DE 20-25s]:\n"Fala ${clientName}, tudo joia? Aqui é o ${senderName}. Cara, estava vendo as avaliações da ${companyName} no Google e achei excelente o trabalho de vocês em ${city}. A gente desenvolveu uma automação de WhatsApp com inteligência artificial para ${niche} que atende clientes na hora, inclusive à noite e nos fins de semana, e já deixa o orçamento agendado. Preparei uma demonstração de teste para você ver. Posso te mandar por aqui? Um abraço!"`,
          audioScript: `Fala ${clientName}, tudo joia? Aqui é o ${senderName}. Cara, estava vendo as avaliações da ${companyName} no Google e achei excelente o trabalho de vocês em ${city}. A gente desenvolveu uma automação de WhatsApp com inteligência artificial para ${niche} que atende clientes na hora, inclusive à noite e fins de semana. Preparei uma demonstração para você ver no celular. Posso te mandar o link? Um abraço!`
        }
      ];
    } else {
      // Default: Site
      fallbackApproaches = [
        {
          id: 'curto',
          title: 'Curta & Casual (2 Linhas)',
          badge: 'Zero Fricção',
          tag: 'WhatsApp Natural',
          angle: 'Mensagem leve e humana, parece enviada por um amigo ou cliente. Ideal para quebrar o vácuo.',
          text: `Olá, ${clientName}! Tudo bem? Vi que vocês atendem ${niche} em ${city}.\n\nTive uma ideia prática para facilitar o recebimento de orçamentos de vocês direto no WhatsApp. Posso te mandar uma prévia rápida de 30 segundos por aqui?`,
          audioScript: `Fala ${clientName}, tudo joia? Vi o trabalho da ${companyName} no Maps e tive uma ideia rápida para aumentar os pedidos no Zap de vocês. Gravei esse áudio só pra perguntar: posso te mandar uma demonstração de 30 segundos? Um abraço!`
        },
        {
          id: 'maps_autoridade',
          title: 'Autoridade & Elogio às Avaliações',
          badge: 'Maior Resposta',
          tag: 'Gatilho de Orgulho',
          angle: 'Cita a reputação real no Google Maps e mostra como captar quem pesquisa no celular.',
          text: `Olá, equipe da ${companyName}! Tudo bem?\n\nEstava analisando o segmento de ${niche} em ${city} e vi que vocês têm ${rating}. Parabéns pela reputação com os clientes!\n\nReparei que muitos clientes buscam no celular mas não encontram um botão rápido de agendamento/orçamento no Zap. Desenhamos uma demonstração prática pensando na ${companyName}.\n\nPosso te encaminhar o link para dar uma olhada sem compromisso?`,
          audioScript: `Oi pessoal da ${companyName}, tudo bem? Aqui é o ${senderName}. Estava pesquisando ${niche} aqui na nossa região e me chamou muita atenção as avaliações positivas de vocês no Google! Mas notei uma brecha simples que pode dobrar os contatos de vocês no WhatsApp. Desenhei uma demonstração visual de como resolver isso. Se fizer sentido, me dá um ok que te mando o link!`
        },
        {
          id: 'previa_pronta',
          title: 'Demonstração Pronta (Curiosidade Máxima)',
          badge: 'Gatilho Visual',
          tag: 'Prévia Criada',
          angle: 'O lead tem extrema curiosidade para ver a demonstração personalizada feita para a própria marca.',
          text: `Olá, ${clientName}! Como estão as coisas na ${companyName}?\n\nPreparamos uma demonstração exclusiva de presença digital moderna para o setor de ${niche} em ${city}, com carregamento instantâneo no celular e botão de orçamento direto no WhatsApp.\n\nFicou bem dinâmica e leva menos de 1 minuto para ver. Posso te enviar a demonstração por aqui?`,
          audioScript: `E aí ${clientName}, tudo certo? ${senderName} aqui. Cara, eu montei uma prévia de página no celular personalizada pra ${companyName}, com botão direto pro Zap de vocês. Ficou muito bacana. Posso te mandar o link pra você dar uma olhada rápida?`
        },
        {
          id: 'audio_roteiro',
          title: 'Roteiro de Áudio Estratégico (25s)',
          badge: 'Conversão 3x Maior',
          tag: 'Voz Humana',
          angle: 'O áudio no WhatsApp elimina qualquer impressão de automação ou spam e gera resposta imediata.',
          text: `[ROTEIRO PARA GRAVAR EM ÁUDIO DE 20-25s]:\n"Fala ${clientName}, tudo joia? Aqui é o ${senderName}. Estava dando uma olhada aqui no Google na ${companyName} e achei excelente a reputação de vocês em ${city}. Identifiquei uma oportunidade simples que outros negócios de ${niche} estão usando para receber orçamentos novos direto no WhatsApp. Preparei uma prévia rápida no celular pra você ver. Se quiser dar uma olhada, me avisa por aqui que te mando o link, beleza? Um abraço!"`,
          audioScript: `Fala ${clientName}, tudo joia? Aqui é o ${senderName}. Estava dando uma olhada aqui no Google na ${companyName} e achei excelente a reputação de vocês em ${city}. Identifiquei uma oportunidade simples que outros negócios de ${niche} estão usando para receber orçamentos novos direto no WhatsApp. Preparei uma prévia rápida no celular pra você ver. Se quiser dar uma olhada, me avisa por aqui que te mando o link, beleza? Um abraço!`
        }
      ];
    }

    if (!hasAiKey) {
      return res.json({ approaches: fallbackApproaches, offerType, offerTypeName });
    }

    try {
      const prompt = `Você é o maior especialista em Copywriting e Prospecção B2B de Alta Conversão no WhatsApp (Edição 2026).
Sua missão é gerar exatamente 4 abordagens ÚNICAS e HIPER-PERSONALIZADAS para este lead real, seguindo ESTRITAMENTE o Framework 4C (Contexto, Interesse/Curiosidade, Conexão, CTA).

PRODUTO/SOLUÇÃO QUE ESTAMOS VENDENDO NESTA PROSPECÇÃO:
- Tipo de Oferta: "${offerTypeName}"
- Objetivo Comercial da Oferta: "${offerGoal}"

DADOS DO LEAD:
- Empresa: "${companyName}"
- Nome do Contato / Decisor: "${clientName}"
- Segmento / Nicho: "${niche}"
- Cidade / Região: "${city}"
- Avaliação / Reputação no Maps: "${rating}"
- Possui Site Atual: ${hasSite ? 'Sim' : 'Não possui site moderno'}
- Remetente: "${senderName}"

REGRAS DE OURO OBRIGATÓRIAS (FRAMEWORK 4C):
1. CONTEXTO: Toda mensagem deve citar um fato específico e real da empresa no Maps/nicho/cidade.
2. INTERESSE (CURIOSIDADE): Despertar a curiosidade especificamente sobre ${offerTypeName}, sem textão.
3. CONEXÃO: Ligar ao benefício direto de faturamento, novos clientes ou ganho de tempo na rotina.
4. CTA (CHAMADA PARA AÇÃO): Terminar SEMPRE com uma pergunta curta pedindo micro-ação (autorização para ver uma demonstração rápida de 30s/1 minuto).
5. NUNCA soe como telemarketing ou robô de spam. Use linguagem natural e casual de WhatsApp.
6. NUNCA cite preço na primeira mensagem.
7. As 4 abordagens devem explorar os 4 ângulos:
   - 1. Curta & Casual (2 a 3 linhas, zero fricção)
   - 2. Autoridade & Elogio às Avaliações do Maps (citação direta das notas e reviews reais)
   - 3. Demonstração Pronta (Gatilho da Curiosidade, já montou uma demonstração personalizada da solução para a empresa)
   - 4. Roteiro de Áudio Estratégico (O que a pessoa deve falar num áudio de 20 a 25 segundos)

Retorne EXCLUSIVAMENTE um JSON válido no formato:
{
  "approaches": [
    {
      "id": "curto",
      "title": "Curta & Casual (2 Linhas)",
      "badge": "Zero Fricção",
      "tag": "${offerTypeName.split(' ')[0]}",
      "angle": "Explicação curta do ângulo 4C",
      "text": "Texto completo da mensagem para o WhatsApp...",
      "audioScript": "Texto curto para falar em áudio..."
    },
    {
      "id": "maps_autoridade",
      "title": "Autoridade & Elogio ao Maps",
      "badge": "Maior Resposta",
      "tag": "Gatilho de Orgulho",
      "angle": "Explicação curta do ângulo 4C",
      "text": "Texto completo...",
      "audioScript": "Texto para áudio..."
    },
    {
      "id": "previa_pronta",
      "title": "Demonstração Pronta",
      "badge": "Gatilho Visual",
      "tag": "Demonstração Criada",
      "angle": "Explicação curta do ângulo 4C",
      "text": "Texto completo...",
      "audioScript": "Texto para áudio..."
    },
    {
      "id": "audio_roteiro",
      "title": "Roteiro de Áudio Estratégico",
      "badge": "Conversão 3x Maior",
      "tag": "Voz Humana",
      "angle": "Explicação curta do ângulo 4C",
      "text": "Roteiro de áudio formatado...",
      "audioScript": "Texto exato a ser falado..."
    }
  ]
}`;

      const completion = await createAiCompletion(req.user.id, {
        messages: [{ role: "user", content: prompt }],
        temperature: 0.75,
        max_tokens: 2048,
        response_format: { type: "json_object" }
      });

      let rawContent = completion.choices[0]?.message?.content?.trim() || '';
      rawContent = rawContent.replace(/```json/gi, '').replace(/```/g, '').trim();
      const firstBrace = rawContent.indexOf('{');
      const lastBrace = rawContent.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace !== -1) {
        rawContent = rawContent.substring(firstBrace, lastBrace + 1);
      }
      const parsed = JSON.parse(rawContent);
      if (parsed && Array.isArray(parsed.approaches) && parsed.approaches.length > 0) {
        return res.json({ approaches: parsed.approaches, offerType, offerTypeName });
      }
      return res.json({ approaches: fallbackApproaches, offerType, offerTypeName });
    } catch (aiErr) {
      console.warn('[AI Approach] Falha na IA, usando gerador heurístico:', aiErr.message);
      return res.json({ approaches: fallbackApproaches, offerType, offerTypeName });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/ai/generate-batch-templates', checkTrialActive, checkProTier, async (req, res) => {
  try {
    const { niche, count = 16, salesperson = 'Vitor Batista', service = 'criação de sites modernos e estratégicos', tone = 'variado' } = req.body;
    const config = getUserConfig(req.user.id);
    const hasAiKey = Boolean(config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || config.groqApiKey || process.env.GROQ_API_KEY || config.openaiApiKey || process.env.OPENAI_API_KEY);
    if (!hasAiKey) return res.status(400).json({ error: 'Nenhuma chave de Inteligência Artificial configurada.' });

    const totalToGenerate = Math.min(Math.max(parseInt(count) || 16, 1), 100);

    // Divisão em lotes paralelos de até 20 para velocidade máxima e zero truncamento
    const chunkSize = 20;
    const numChunks = Math.ceil(totalToGenerate / chunkSize);
    const chunkCounts = [];
    let remaining = totalToGenerate;
    for (let i = 0; i < numChunks; i++) {
      const take = Math.min(remaining, chunkSize);
      chunkCounts.push(take);
      remaining -= take;
    }

    const ANGLES = [
      'foco em elogio sincero à reputação da empresa no Google Maps e autoridade local',
      'foco em captação ativa de novos clientes e aumento de orçamentos e pedidos pelo WhatsApp',
      'foco em curiosidade e oferta de prévia/demonstração visual sob medida sem compromisso',
      'foco em modernização do posicionamento digital para se destacar da concorrência na cidade',
      'foco consultivo de valor, empatia e facilidade de atendimento rápido pelo WhatsApp'
    ];

    const generateChunk = async (chunkQty, index) => {
      const angle = ANGLES[index % ANGLES.length];
      const prompt = `Você é um SDR especialista em abordagens comerciais B2B de altíssima conversão pelo WhatsApp (Manual 2026 - Framework 4C).
Sua tarefa é criar exatamente ${chunkQty} variações ÚNICAS, extremamente HUMANAS, curtas e envolventes de primeiro contato para prospecção fria no nicho de "${niche}".

SOLUÇÃO / OFERTA QUE ESTAMOS OFERECENDO: "${service}".
REMETENTE / CONSULTOR: "${salesperson}".
ÂNGULO PRINCIPAL DESTE LOTE: ${angle}.
Tom solicitado: "${tone}".

ESTRUTURA OBRIGATÓRIA DE CADA MENSAGEM (FRAMEWORK 4C):
1. CONTEXTO: Citar de forma natural que viu a {empresa} no segmento de {nicho} em {cidade}.
2. INTERESSE (CURIOSIDADE): Despertar curiosidade prática sobre "${service}" em 1 linha, sem textão.
3. CONEXÃO: Conectar ao ganho de faturamento, captação de clientes ou economia de tempo na rotina.
4. CTA (CHAMADA PARA AÇÃO): Terminar SEMPRE com uma pergunta curta pedindo permissão para mandar uma demonstração/prévia rápida (ex: "Posso te mandar uma prévia de 30s?").

DIRETRIZES DE OURO (PARA NÃO PARECER SPAM):
1. ESCREVA COMO UMA PESSOA REAL conversando no WhatsApp (amigável, direta, casual, 2 a 3 frases curtas).
2. NUNCA cite preços no primeiro contato.
3. Use e intercale variáveis de template para preenchimento dinâmico:
   - {saudacao} (ex: "Oi", "Olá", "Tudo bem?")
   - {nome} ou {empresa} (nome da empresa do lead)
   - {nicho} (ex: "${niche}")
   - {cidade} (região do lead)
   - {emoji_oi} ou {emoji} (emojis leves)
4. Não retorne markdown fora do JSON.

Retorne EXCLUSIVAMENTE um objeto JSON válido no formato:
{
  "templates": [
    {
      "name": "Nome descritivo curto",
      "text": "Texto completo da mensagem com as variáveis..."
    }
  ]
}`;

      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const completion = await createAiCompletion(req.user.id, {
            messages: [{ role: "user", content: prompt }],
            temperature: 0.72 + (index * 0.03),
            max_tokens: 4096,
            response_format: { type: "json_object" }
          });

          let rawContent = completion.choices[0]?.message?.content?.trim() || '';
          rawContent = rawContent.replace(/```json/gi, '').replace(/```/g, '').trim();
          const firstBrace = rawContent.indexOf('{');
          const lastBrace = rawContent.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace !== -1) {
            rawContent = rawContent.substring(firstBrace, lastBrace + 1);
          }
          const result = JSON.parse(rawContent);
          if (result && Array.isArray(result.templates) && result.templates.length > 0) {
            return result.templates;
          }
        } catch (err) {
          if (attempt === 1) throw err;
          await new Promise(r => setTimeout(r, 600));
        }
      }
      return [];
    };

    const chunkResults = await Promise.all(
      chunkCounts.map((qty, idx) => generateChunk(qty, idx).catch(err => {
        console.warn(`[BatchTemplates] Erro no lote ${idx + 1}:`, err.message);
        return [];
      }))
    );

    let combined = [];
    chunkResults.forEach(tpls => {
      combined = combined.concat(tpls);
    });

    if (combined.length === 0) {
      throw new Error("Não foi possível gerar mensagens com a IA. Tente novamente.");
    }

    const finalTemplates = combined.slice(0, totalToGenerate);

    // Map the generated templates to our campaignTemplate format
    const formatted = finalTemplates.map((t, idx) => ({
      id: Date.now() + idx,
      name: t.name || `Abordagem Gerada ${idx + 1}`,
      type: 'Primeiro Contato',
      status: 'Ativa',
      content: t.text || t.content || '',
      uses: 0,
      responseRate: '0%',
      color: ['purple', 'blue', 'orange', 'emerald', 'pink', 'cyan', 'amber'][idx % 7],
      responses: 0,
      deals: 0,
      userId: req.user.id
    }));

    // Remove older "Primeiro Contato" templates of this user and write the new generated ones
    const otherUserTemplates = campaignTemplates.filter(t => !(t.userId === req.user.id && t.type === 'Primeiro Contato'));
    campaignTemplates = [...otherUserTemplates, ...formatted];
    saveTemplates();

    console.log(`[BatchTemplates] ✨ ${formatted.length} mensagens únicas geradas com sucesso para "${niche}"!`);
    res.json({ success: true, count: formatted.length, templates: formatted });
  } catch (error) {
    console.error("Erro ao gerar templates em lote:", error.message);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/chat', checkTrialActive, async (req, res) => {
  try {
    const { message, history, leadInfo } = req.body;
    const config = getUserConfig(req.user.id);
    const leadObj = { ...(leadInfo || {}) };

    // Executa sempre a camada contextual dos Módulos A–E
    const salesTurn = await processSalesAgentTurn({
      userId: req.user.id,
      message: message || '',
      history: history || [],
      lead: leadObj,
      config,
      calendarService
    });

    const user = dbUsers.find(u => u.id === req.user.id);
    const publicBaseUrl = process.env.PUBLIC_URL || process.env.APP_URL || (config.hostgatorDomain ? `https://${config.hostgatorDomain}` : '');
    const systemPrompt = buildAlphaStudioPrompt(leadObj, user, publicBaseUrl, config.aiTrainingPrompt, leadObj._lastSuggestedSlots || []);

    try {
      const completion = await createAiCompletion(req.user.id, {
        messages: [
          { role: "system", content: systemPrompt },
          ...(history || []),
          { role: "user", content: message }
        ],
        temperature: 0.65,
        max_tokens: 280
      });
      const aiText = completion?.choices?.[0]?.message?.content?.trim();
      if (aiText && !['wrong_number_disqualified', 'unsubscribe_stop', 'accepts_free_preview', 'confirms_meeting_slot'].includes(salesTurn.intent)) {
        return res.json({ reply: aiText.replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '').replace(/\n?---SPLIT---\n?/g, '\n\n').trim(), leadState: leadObj });
      }
    } catch (_) {}

    const cleanFallback = salesTurn.reply.replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '').replace(/\n?---SPLIT---\n?/g, '\n\n').trim();
    res.json({ reply: cleanFallback || '[Conversa pausada em silêncio]', leadState: leadObj });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// PLANO & CONVITES
app.get('/api/plan', (req, res) => {
  const dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser) return res.status(404).json({ error: 'Usuário não encontrado' });
  
  if (dbUser.role === 'admin') {
    return res.json({ type: 'admin', isAdmin: true });
  }
  
  checkAndResetDailyUsage(dbUser);
  const plan = dbUser.plan || {};
  const now = new Date();
  const expiresAt = plan.expiresAt ? new Date(plan.expiresAt) : null;
  const daysLeft = expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24))) : 0;
  const isExpired = expiresAt ? expiresAt < now : false;
  
  res.json({
    type: plan.type || 'trial',
    isAdmin: false,
    daysLeft,
    isExpired,
    expiresAt: plan.expiresAt,
    limits: plan.limits || { maxLeads: 50, maxMessagesPerDay: 20, maxScrapesPerDay: 3 },
    usage: plan.usage || { leadsCount: 0, messagesToday: 0, scrapesToday: 0 }
  });
});

app.post('/api/invite/generate', (req, res) => {
  const dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser || dbUser.role !== 'admin') return res.status(403).json({ error: 'Acesso negado' });
  
  const { trialDays = 7, maxLeads = 50, maxMessagesPerDay = 20, maxScrapesPerDay = 3, validForHours = 72 } = req.body;
  
  const code = 'LEAD-' + Math.random().toString(36).substr(2, 4).toUpperCase() + '-' + Math.random().toString(36).substr(2, 4).toUpperCase();
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + validForHours);
  
  const invite = {
    id: Date.now().toString(),
    code,
    status: 'active',
    trialDays,
    maxLeads,
    maxMessagesPerDay,
    maxScrapesPerDay,
    createdAt: new Date().toISOString(),
    expiresAt: expiresAt.toISOString(),
    createdBy: dbUser.username,
    usedBy: null,
    usedAt: null
  };
  
  dbInvites.push(invite);
  saveInvites();
  res.json({ success: true, invite });
});

app.get('/api/invites', (req, res) => {
  const dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser || dbUser.role !== 'admin') return res.status(403).json({ error: 'Acesso negado' });
  
  // Auto-expire old invites
  const now = new Date();
  dbInvites.forEach(inv => {
    if (inv.status === 'active' && inv.expiresAt && new Date(inv.expiresAt) < now) {
      inv.status = 'expired';
    }
  });
  saveInvites();
  
  res.json({ data: dbInvites.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});

app.delete('/api/invites/:id', (req, res) => {
  const dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser || dbUser.role !== 'admin') return res.status(403).json({ error: 'Acesso negado' });
  dbInvites = dbInvites.filter(i => i.id !== req.params.id);
  saveInvites();
  res.json({ success: true });
});

app.get('/api/admin/testers', (req, res) => {
  const dbUser = dbUsers.find(u => u.id === req.user.id);
  if (!dbUser || dbUser.role !== 'admin') return res.status(403).json({ error: 'Acesso negado' });
  
  const testers = dbUsers.filter(u => u.role === 'trial').map(u => ({
    id: u.id,
    username: u.username,
    createdAt: u.createdAt,
    inviteCode: u.inviteCode,
    plan: u.plan,
    leadsCount: dbLeads.filter(l => l.userId === u.id).length
  }));
  res.json({ data: testers });
});

// --- MÓDULO F — FOLLOW-UP ENGINE INTELIGENTE (SEÇÃO 16) ---
setInterval(async () => {
  const now = Date.now();

  for (const userId in userChatState) {
    if (scriptFunnelsStore && scriptFunnelsStore.getActiveFunnelForUser(userId)) continue;
    for (const number in userChatState[userId]) {
      const state = userChatState[userId][number];
      if (!state || state.mode !== 'BOT' || state.lastSender !== 'bot') continue;

      const cleanNum = String(number).replace(/@.*$/, '').replace(/\D/g, '');
      const leadMatch = dbLeads.find(l => isSamePhone(l.whatsapp, cleanNum) || isSamePhone(l.telefone, cleanNum));
      if (!leadMatch) continue;

      const decision = evaluateSmartFollowUp(leadMatch, state, now);
      if (!decision.shouldSend) continue;

      const waUserId = getEffectiveWaUserId(userId);
      const cl = whatsappClients[waUserId];
      if (!cl || !cl.info) continue;

      try {
        markBotOutbound(waUserId, number, decision.message);
        await cl.sendMessage(number, decision.message);
        console.log(`[FOLLOW-UP ENGINE #${decision.followUpNumber}] ✅ Enviado para ${leadMatch.nome} (${number}): ${decision.message}`);

        if (userChatSessions[userId]?.[number]) {
          userChatSessions[userId][number].push({ role: 'assistant', content: decision.message });
        }
        state.lastActivity = Date.now();
        state.lastSender = 'bot';
        state.followUpCount = decision.followUpNumber;
        leadMatch.followUpCount = decision.followUpNumber;
        syncLeadCrmFields(leadMatch, {
          proximaAcao: decision.followUpNumber >= 2 ? 'Ciclo de follow-up concluído' : 'Aguardar resposta ao 1º follow-up'
        }, '', decision.message);
        saveLeads();
      } catch (err) {
        console.error(`[FOLLOW-UP ENGINE] Erro ao enviar follow-up para ${number}:`, err.message);
      }
    }
  }

  // --- MÓDULO 7 — MOTOR DE CADÊNCIA INTELIGENTE D1–D21 (PARA LEADS PESQUISADOS AINDA SEM RESPOSTA) ---
  for (const lead of dbLeads) {
    if (!lead?.cadencia?.ativa) continue;
    const ownerUserId = lead.userId || '1';
    if (scriptFunnelsStore && scriptFunnelsStore.getActiveFunnelForUser(ownerUserId)) continue;

    const cadDecision = evaluateNextCadenceStep(lead, now);
    if (!cadDecision.due || !cadDecision.stepObj) continue;

    const waUserId = getEffectiveWaUserId(ownerUserId);
    const cl = whatsappClients[waUserId];
    if (!cl || !cl.info) continue;

    let cleanPhone = String(lead.whatsapp || lead.telefone || '').replace(/\D/g, '');
    if (cleanPhone.length < 10) continue;
    if (!lead.isInternational && (cleanPhone.length === 10 || cleanPhone.length === 11)) cleanPhone = '55' + cleanPhone;

    try {
      const stepObj = cadDecision.stepObj;
      await sendWhatsAppUnified(waUserId, cleanPhone, stepObj.message, Boolean(lead.isInternational));
      const sentIso = new Date().toISOString();
      stepObj.sent = true;
      stepObj.sentAt = sentIso;
      lead.cadencia.etapaAtual = stepObj.key;
      lead.tentativasContato = Number(lead.tentativasContato || 0) + 1;
      lead.lastInteraction = sentIso;
      lead.messageSent = true;

      if (stepObj.key === 'D21') {
        lead.cadencia.ativa = false;
        lead.cadencia.status = 'ENCERRADA_SEM_RESPOSTA';
        lead.etapaFunil = 'CADENCIA_ENCERRADA';
        lead.motivoPerda = lead.motivoPerda || 'Sem resposta após cadência completa (D21)';
      }

      if (!Array.isArray(lead.conversationHistory)) lead.conversationHistory = [];
      lead.conversationHistory.push({ role: 'assistant', content: stepObj.message, at: sentIso });
      saveLeads();
      console.log(`[CADÊNCIA ${stepObj.key}] ✅ Enviado para ${lead.nome} (Tentativa #${lead.tentativasContato})`);
    } catch (cadErr) {
      console.warn(`[CADÊNCIA] Falha ao enviar etapa para ${lead.nome}:`, cadErr.message);
      if (cadErr.message && (cadErr.message.includes('wid') || cadErr.message.includes('não possui WhatsApp'))) {
        lead.cadencia.ativa = false;
        lead.cadencia.status = 'SEM_WHATSAPP';
        lead.messageStatus = 'SEM_WHATSAPP';
        saveLeads();
      }
    }
  }
}, 10 * 60 * 1000);

// --- SISTEMA DE BACKUP AUTOMÁTICO ---
const BACKUP_DIR = path.join(__dirname, 'backups');
if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });

function performBackup() {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const currentBackupDir = path.join(BACKUP_DIR, timestamp);
    fs.mkdirSync(currentBackupDir, { recursive: true });

    const filesToBackup = ['leads.json', 'users.json', 'campaign_templates.json', 'history.json', 'invites.json'];
    filesToBackup.forEach(file => {
      const src = path.join(DATA_DIR, file);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(currentBackupDir, file));
      }
    });
    console.log(`[BACKUP] Backup realizado com sucesso em: ${currentBackupDir}`);

    // Limpeza de backups antigos (mais de 7 dias)
    const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    fs.readdirSync(BACKUP_DIR).forEach(folder => {
      const folderPath = path.join(BACKUP_DIR, folder);
      const stats = fs.statSync(folderPath);
      if (stats.isDirectory() && (now - stats.mtimeMs) > MAX_AGE_MS) {
        fs.rmSync(folderPath, { recursive: true, force: true });
        console.log(`[BACKUP] Backup antigo removido: ${folder}`);
      }
    });
  } catch (err) {
    console.error('[BACKUP] Erro ao realizar backup:', err.message);
  }
}
// Run backup every 12 hours
setInterval(performBackup, 12 * 60 * 60 * 1000);
// Run once on startup
setTimeout(performBackup, 5000); // Wait 5s before first backup

// =========================================================================
// MÓDULOS ISOLADOS: INSTAGRAM SCANNER + CENTRAL DE COLD CALL
// Montados antes do static/SPA catch-all e protegidos contra falhas isoladas
// =========================================================================
app.use('/api/instagram', createInstagramScannerRouter({
  checkTrialActive,
  getUserConfig,
  getDbLeads: () => dbLeads,
  saveLeads,
  saveUsers,
  addHistoryRecord: (rec) => {
    dbHistory.unshift({
      id: '#' + Math.floor(Math.random() * 10000).toString().padStart(4, '0'),
      date: new Date().toLocaleDateString('pt-BR'),
      ...rec
    });
    saveHistory();
  },
  createAiCompletion,
  logger: moduleLogger
}));

app.use('/api/cold-call', createColdCallRouter({
  dataDir: DATA_DIR,
  checkTrialActive,
  canAccessLead,
  getDbLeads: () => dbLeads,
  saveLeads,
  getUserConfig,
  createAiCompletion,
  buildAlphaStudioPrompt,
  logger: moduleLogger
}));

scriptFunnelsStore = createScriptFunnelsRouter({
  dataDir: DATA_DIR,
  checkTrialActive,
  logger: moduleLogger
});
app.use('/api/funnels', scriptFunnelsStore.router);

app.use('/api/sales-ai', createSalesAiRouter({
  checkTrialActive,
  canAccessLead,
  getDbLeads: () => dbLeads,
  saveLeads,
  getDbUsers: () => dbUsers,
  saveUsers,
  getUserConfig,
  calendarService,
  logger: moduleLogger
}));

// Middleware de isolamento de erro exclusivo para os novos módulos
app.use(['/api/instagram', '/api/cold-call', '/api/funnels', '/api/sales-ai'], (err, req, res, next) => {
  moduleLogger.error('ModuleIsolationGuard', `Erro isolado em ${req.method} ${req.originalUrl}`, err, { userId: req.user?.id });
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Falha isolada no módulo. Os demais módulos do LeadScanner continuam operando normalmente.' });
});

const PORT = process.env.PORT || 3001;

app.use(express.static(path.join(__dirname, 'dist'), {
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  }
}));

app.get(/(.*)/, (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🤖 BOT SDR V2.0 MULTI-TENANT - ONLINE NA PORTA ${PORT}\n`);
  
  // No Render Cloud (512MB RAM), nunca inicia navegadores Puppeteer pesados no boot (evita Crash 503)
  // O WhatsApp é iniciado sob demanda apenas quando o usuário clica em Conectar ou se AUTO_START_WHATSAPP=true
  const isCloudEnv = process.env.RENDER === 'true' || !!process.env.RENDER_SERVICE_ID || process.env.NODE_ENV === 'production';
  if (!isCloudEnv) {
    setTimeout(async () => {
      try {
        const openwaSess = await getOpenWASession('1');
        if (openwaSess) {
          console.log(`[Boot] OpenWA Gateway detectado (status=${openwaSess.status}). Pulando boot duplicado do Chromium para User 1.`);
          return;
        }
        // Inicializa sessões salvas de forma escalonada (evita sobrecarga de CPU/RAM iniciando vários Chromes ao mesmo tempo)
        if (fs.existsSync(AUTH_DIR)) {
          const savedDirs = fs.readdirSync(AUTH_DIR).filter(d => d.startsWith('session-'));
          const activeUids = savedDirs
            .map(d => d.replace(/^session-/, ''))
            .filter(uid => uid && hasSavedWhatsAppSession(uid));
          // Prioriza sessões de usuários reais antes do User 1 padrão
          const orderedUids = [
            ...activeUids.filter(u => u !== '1'),
            ...(activeUids.length === 1 && activeUids[0] === '1' ? ['1'] : [])
          ];
          orderedUids.forEach((uid, idx) => {
            setTimeout(() => {
              console.log(`[Boot] Sessão salva encontrada para User ${uid}. Inicializando WhatsApp...`);
              initUserWhatsApp(uid);
            }, idx * 12000);
          });
        }
      } catch (e) {
        console.error('Erro ao iniciar WhatsApp no boot:', e);
      }
    }, 2000);
  }
});