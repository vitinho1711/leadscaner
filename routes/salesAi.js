/**
 * routes/salesAi.js
 * Rotas do Painel Administrativo ALPHA VORTEX SALES AI + PROSPECT RESEARCH & PERSONALIZED OUTREACH
 * Cobre Módulos A–G (Atendimento Contextual) e Módulos 1–11 (Pesquisa Prévia, Estratégias A–H, Score 0–100, Cadência D1–D21 e Aprendizado).
 */

import express from 'express';
import {
  analyzeLeadIntelligence,
  calculateLeadQualification,
  syncLeadCrmFields,
  processSalesAgentTurn,
  buildPersonalizedInitialOutreach,
  generateExpertNegotiationAnalysis,
  generateAlphaCloserPlaybook
} from '../services/alphaVortex/salesAgentEngine.js';
import {
  OUTREACH_STRATEGIES,
  prepareResearchedLeadOutreach,
  evaluateOutreachQuality,
  buildProspectCadencePlan,
  computeOutreachLearningAnalytics
} from '../services/alphaVortex/prospectResearchEngine.js';

export function createSalesAiRouter({
  checkTrialActive,
  canAccessLead,
  getDbLeads,
  saveLeads,
  getDbUsers,
  saveUsers,
  getUserConfig,
  calendarService,
  logger
}) {
  const router = express.Router();

  function getAccessibleLeads(req) {
    const all = getDbLeads() || [];
    if (req.user?.role === 'admin') return all;
    return all.filter(l => String(l.userId) === String(req.user?.id) || !l.userId);
  }

  // 1. PAINEL DE CONTROLE — MÉTRICAS + LISTA DE LEADS COM SCORE DE QUALIFICAÇÃO E SCORE DE ABORDAGEM
  router.get('/dashboard', checkTrialActive, (req, res) => {
    try {
      const leads = getAccessibleLeads(req);

      const approached = leads.filter(l =>
        l.messageSent ||
        l.contactedAt ||
        (l.tentativasContato || 0) > 0 ||
        (l.status && !['NOVO', 'FRIO'].includes(String(l.status).toUpperCase())) ||
        (Array.isArray(l.conversationHistory) && l.conversationHistory.length > 0)
      );

      const responded = leads.filter(l =>
        Boolean(l.ultimaMensagemCliente) ||
        ['RESPONDIDO', 'NEGOCIANDO', 'QUENTE', 'FECHADO', 'VENDIDO', 'CONVERTIDO', 'PERDIDO'].includes(String(l.status || '').toUpperCase()) ||
        (Array.isArray(l.conversationHistory) && l.conversationHistory.some(m => m.role === 'user'))
      );

      const enriched = leads.map(l => {
        const qual = typeof l.pontuacao === 'number'
          ? { pontuacao: l.pontuacao, temperatura: l.temperatura || calculateLeadQualification(l).temperatura, breakdown: l.qualificacaoDetalhes || calculateLeadQualification(l).breakdown }
          : calculateLeadQualification(l);
        return {
          id: l.id,
          nome: l.nome || 'Empresa',
          nomeContato: l.nomeContato || l.contato || '',
          telefone: l.whatsapp || l.telefone || '',
          segmento: l.nicho || 'Não informado',
          cidade: l.cidade || 'Não informada',
          responsavelDecisao: l.responsavelDecisao || (l.responsavelIdentificado ? 'Confirmado' : 'Em identificação'),
          cargoResponsavel: l.cargoResponsavel || '',
          origem: l.origem || 'google_maps',
          presencaDigital: l.presencaDigital || (l.hasSite ? 'Possui site' : 'Sem site próprio'),
          site: l.site || 'não informado',
          necessidadeIdentificada: l.necessidadeIdentificada || '',
          principalDor: l.principalDor || '',
          solucaoInteresse: l.solucaoInteresse || '',
          oportunidadeIdentificada: l.oportunidadeIdentificada || l.diagnosticoOportunidades?.oportunidadePrincipal?.titulo || '',
          estrategiaAbordagem: l.estrategiaAbordagem || null,
          qualidadeAbordagem: l.qualidadeAbordagem || null,
          abordagemAprovadaHumano: Boolean(l.abordagemAprovadaHumano),
          pesquisadoEm: l.pesquisadoEm || null,
          tentativasContato: Number(l.tentativasContato || 0),
          cadenciaStatus: l.cadencia?.status || null,
          cadenciaEtapaAtual: l.cadencia?.etapaAtual || null,
          cadenciaAtiva: Boolean(l.cadencia?.ativa),
          ofertaValor: l.ofertaValor || null,
          personalizedMessage: l.personalizedMessage || '',
          objecoesApresentadas: Array.isArray(l.objecoesApresentadas) ? l.objecoesApresentadas : [],
          ultimaMensagemCliente: l.ultimaMensagemCliente || '',
          etapaFunil: l.etapaFunil || (l.messageSent ? 'PRIMEIRA_ABORDAGEM' : 'NOVO_LEAD'),
          pontuacao: qual.pontuacao,
          temperatura: qual.temperatura,
          qualificacaoDetalhes: qual.breakdown,
          previaSolicitada: Boolean(l.previaSolicitada),
          previaEntregue: Boolean(l.previaEntregue || l.siteStatus === 'SITE_GERADO' || l.siteStatus === 'PDF_GERADO'),
          reuniaoSolicitada: Boolean(l.reuniaoSolicitada || l.reuniaoAgendada),
          reuniaoAgendada: Boolean(l.reuniaoAgendada),
          dataReuniao: l.dataReuniao || null,
          statusAtendimento: l.statusAtendimento || (l.pausarBot ? 'Pausado / Humano' : 'IA Ativa'),
          proximaAcao: l.proximaAcao || 'Pesquisar e abordar lead',
          resumoConversa: l.resumoConversa || '',
          motivoPerda: l.motivoPerda || (l.numeroIncorreto ? 'Número incorreto' : (l.doNotContact ? 'Solicitou encerramento' : '')),
          pausarBot: Boolean(l.pausarBot),
          numeroIncorreto: Boolean(l.numeroIncorreto),
          doNotContact: Boolean(l.doNotContact),
          messageSent: Boolean(l.messageSent),
          status: l.status || 'FRIO',
          historyCount: Array.isArray(l.conversationHistory) ? l.conversationHistory.length : 0,
          ultimoContatoAt: l.ultimoContatoAt || l.lastInteraction || null
        };
      });

      const qualified = enriched.filter(l => l.pontuacao >= 50 && l.status !== 'PERDIDO' && !l.numeroIncorreto);
      const hot = enriched.filter(l => l.pontuacao >= 75 && l.status !== 'PERDIDO' && !l.numeroIncorreto);
      const previewsRequested = enriched.filter(l => l.previaSolicitada);
      const previewsDelivered = enriched.filter(l => l.previaEntregue);
      const meetingsRequested = enriched.filter(l => l.reuniaoSolicitada);
      const meetingsScheduled = enriched.filter(l => l.reuniaoAgendada);
      const lostLeads = enriched.filter(l =>
        l.status === 'PERDIDO' ||
        l.numeroIncorreto ||
        l.etapaFunil === 'SEM_INTERESSE' ||
        l.etapaFunil === 'NUMERO_INCORRETO' ||
        l.etapaFunil === 'JA_POSSUI_FORNECEDOR'
      );

      const lossReasonsMap = {};
      for (const l of lostLeads) {
        const reason = l.motivoPerda ||
          (l.numeroIncorreto ? 'Número incorreto / Lead inválido' :
            l.etapaFunil === 'JA_POSSUI_FORNECEDOR' ? 'Já possui profissional/solução' :
              l.doNotContact ? 'Solicitou não receber mensagens' : 'Sem interesse comercial');
        lossReasonsMap[reason] = (lossReasonsMap[reason] || 0) + 1;
      }
      const lossReasons = Object.entries(lossReasonsMap)
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count);

      const approachedCount = approached.length;
      const respondedCount = responded.length;
      const responseRate = approachedCount > 0 ? Number(((respondedCount / approachedCount) * 100).toFixed(1)) : 0;
      const qualificationRate = respondedCount > 0 ? Number(((qualified.length / respondedCount) * 100).toFixed(1)) : 0;
      const meetingConversionRate = respondedCount > 0 ? Number(((meetingsScheduled.length / respondedCount) * 100).toFixed(1)) : 0;

      const learning = computeOutreachLearningAnalytics(leads);

      const sortedLeads = enriched.sort((a, b) => {
        if (b.historyCount !== a.historyCount) return b.historyCount - a.historyCount;
        if ((b.qualidadeAbordagem?.score || 0) !== (a.qualidadeAbordagem?.score || 0)) {
          return (b.qualidadeAbordagem?.score || 0) - (a.qualidadeAbordagem?.score || 0);
        }
        return b.pontuacao - a.pontuacao;
      });

      return res.json({
        success: true,
        strategiesCatalog: Object.values(OUTREACH_STRATEGIES),
        metrics: {
          leadsAbordados: approachedCount,
          leadsResponderam: respondedCount,
          leadsQualificados: qualified.length,
          leadsQuentes: hot.length,
          previasSolicitadas: previewsRequested.length,
          previasEntregues: previewsDelivered.length,
          reunioesSolicitadas: meetingsRequested.length,
          reunioesAgendadas: meetingsScheduled.length,
          taxaResposta: responseRate,
          taxaQualificacao: qualificationRate,
          taxaConversaoReuniao: meetingConversionRate,
          leadsPerdidos: lostLeads.length,
          motivosPerda: lossReasons
        },
        learning,
        leads: sortedLeads.slice(0, 200)
      });
    } catch (err) {
      logger?.error('SalesAiDashboard', 'Erro ao carregar painel Sales AI', err);
      return res.status(500).json({ error: 'Falha ao carregar métricas do Sales AI.' });
    }
  });

  // 2. DETALHE INDIVIDUAL COMPLETO DO LEAD (PESQUISA PRÉVIA + FATOS x HIPÓTESES + CADÊNCIA + CONVERSA)
  router.get('/leads/:leadId', checkTrialActive, (req, res) => {
    const leads = getDbLeads() || [];
    const lead = leads.find(l => String(l.id) === String(req.params.leadId));
    if (!lead || !canAccessLead(req, lead)) {
      return res.status(404).json({ error: 'Lead não encontrado.' });
    }
    const qual = calculateLeadQualification(lead);
    const intel = analyzeLeadIntelligence(lead);
    return res.json({
      success: true,
      lead: {
        ...lead,
        pontuacao: qual.pontuacao,
        temperatura: qual.temperatura,
        qualificacaoDetalhes: qual.breakdown,
        leadIntelligence: intel,
        conversationHistory: Array.isArray(lead.conversationHistory) ? lead.conversationHistory : []
      }
    });
  });

  // 3. PESQUISA PRÉVIA E GERAÇÃO DE ABORDAGEM INDIVIDUAL (Módulos 1 a 10)
  router.post('/research/:leadId', checkTrialActive, async (req, res) => {
    try {
      const allLeads = getAccessibleLeads(req);
      const lead = allLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead) return res.status(404).json({ error: 'Lead não encontrado.' });

      const { preferredStrategyId = null } = req.body || {};
      const learning = computeOutreachLearningAnalytics(allLeads);
      const historicalPerf = { bestStrategyForSegment: learning.overview?.recommendedTopStrategy || null };

      const dossier = await prepareResearchedLeadOutreach(lead, {
        allLeads,
        historicalPerf: preferredStrategyId ? null : historicalPerf,
        preferredStrategyId
      });
      saveLeads();

      return res.json({
        success: true,
        lead: dossier.lead,
        quality: dossier.quality,
        strategy: dossier.strategy
      });
    } catch (err) {
      logger?.error('ProspectResearchSingle', 'Erro ao pesquisar lead individualmente', err);
      return res.status(500).json({ error: 'Erro ao executar pesquisa prévia do lead.' });
    }
  });

  // 4. PESQUISA PRÉVIA EM LOTE CONTROLADO (Priorizando qualidade — até 20 leads por vez)
  router.post('/research-batch', checkTrialActive, async (req, res) => {
    try {
      const allLeads = getAccessibleLeads(req);
      const { leadIds = [], limit = 15, preferredStrategyId = null } = req.body || {};
      const targetList = Array.isArray(leadIds) && leadIds.length > 0
        ? allLeads.filter(l => leadIds.includes(l.id))
        : allLeads.filter(l => !l.pesquisaPrevia && !l.doNotContact && !l.numeroIncorreto && l.status !== 'PERDIDO').slice(0, Math.min(25, Number(limit) || 15));

      const learning = computeOutreachLearningAnalytics(allLeads);
      const historicalPerf = { bestStrategyForSegment: learning.overview?.recommendedTopStrategy || null };

      let approvedCount = 0;
      let reviewCount = 0;
      let blockedCount = 0;

      for (const lead of targetList) {
        const resDossier = await prepareResearchedLeadOutreach(lead, {
          allLeads,
          historicalPerf: preferredStrategyId ? null : historicalPerf,
          preferredStrategyId
        });
        if (resDossier.quality.score >= 80 && resDossier.quality.autoReleaseAllowed) approvedCount++;
        else if (resDossier.quality.score >= 60) reviewCount++;
        else blockedCount++;
      }

      saveLeads();
      return res.json({
        success: true,
        researchedCount: targetList.length,
        approved80Plus: approvedCount,
        humanReview60To79: reviewCount,
        blockedUnder60: blockedCount
      });
    } catch (err) {
      logger?.error('ProspectResearchBatch', 'Erro na pesquisa prévia em lote', err);
      return res.status(500).json({ error: 'Falha ao executar pesquisa em lote.' });
    }
  });

  // 5. REVISÃO HUMANA, REAVALIAÇÃO DE SCORE 0-100 E ATIVAÇÃO DA CADÊNCIA D1–D21 (Módulos 7 e 9)
  router.post('/approve-outreach/:leadId', checkTrialActive, async (req, res) => {
    try {
      const allLeads = getAccessibleLeads(req);
      const lead = allLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead) return res.status(404).json({ error: 'Lead não encontrado.' });

      if (lead.doNotContact || lead.numeroIncorreto) {
        return res.status(400).json({ error: 'Este contato possui restrição ativa (opt-out ou número incorreto) e não pode ser abordado.' });
      }

      const { customMessage, activateCadence = true, approveHuman = true } = req.body || {};

      if (!lead.pesquisaPrevia) {
        await prepareResearchedLeadOutreach(lead, { allLeads });
      }

      if (typeof customMessage === 'string' && customMessage.trim()) {
        lead.personalizedMessage = customMessage.trim();
        lead.manuallyEditedMessage = true;
      }

      // Reavalia qualidade da mensagem atual (Módulo 9)
      const quality = evaluateOutreachQuality({
        lead,
        research: lead.pesquisaPrevia || {},
        diagnosis: lead.diagnosticoOportunidades || {},
        reasoning: lead.raciocinioPersonalizacao || {},
        message: lead.personalizedMessage || ''
      });
      lead.qualidadeAbordagem = quality;

      if (approveHuman) {
        if (quality.issues.some(iss => iss.includes('Proibido enviar links') || iss.includes('linguagem comercial proibida'))) {
          return res.status(400).json({
            error: 'A mensagem contém links ou promessas proibidas na 1ª abordagem. Ajuste antes de aprovar.',
            quality
          });
        }
        lead.abordagemAprovadaHumano = true;
      }

      // Atualiza plano de cadência D1–D21 com a mensagem D1 aprovada
      lead.cadencia = {
        ativa: Boolean(activateCadence),
        status: activateCadence ? 'ATIVA' : 'PAUSADA',
        etapaAtual: lead.cadencia?.etapaAtual || 'AGUARDANDO_D1',
        etapas: buildProspectCadencePlan({
          lead,
          research: lead.pesquisaPrevia || {},
          diagnosis: lead.diagnosticoOportunidades || {},
          reasoning: lead.raciocinioPersonalizacao || {},
          day1Message: lead.personalizedMessage
        }).map((st, idx) => {
          const prev = lead.cadencia?.etapas?.[idx];
          return prev?.sent ? prev : st;
        })
      };

      saveLeads();
      return res.json({ success: true, lead, quality });
    } catch (err) {
      logger?.error('ApproveOutreach', 'Erro ao aprovar abordagem e cadência', err);
      return res.status(500).json({ error: 'Erro ao aprovar abordagem.' });
    }
  });

  // 6. ANALYTICS DE APRENDIZADO E OTIMIZAÇÃO (Módulo 11)
  router.get('/learning', checkTrialActive, (req, res) => {
    const leads = getAccessibleLeads(req);
    return res.json({
      success: true,
      learning: computeOutreachLearningAnalytics(leads)
    });
  });

  // 7. ATUALIZAR STATUS OPERACIONAL DO LEAD
  router.patch('/leads/:leadId', checkTrialActive, (req, res) => {
    const leads = getDbLeads() || [];
    const lead = leads.find(l => String(l.id) === String(req.params.leadId));
    if (!lead || !canAccessLead(req, lead)) {
      return res.status(404).json({ error: 'Lead não encontrado.' });
    }

    const allowed = [
      'previaSolicitada', 'previaEntregue', 'reuniaoSolicitada', 'reuniaoAgendada',
      'dataReuniao', 'pausarBot', 'etapaFunil', 'proximaAcao', 'responsavelDecisao',
      'cargoResponsavel', 'principalDor', 'solucaoInteresse', 'motivoPerda'
    ];
    const patch = {};
    for (const k of allowed) {
      if (k in (req.body || {})) patch[k] = req.body[k];
    }
    if (typeof req.body?.cadenciaAtiva === 'boolean' && lead.cadencia) {
      lead.cadencia.ativa = req.body.cadenciaAtiva;
      lead.cadencia.status = req.body.cadenciaAtiva ? 'ATIVA' : 'PAUSADA';
    }
    syncLeadCrmFields(lead, patch);
    saveLeads();
    return res.json({ success: true, lead });
  });

  // 8. GOOGLE CALENDAR CONFIG & SLOTS REAIS
  router.get('/calendar/status', checkTrialActive, async (req, res) => {
    try {
      const config = getUserConfig(req.user.id) || {};
      const connected = calendarService.isCalendarConfigured(config);
      const availability = connected
        ? await calendarService.getAvailableSlots(req.user.id, config, 3)
        : { connected: false, source: 'not_connected', slots: [] };
      const events = calendarService.listUserEvents(req.user.id);

      return res.json({
        success: true,
        connected: availability.connected,
        source: availability.source,
        config: {
          googleCalendarEnabled: Boolean(config.googleCalendarEnabled),
          googleCalendarId: config.googleCalendarId || 'primary',
          googleCalendarIcsUrl: config.googleCalendarIcsUrl || '',
          hasOAuthCredentials: Boolean(config.googleCalendarClientId && config.googleCalendarRefreshToken),
          commercialPriceTable: config.commercialPriceTable || '',
          demoLinksByNiche: config.demoLinksByNiche || {}
        },
        nextSlots: availability.slots,
        confirmedEvents: events.slice(0, 20)
      });
    } catch (err) {
      logger?.error('SalesAiCalendar', 'Erro ao consultar status do calendário', err);
      return res.status(500).json({ error: 'Erro ao consultar agenda.' });
    }
  });

  router.post('/calendar/config', checkTrialActive, async (req, res) => {
    try {
      const users = getDbUsers();
      const user = users.find(u => String(u.id) === String(req.user.id));
      if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
      if (!user.config) user.config = {};

      const {
        googleCalendarEnabled,
        googleCalendarIcsUrl,
        googleCalendarId,
        googleCalendarClientId,
        googleCalendarClientSecret,
        googleCalendarRefreshToken,
        commercialPriceTable,
        demoLinksByNiche
      } = req.body || {};

      if (typeof googleCalendarEnabled === 'boolean') user.config.googleCalendarEnabled = googleCalendarEnabled;
      if (typeof googleCalendarIcsUrl === 'string') user.config.googleCalendarIcsUrl = googleCalendarIcsUrl.trim();
      if (typeof googleCalendarId === 'string') user.config.googleCalendarId = googleCalendarId.trim() || 'primary';
      if (typeof googleCalendarClientId === 'string' && googleCalendarClientId.trim()) user.config.googleCalendarClientId = googleCalendarClientId.trim();
      if (typeof googleCalendarClientSecret === 'string' && googleCalendarClientSecret.trim()) user.config.googleCalendarClientSecret = googleCalendarClientSecret.trim();
      if (typeof googleCalendarRefreshToken === 'string' && googleCalendarRefreshToken.trim()) user.config.googleCalendarRefreshToken = googleCalendarRefreshToken.trim();
      if (typeof commercialPriceTable === 'string') user.config.commercialPriceTable = commercialPriceTable.trim();
      if (demoLinksByNiche && typeof demoLinksByNiche === 'object') {
        const cleanedLinks = {};
        for (const [k, v] of Object.entries(demoLinksByNiche)) {
          if (typeof v === 'string' && v.trim()) cleanedLinks[k] = v.trim();
        }
        user.config.demoLinksByNiche = cleanedLinks;
      }

      saveUsers();
      const availability = await calendarService.getAvailableSlots(req.user.id, user.config, 3);
      return res.json({
        success: true,
        connected: availability.connected,
        nextSlots: availability.slots
      });
    } catch (err) {
      logger?.error('SalesAiCalendarSave', 'Erro ao salvar configuração de calendário', err);
      return res.status(500).json({ error: 'Erro ao salvar configuração de calendário.' });
    }
  });

  // 8.5. MODO ESPECIALISTA — ANÁLISE PSICOLÓGICA E ESTRATÉGICA DA NEGOCIAÇÃO (SEÇÃO 14)
  router.post('/expert-analysis/:leadId', checkTrialActive, (req, res) => {
    try {
      const allLeads = getAccessibleLeads(req);
      const lead = allLeads.find(l => String(l.id) === String(req.params.leadId));
      if (!lead) return res.status(404).json({ error: 'Lead não encontrado.' });
      const config = getUserConfig(req.user.id) || {};
      const analysis = generateExpertNegotiationAnalysis(lead, config);
      return res.json({ success: true, analysis });
    } catch (err) {
      logger?.error('SalesAiExpertAnalysis', 'Erro na análise especialista', err);
      return res.status(500).json({ error: 'Erro ao gerar análise especialista.' });
    }
  });

  // 8.6. ALPHA CLOSER AI — QUEBRA DE OBJEÇÕES (12 CATEGORIAS), RECUPERAÇÃO & FECHAMENTO (5 PARTES)
  router.post('/closer-playbook', checkTrialActive, (req, res) => {
    try {
      const { leadId = null, objectionText = '', leadData = {} } = req.body || {};
      const allLeads = getAccessibleLeads(req);
      const lead = leadId ? (allLeads.find(l => String(l.id) === String(leadId)) || leadData) : leadData;
      const config = getUserConfig(req.user.id) || {};
      const playbook = generateAlphaCloserPlaybook({ lead, objectionText, config });
      return res.json({ success: true, playbook });
    } catch (err) {
      logger?.error('AlphaCloserPlaybook', 'Erro ao gerar playbook Alpha Closer', err);
      return res.status(500).json({ error: 'Erro ao gerar playbook do Alpha Closer.' });
    }
  });

  // 9. SIMULADOR DE CONVERSAS CONTEXTUAIS
  router.post('/simulate', checkTrialActive, async (req, res) => {
    try {
      const { message = '', history = [], leadState = {} } = req.body || {};
      const config = getUserConfig(req.user.id) || {};
      const simulatedLead = {
        id: 'sim_lead',
        nome: leadState.nome || 'Sabor da Brasa Hamburgueria',
        nicho: leadState.nicho || 'hamburgueria',
        cidade: leadState.cidade || 'Belo Horizonte',
        hasSite: Boolean(leadState.hasSite),
        site: leadState.site || 'não informado',
        ...leadState
      };

      if (!message && (!history || history.length === 0)) {
        const dossier = await prepareResearchedLeadOutreach(simulatedLead, { skipNetwork: true });
        syncLeadCrmFields(simulatedLead, { etapaFunil: 'PRIMEIRA_ABORDAGEM' }, '', dossier.message);
        return res.json({
          success: true,
          reply: dossier.message,
          intent: `pesquisa_previa_${dossier.strategy.id}_${dossier.quality.score}pts`,
          leadState: simulatedLead
        });
      }

      const result = await processSalesAgentTurn({
        userId: req.user.id,
        message,
        history,
        lead: simulatedLead,
        config,
        calendarService
      });

      const cleanDisplay = result.reply
        .replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '')
        .replace(/\n?---SPLIT---\n?/g, '\n\n')
        .trim();

      return res.json({
        success: true,
        reply: cleanDisplay || `[Ação silenciosa: ${result.reply}]`,
        rawReply: result.reply,
        intent: result.intent,
        action: result.action,
        leadState: simulatedLead
      });
    } catch (err) {
      logger?.error('SalesAiSimulator', 'Erro na simulação Sales AI', err);
      return res.status(500).json({ error: err.message });
    }
  });

  return router;
}
