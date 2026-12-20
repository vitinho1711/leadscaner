import express from 'express';
import fs from 'fs';
import path from 'path';
import { renderFunnelTemplate, evaluateFunnelReply } from '../services/funnelEngine.js';

export function buildStarterFunnelTemplate(userId = '1') {
  return {
    id: 'funnel_' + Math.random().toString(36).substr(2, 9),
    userId,
    name: 'Funil Direto 4 Etapas (Modelo Editável)',
    description: 'Funil estruturado passo a passo sem mensagens aleatórias: Abordagem -> Explicação -> Diagnóstico -> Agendamento.',
    isActive: false,
    strictMode: true,
    botProtection: {
      ignorePassiveGreeting: true,
      askAttendantOnce: true,
      attendantMessage: 'Falar com atendente\n---SPLIT---\nOlá! Gostaria de falar com um atendente humano ou com o responsável pela empresa, por gentileza.'
    },
    steps: [
      {
        id: 'step_1',
        title: 'Etapa 1 — 1º Contato (Disparo da Campanha)',
        message: '{saudacao}! Estava vendo empresas de {nicho} aqui em {cidade} e encontrei a {empresa}.\n---SPLIT---\nNotei um detalhe simples para transformar quem pesquisa no Google direto em clientes chamando no seu WhatsApp. Posso te explicar rapidinho por aqui como funciona?',
        advanceTrigger: 'any_human_reply',
        triggerKeywords: '',
        fallbackMessage: '',
        finalAction: 'next_step'
      },
      {
        id: 'step_2',
        title: 'Etapa 2 — Explicação Direta + Pergunta de Diagnóstico',
        message: 'Funciona assim: nós montamos uma página profissional exclusiva para a {empresa}, rápida no celular e com botão direto pro seu WhatsApp.\n---SPLIT---\nHoje a maioria dos novos clientes chega até vocês por indicação, Instagram ou Google?',
        advanceTrigger: 'any_human_reply',
        triggerKeywords: '',
        fallbackMessage: '',
        finalAction: 'next_step'
      },
      {
        id: 'step_3',
        title: 'Etapa 3 — Construção de Valor + Oferta de Prévia',
        message: 'Perfeito! A ideia é justamente somar com o que vocês já fazem, passando mais autoridade e trazendo o cliente já decidido pro WhatsApp.\n---SPLIT---\nPosso montar uma prévia visual sem compromisso da {empresa} e te mostrar em 10 minutinhos como ficaria? Qual horário fica melhor pra você?',
        advanceTrigger: 'any_human_reply',
        triggerKeywords: '',
        fallbackMessage: '',
        finalAction: 'next_step'
      },
      {
        id: 'step_4',
        title: 'Etapa 4 — Confirmação e Transbordo p/ Humano',
        message: 'Combinado! Já deixei anotado aqui e vou te chamar pessoalmente para te mostrar a estrutura da {empresa}. Muito obrigado!',
        advanceTrigger: 'any_human_reply',
        triggerKeywords: '',
        fallbackMessage: '',
        finalAction: 'handoff'
      }
    ],
    branchRules: [
      {
        id: 'rule_not_interested',
        name: 'Cliente sem interesse (Encerrar e Parar Bot)',
        enabled: true,
        keywords: 'não tenho interesse, sem interesse, não quero, nao quero, não obrigado, para de mandar',
        response: 'Tudo bem, agradeço muito pela atenção! Não vou insistir. Desejo ótimos negócios para a {empresa}!',
        afterAction: 'pause_bot'
      },
      {
        id: 'rule_price',
        name: 'Cliente perguntou Preço / Valor',
        enabled: true,
        keywords: 'quanto custa, qual o valor, valor, preço, preco, orçamento, orcamento, quanto fica',
        response: 'Nossos projetos completos começam a partir de {preco}, variando apenas conforme o que a {empresa} precisar.\n---SPLIT---\nQuer que eu prepare uma prévia rápida sem compromisso pra você ver na prática antes de decidir?',
        afterAction: 'stay_step'
      },
      {
        id: 'rule_already_has_site',
        name: 'Cliente disse que já tem site',
        enabled: true,
        keywords: 'já tenho site, ja tenho site, já temos site, ja temos site',
        response: 'Show! Ter um site já é um ótimo passo.\n---SPLIT---\nHoje ele já está trazendo contatos novos toda semana direto pro WhatsApp de vocês ou sentem que poderia converter melhor no celular?',
        afterAction: 'stay_step'
      }
    ],
    completionMessage: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function createScriptFunnelsRouter(deps) {
  const router = express.Router();
  const { dataDir, checkTrialActive, logger } = deps;

  const FUNNELS_FILE = path.join(dataDir, 'script_funnels.json');
  let funnels = [];

  function loadFunnels() {
    try {
      if (fs.existsSync(FUNNELS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(FUNNELS_FILE, 'utf-8'));
        funnels = Array.isArray(raw) ? raw : [];
      }
    } catch (err) {
      logger?.error?.('ScriptFunnels', 'Erro ao carregar script_funnels.json', err);
      funnels = [];
    }
  }

  function saveFunnels() {
    try {
      fs.writeFileSync(FUNNELS_FILE, JSON.stringify(funnels, null, 2), 'utf-8');
    } catch (err) {
      logger?.error?.('ScriptFunnels', 'Erro ao salvar script_funnels.json', err);
    }
  }

  loadFunnels();

  function canAccessFunnel(req, funnel) {
    if (!funnel) return false;
    if (req.user?.role === 'admin') return true;
    return String(funnel.userId) === String(req.user.id);
  }

  function getActiveFunnelForUser(userId, specificFunnelId = null) {
    if (specificFunnelId) {
      const byId = funnels.find(f => f.id === specificFunnelId);
      if (byId) return byId;
    }
    // Busca primeiro do próprio userId; se admin compartilhado, aceita funil ativo de admin
    const ownActive = funnels.find(f => String(f.userId) === String(userId) && f.isActive);
    if (ownActive) return ownActive;
    const anyAdminActive = funnels.find(f => f.isActive);
    return anyAdminActive || null;
  }

  // 1. Listar funis do usuário
  router.get('/', checkTrialActive, (req, res) => {
    const list = funnels.filter(f => canAccessFunnel(req, f));
    res.json({
      success: true,
      data: list,
      activeFunnelId: list.find(f => f.isActive)?.id || null
    });
  });

  // 2. Gerar modelo inicial editável (caso o usuário queira carregar um exemplo pronto para editar)
  router.get('/starter-template', checkTrialActive, (req, res) => {
    res.json({
      success: true,
      template: buildStarterFunnelTemplate(req.user.id)
    });
  });

  // 3. Criar novo funil (do zero em branco ou com etapas enviadas pelo usuário)
  router.post('/', checkTrialActive, (req, res) => {
    try {
      const body = req.body || {};
      const name = String(body.name || '').trim() || 'Meu Novo Funil de Script';
      const rawSteps = Array.isArray(body.steps) ? body.steps : [];

      if (rawSteps.length === 0) {
        return res.status(400).json({ error: 'Adicione pelo menos a Etapa 1 (mensagem inicial) ao seu funil.' });
      }

      const steps = rawSteps.map((s, idx) => ({
        id: s.id || `step_${idx + 1}_${Math.random().toString(36).substr(2, 5)}`,
        title: String(s.title || `Etapa ${idx + 1}`).trim(),
        message: String(s.message || '').trim(),
        advanceTrigger: s.advanceTrigger || 'any_human_reply',
        triggerKeywords: s.triggerKeywords || '',
        fallbackMessage: String(s.fallbackMessage || '').trim(),
        finalAction: s.finalAction || (idx === rawSteps.length - 1 ? 'handoff' : 'next_step')
      })).filter(s => s.message.length > 0);

      if (steps.length === 0) {
        return res.status(400).json({ error: 'Preencha o texto de pelo menos uma etapa do funil.' });
      }

      const branchRules = (Array.isArray(body.branchRules) ? body.branchRules : [])
        .map((r, idx) => ({
          id: r.id || `rule_${idx + 1}_${Math.random().toString(36).substr(2, 5)}`,
          name: String(r.name || `Regra ${idx + 1}`).trim(),
          enabled: r.enabled !== false,
          keywords: r.keywords || '',
          response: String(r.response || '').trim(),
          afterAction: r.afterAction || 'stay_step'
        }))
        .filter(r => r.response.length > 0);

      const makeActive = Boolean(body.isActive);
      if (makeActive) {
        funnels.forEach(f => {
          if (canAccessFunnel(req, f)) f.isActive = false;
        });
      }

      const newFunnel = {
        id: 'funnel_' + Math.random().toString(36).substr(2, 9),
        userId: req.user.id,
        name,
        description: String(body.description || '').trim(),
        isActive: makeActive,
        strictMode: body.strictMode !== false,
        botProtection: {
          ignorePassiveGreeting: body.botProtection?.ignorePassiveGreeting !== false,
          askAttendantOnce: body.botProtection?.askAttendantOnce !== false,
          attendantMessage: String(body.botProtection?.attendantMessage || 'Falar com atendente\n---SPLIT---\nOlá! Gostaria de falar com um atendente humano ou com o responsável pela empresa, por gentileza.').trim()
        },
        steps,
        branchRules,
        completionMessage: String(body.completionMessage || '').trim(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      funnels.unshift(newFunnel);
      saveFunnels();
      res.json({ success: true, funnel: newFunnel });
    } catch (err) {
      logger?.error?.('ScriptFunnels', 'Erro ao criar funil', err);
      res.status(500).json({ error: 'Erro ao salvar funil de script.' });
    }
  });

  // 4. Atualizar funil existente
  router.put('/:id', checkTrialActive, (req, res) => {
    try {
      const idx = funnels.findIndex(f => f.id === req.params.id && canAccessFunnel(req, f));
      if (idx < 0) return res.status(404).json({ error: 'Funil não encontrado.' });

      const body = req.body || {};
      const existing = funnels[idx];

      const steps = Array.isArray(body.steps)
        ? body.steps.map((s, i) => ({
            id: s.id || `step_${i + 1}_${Math.random().toString(36).substr(2, 5)}`,
            title: String(s.title || `Etapa ${i + 1}`).trim(),
            message: String(s.message || '').trim(),
            advanceTrigger: s.advanceTrigger || 'any_human_reply',
            triggerKeywords: s.triggerKeywords || '',
            fallbackMessage: String(s.fallbackMessage || '').trim(),
            finalAction: s.finalAction || 'next_step'
          })).filter(s => s.message.length > 0)
        : existing.steps;

      if (steps.length === 0) {
        return res.status(400).json({ error: 'O funil precisa ter pelo menos 1 etapa com mensagem preenchida.' });
      }

      const branchRules = Array.isArray(body.branchRules)
        ? body.branchRules.map((r, i) => ({
            id: r.id || `rule_${i + 1}_${Math.random().toString(36).substr(2, 5)}`,
            name: String(r.name || `Regra ${i + 1}`).trim(),
            enabled: r.enabled !== false,
            keywords: r.keywords || '',
            response: String(r.response || '').trim(),
            afterAction: r.afterAction || 'stay_step'
          })).filter(r => r.response.length > 0)
        : existing.branchRules;

      const nextActive = body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive;
      if (nextActive) {
        funnels.forEach(f => {
          if (canAccessFunnel(req, f)) f.isActive = false;
        });
      }

      funnels[idx] = {
        ...existing,
        name: body.name !== undefined ? (String(body.name).trim() || existing.name) : existing.name,
        description: body.description !== undefined ? String(body.description).trim() : existing.description,
        isActive: nextActive,
        strictMode: body.strictMode !== undefined ? Boolean(body.strictMode) : existing.strictMode,
        botProtection: body.botProtection ? {
          ignorePassiveGreeting: body.botProtection.ignorePassiveGreeting !== false,
          askAttendantOnce: body.botProtection.askAttendantOnce !== false,
          attendantMessage: String(body.botProtection.attendantMessage || existing.botProtection?.attendantMessage || '').trim()
        } : existing.botProtection,
        steps,
        branchRules,
        completionMessage: body.completionMessage !== undefined ? String(body.completionMessage).trim() : existing.completionMessage,
        updatedAt: new Date().toISOString()
      };

      saveFunnels();
      res.json({ success: true, funnel: funnels[idx] });
    } catch (err) {
      logger?.error?.('ScriptFunnels', 'Erro ao atualizar funil', err);
      res.status(500).json({ error: 'Erro ao atualizar funil de script.' });
    }
  });

  // 5. Ativar ou Desativar funil como padrão da automação
  router.post('/:id/activate', checkTrialActive, (req, res) => {
    const target = funnels.find(f => f.id === req.params.id && canAccessFunnel(req, f));
    if (!target) return res.status(404).json({ error: 'Funil não encontrado.' });

    const activeFlag = req.body?.active !== undefined ? Boolean(req.body.active) : !target.isActive;
    funnels.forEach(f => {
      if (canAccessFunnel(req, f)) f.isActive = false;
    });
    target.isActive = activeFlag;
    target.updatedAt = new Date().toISOString();
    saveFunnels();

    res.json({ success: true, isActive: target.isActive, funnel: target });
  });

  // 6. Excluir funil
  router.delete('/:id', checkTrialActive, (req, res) => {
    const idx = funnels.findIndex(f => f.id === req.params.id && canAccessFunnel(req, f));
    if (idx < 0) return res.status(404).json({ error: 'Funil não encontrado.' });
    funnels.splice(idx, 1);
    saveFunnels();
    res.json({ success: true });
  });

  // 7. Simulador interativo em tempo real (testa como o funil responde passo a passo antes de ligar no WhatsApp)
  router.post('/simulate', checkTrialActive, (req, res) => {
    try {
      const { funnel, stepIndex = 0, incomingText = '', sampleLead = {} } = req.body || {};
      if (!funnel || !Array.isArray(funnel.steps) || funnel.steps.length === 0) {
        return res.status(400).json({ error: 'Envie um funil válido com pelo menos 1 etapa para simular.' });
      }

      const mockLead = {
        nome: sampleLead.nome || 'Clínica Sorriso Prime',
        nicho: sampleLead.nicho || 'Odontologia',
        cidade: sampleLead.cidade || 'Belo Horizonte',
        preco: sampleLead.preco || 'R$ 800',
        funnelStepIndex: stepIndex
      };

      // Se incomingText vazio -> retorna a Etapa 1 (disparo inicial da campanha)
      if (!incomingText || !String(incomingText).trim()) {
        const firstMsg = renderFunnelTemplate(funnel.steps[0].message, mockLead, { salesperson: req.user?.username || 'Vitor' });
        return res.json({
          success: true,
          reply: firstMsg,
          nextStepIndex: 0,
          stageTitle: funnel.steps[0].title || 'Etapa 1 — Disparo Inicial',
          action: funnel.steps[0].finalAction === 'handoff' ? 'handoff' : 'continue'
        });
      }

      const result = evaluateFunnelReply({
        funnel,
        lead: mockLead,
        incomingText,
        context: { salesperson: req.user?.username || 'Vitor' }
      });

      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ error: 'Erro na simulação do funil: ' + err.message });
    }
  });

  return {
    router,
    getActiveFunnelForUser,
    getFunnelById: (id) => funnels.find(f => f.id === id) || null
  };
}
