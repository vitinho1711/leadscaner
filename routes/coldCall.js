import express from 'express';
import fs from 'fs';
import path from 'path';
import { generateColdCallKitWithAi } from '../services/commercialAi.js';

export const COLD_CALL_STATUSES = [
  'Pendente',
  'Ligando',
  'Não Atendeu',
  'Responsável Encontrado',
  'Interessado',
  'Retornar Depois',
  'Reunião Agendada',
  'Sem Interesse',
  'Convertido'
];

export function createColdCallRouter(deps) {
  const router = express.Router();
  const {
    dataDir,
    checkTrialActive,
    canAccessLead,
    getDbLeads,
    saveLeads,
    getUserConfig,
    createAiCompletion,
    buildAlphaStudioPrompt,
    logger
  } = deps;

  const COLD_CALL_FILE = path.join(dataDir, 'cold_calls.json');
  let store = { campaigns: [], logs: [] };

  function loadStore() {
    try {
      if (fs.existsSync(COLD_CALL_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(COLD_CALL_FILE, 'utf-8'));
        store = {
          campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
          logs: Array.isArray(parsed.logs) ? parsed.logs : []
        };
      }
    } catch (err) {
      logger.error('ColdCall', 'Erro ao carregar cold_calls.json', err);
      store = { campaigns: [], logs: [] };
    }
  }

  function saveStore() {
    try {
      fs.writeFileSync(COLD_CALL_FILE, JSON.stringify(store, null, 2), 'utf-8');
    } catch (err) {
      logger.error('ColdCall', 'Erro ao salvar cold_calls.json', err);
    }
  }

  loadStore();

  function canAccessItem(req, item) {
    if (!item) return false;
    if (req.user?.role === 'admin') return true;
    return String(item.userId) === String(req.user.id);
  }

  function syncLeadMainStatus(lead, coldStatus) {
    if (coldStatus === 'Convertido') lead.status = 'FECHADO';
    else if (coldStatus === 'Reunião Agendada') {
      lead.status = 'NEGOCIANDO';
      lead.etapaFunil = 'REUNIAO_AGENDADA';
    } else if (coldStatus === 'Interessado' || coldStatus === 'Responsável Encontrado') {
      if (!['FECHADO', 'VENDIDO', 'CONVERTIDO'].includes((lead.status || '').toUpperCase())) {
        lead.status = 'QUENTE';
      }
    } else if (coldStatus === 'Sem Interesse') {
      lead.status = 'PERDIDO';
      lead.etapaFunil = 'SEM_INTERESSE';
      lead.doNotContact = true;
      lead.doNotContactReason = 'Marcado como Sem Interesse na Central de Cold Call';
    } else if (coldStatus === 'Não Atendeu' || coldStatus === 'Retornar Depois') {
      if (!lead.status || lead.status === 'NOVO' || lead.status === 'FRIO') {
        lead.status = 'CHAMADO';
      }
    }
  }

  // 1. Visão geral: campanhas, estatísticas, agenda de retornos/reuniões e histórico recente
  router.get('/overview', checkTrialActive, (req, res) => {
    try {
      const userCampaigns = store.campaigns.filter(c => canAccessItem(req, c));
      const userLogs = store.logs.filter(l => canAccessItem(req, l));
      const dbLeads = getDbLeads().filter(l => canAccessLead(req, l));

      const stats = {
        totalCalls: userLogs.length,
        answeredDecisionMaker: userLogs.filter(l => ['Responsável Encontrado', 'Interessado', 'Reunião Agendada', 'Convertido'].includes(l.status)).length,
        interested: dbLeads.filter(l => l.coldCallStatus === 'Interessado').length,
        callbacksScheduled: dbLeads.filter(l => l.coldCallStatus === 'Retornar Depois' && l.nextFollowUpAt).length,
        meetingsScheduled: dbLeads.filter(l => l.coldCallStatus === 'Reunião Agendada').length,
        converted: dbLeads.filter(l => l.coldCallStatus === 'Convertido').length,
        blockedOptOut: dbLeads.filter(l => l.doNotContact).length
      };

      const upcomingSchedule = dbLeads
        .filter(l => !l.doNotContact && (l.nextFollowUpAt || l.meetingScheduledAt))
        .map(l => ({
          leadId: l.id,
          nome: l.nome,
          nicho: l.nicho,
          cidade: l.cidade,
          telefone: l.telefone || l.whatsapp,
          coldCallStatus: l.coldCallStatus || 'Pendente',
          type: l.meetingScheduledAt ? 'Reunião Agendada' : 'Retorno Agendado',
          scheduledAt: l.meetingScheduledAt || l.nextFollowUpAt,
          notes: l.lastCallNotes || ''
        }))
        .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));

      res.json({
        success: true,
        statuses: COLD_CALL_STATUSES,
        stats,
        campaigns: userCampaigns,
        upcomingSchedule,
        recentLogs: userLogs.slice(0, 100)
      });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao carregar overview de Cold Call', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao carregar Central de Cold Call.' });
    }
  });

  // 2. Criar campanha de ligações
  router.post('/campaigns', checkTrialActive, (req, res) => {
    try {
      const { name = '', leadIds = [], niche = '', city = '' } = req.body || {};
      const cleanName = String(name).trim() || `Campanha Cold Call ${new Date().toLocaleDateString('pt-BR')}`;
      if (!Array.isArray(leadIds) || leadIds.length === 0) {
        return res.status(400).json({ error: 'Selecione pelo menos um lead para criar a campanha de ligações.' });
      }

      const dbLeads = getDbLeads();
      const validIds = [];
      let blockedSkipped = 0;

      for (const id of leadIds) {
        const lead = dbLeads.find(l => String(l.id) === String(id));
        if (!lead || !canAccessLead(req, lead)) continue;
        if (lead.doNotContact) {
          blockedSkipped++;
          continue;
        }
        validIds.push(lead.id);
        if (!lead.coldCallStatus) lead.coldCallStatus = 'Pendente';
      }

      if (validIds.length === 0) {
        return res.status(400).json({
          error: blockedSkipped > 0
            ? 'Todos os leads selecionados estão bloqueados (Opt-out / Sem Interesse).'
            : 'Nenhum lead válido encontrado para a campanha.'
        });
      }

      const campaign = {
        id: 'cc_' + Math.random().toString(36).substr(2, 9),
        userId: req.user.id,
        name: cleanName,
        niche: String(niche || ''),
        city: String(city || ''),
        leadIds: Array.from(new Set(validIds)),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      store.campaigns.unshift(campaign);
      saveStore();
      saveLeads();

      res.json({ success: true, campaign, blockedSkipped });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao criar campanha de Cold Call', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao criar campanha de ligações.' });
    }
  });

  // 3. Excluir campanha de ligações
  router.delete('/campaigns/:id', checkTrialActive, (req, res) => {
    try {
      const idx = store.campaigns.findIndex(c => c.id === req.params.id && canAccessItem(req, c));
      if (idx < 0) return res.status(404).json({ error: 'Campanha não encontrada.' });
      store.campaigns.splice(idx, 1);
      saveStore();
      res.json({ success: true });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao excluir campanha', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao excluir campanha.' });
    }
  });

  // 4. Gerar Script, Perguntas de Diagnóstico e Objeções via ALPHA VORTEX
  router.post('/script/:leadId', checkTrialActive, async (req, res) => {
    try {
      const dbLeads = getDbLeads();
      const lead = dbLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead || !canAccessLead(req, lead)) {
        return res.status(404).json({ error: 'Lead não encontrado.' });
      }

      const { refresh = false, salesperson = '' } = req.body || {};
      if (lead.coldCallScriptKit && !refresh) {
        return res.json({ success: true, kit: lead.coldCallScriptKit, cached: true });
      }

      const sellerName = String(salesperson || req.user?.username || 'Vitor').trim();
      const kit = await generateColdCallKitWithAi(req.user.id, lead, sellerName, {
        createAiCompletion,
        buildAlphaStudioPrompt,
        getUserConfig,
        logger
      });

      lead.coldCallScriptKit = { ...kit, generatedAt: new Date().toISOString() };
      saveLeads();

      res.json({ success: true, kit: lead.coldCallScriptKit, cached: false });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao gerar script ALPHA VORTEX', err, { userId: req.user?.id, leadId: req.params.leadId });
      res.status(500).json({ error: 'Erro ao gerar script de Cold Call.' });
    }
  });

  // 5. Iniciar ligação (valida opt-out + frequência + tel: / Webhook VoIP opcional)
  router.post('/dial/:leadId', checkTrialActive, async (req, res) => {
    try {
      const dbLeads = getDbLeads();
      const lead = dbLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead || !canAccessLead(req, lead)) {
        return res.status(404).json({ error: 'Lead não encontrado.' });
      }

      if (lead.doNotContact) {
        return res.status(403).json({
          error: 'Contato bloqueado (opt-out / Sem Interesse). Desbloqueie manualmente apenas com consentimento.',
          code: 'DO_NOT_CONTACT'
        });
      }

      const rawPhone = (lead.telefone && lead.telefone !== 'não informado') ? lead.telefone : lead.whatsapp;
      const digits = String(rawPhone || '').replace(/\D/g, '');
      if (digits.length < 8) {
        return res.status(400).json({ error: 'Este lead não possui telefone válido cadastrado para ligação.' });
      }

      // Controle de frequência: avisa se houve tentativa nas últimas 12 horas (a menos que force=true)
      const COOLDOWN_MS = 12 * 60 * 60 * 1000;
      const force = Boolean(req.body?.force);
      if (!force && lead.lastCallAt && (Date.now() - new Date(lead.lastCallAt).getTime()) < COOLDOWN_MS) {
        return res.status(409).json({
          error: 'Controle de frequência: este contato já recebeu uma tentativa de ligação nas últimas 12 horas.',
          code: 'FREQUENCY_LIMIT',
          lastCallAt: lead.lastCallAt
        });
      }

      lead.coldCallStatus = 'Ligando';
      lead.lastCallAt = new Date().toISOString();
      lead.canalProspeccao = lead.canalProspeccao === 'whatsapp' ? 'multicanal' : (lead.canalProspeccao || 'cold_call');
      saveLeads();

      const dialNumber = digits.startsWith('55') && digits.length >= 12 ? `+${digits}` : `+${digits}`;
      const telUri = `tel:${dialNumber}`;

      // Integração opcional com telefonia VoIP via Webhook configurado em Configurações
      const config = getUserConfig(req.user.id);
      let voipTriggered = false;
      if (config.coldCallWebhookUrl && /^https?:\/\//i.test(config.coldCallWebhookUrl)) {
        try {
          const wRes = await fetch(config.coldCallWebhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'cold_call_dial',
              userId: req.user.id,
              leadId: lead.id,
              company: lead.nome,
              phone: dialNumber
            }),
            signal: AbortSignal.timeout(6000)
          });
          voipTriggered = wRes.ok;
        } catch (wErr) {
          logger.warn('ColdCall', `Webhook de telefonia falhou: ${wErr.message}`, { userId: req.user.id });
        }
      }

      res.json({
        success: true,
        dialNumber,
        telUri,
        voipTriggered,
        leadStatus: lead.coldCallStatus
      });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao iniciar ligação', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao iniciar ligação.' });
    }
  });

  // 6. Registrar resultado da ligação, observações, retorno ou reunião agendada
  router.post('/log', checkTrialActive, (req, res) => {
    try {
      const {
        leadId,
        campaignId = null,
        status = 'Pendente',
        notes = '',
        decisionMakerName = '',
        callbackAt = null,
        meetingAt = null,
        durationSeconds = 0,
        doNotContact = false
      } = req.body || {};

      if (!COLD_CALL_STATUSES.includes(status)) {
        return res.status(400).json({ error: `Status inválido. Use um de: ${COLD_CALL_STATUSES.join(', ')}` });
      }

      const dbLeads = getDbLeads();
      const lead = dbLeads.find(l => String(l.id) === String(leadId));
      if (!lead || !canAccessLead(req, lead)) {
        return res.status(404).json({ error: 'Lead não encontrado.' });
      }

      const now = new Date().toISOString();
      const entry = {
        id: 'call_' + Math.random().toString(36).substr(2, 9),
        userId: req.user.id,
        leadId: lead.id,
        leadName: lead.nome,
        leadPhone: lead.telefone || lead.whatsapp || 'não informado',
        campaignId,
        status,
        notes: String(notes || '').trim(),
        decisionMakerName: String(decisionMakerName || '').trim(),
        callbackAt: callbackAt || null,
        meetingAt: meetingAt || null,
        durationSeconds: Math.max(0, parseInt(durationSeconds, 10) || 0),
        createdAt: now
      };

      store.logs.unshift(entry);
      if (store.logs.length > 5000) store.logs = store.logs.slice(0, 5000);

      lead.coldCallStatus = status;
      lead.lastCallAt = now;
      lead.lastCallNotes = entry.notes;
      lead.lastInteraction = now;
      lead.callCount = (Number(lead.callCount) || 0) + 1;
      if (entry.decisionMakerName) lead.contato = entry.decisionMakerName;
      if (callbackAt) lead.nextFollowUpAt = callbackAt;
      if (meetingAt) lead.meetingScheduledAt = meetingAt;
      if (doNotContact) {
        lead.doNotContact = true;
        lead.doNotContactReason = entry.notes || 'Solicitou não receber novos contatos';
      }
      syncLeadMainStatus(lead, status);

      saveStore();
      saveLeads();

      res.json({ success: true, log: entry, lead });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao registrar resultado da ligação', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao salvar resultado da ligação.' });
    }
  });

  // 7. Histórico completo de ligações de um lead específico
  router.get('/history/:leadId', checkTrialActive, (req, res) => {
    try {
      const dbLeads = getDbLeads();
      const lead = dbLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead || !canAccessLead(req, lead)) {
        return res.status(404).json({ error: 'Lead não encontrado.' });
      }
      const logs = store.logs.filter(l => String(l.leadId) === String(lead.id) && canAccessItem(req, l));
      res.json({ success: true, count: logs.length, data: logs });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao buscar histórico do lead', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao consultar histórico de ligações.' });
    }
  });

  // 8. Controle explícito de Opt-out / Bloqueio de contato
  router.put('/opt-out/:leadId', checkTrialActive, (req, res) => {
    try {
      const dbLeads = getDbLeads();
      const lead = dbLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead || !canAccessLead(req, lead)) {
        return res.status(404).json({ error: 'Lead não encontrado.' });
      }
      const blocked = Boolean(req.body?.doNotContact);
      lead.doNotContact = blocked;
      lead.doNotContactReason = blocked ? String(req.body?.reason || 'Bloqueado pelo operador (Opt-out)') : '';
      if (blocked) lead.coldCallStatus = 'Sem Interesse';
      saveLeads();
      res.json({ success: true, doNotContact: lead.doNotContact, lead });
    } catch (err) {
      logger.error('ColdCall', 'Erro ao atualizar opt-out', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao atualizar bloqueio de contato.' });
    }
  });

  return router;
}
