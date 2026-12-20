/**
 * services/funnelEngine.js
 * Motor determinístico de Funil de Scripts — executa 100% fielmente as etapas e regras criadas pelo usuário,
 * sem inventar ou disparar mensagens aleatórias.
 */

export function cleanCompanyNameForFunnel(raw = '') {
  if (!raw || raw === 'não informado') return 'sua empresa';
  return String(raw)
    .split(/\s*[|•·—–-]\s*/)[0]
    .replace(/\b(ltda|me|eireli|s\/a|s\.a\.)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || 'sua empresa';
}

export function cleanCityForFunnel(raw = '') {
  if (!raw || raw === 'não informado') return 'sua região';
  return String(raw).split(/[,|-]/)[0].trim() || 'sua região';
}

export function renderFunnelTemplate(template = '', lead = {}, context = {}) {
  if (!template) return '';
  let msg = String(template);

  // Resolve Spintax opcional escrito pelo próprio usuário: {Olá|Oi|Opa}
  const spintaxRegex = /\{([^{}|]+(?:\|[^{}|]+)+)\}/g;
  let guard = 0;
  while (spintaxRegex.test(msg) && guard < 20) {
    guard++;
    msg = msg.replace(spintaxRegex, (_, group) => {
      const opts = group.split('|');
      return opts[Math.floor(Math.random() * opts.length)];
    });
  }

  const hour = new Date().getHours();
  const saudacaoHora = hour >= 5 && hour < 12 ? 'Bom dia' : (hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite');
  const empresa = cleanCompanyNameForFunnel(lead.nome);
  const contato = (lead.contato && lead.contato !== 'não informado' && lead.contato.trim().length > 1)
    ? lead.contato.trim().split(/\s+/)[0]
    : empresa;
  const nicho = (lead.nicho && lead.nicho !== 'não informado') ? String(lead.nicho).trim().toLowerCase() : 'seu segmento';
  const cidade = cleanCityForFunnel(lead.cidade);
  const vendedor = context.salesperson || 'Vitor';
  const linkPrevia = lead.demoUrl || lead.sitePreviewUrl || context.linkPrevia || '';
  const preco = lead.preco || context.preco || 'R$ 800';

  return msg
    .replace(/\{\{?saudacao\}?\}/gi, saudacaoHora)
    .replace(/\{\{?empresa\}?\}/gi, empresa)
    .replace(/\{\{?nome_empresa\}?\}/gi, empresa)
    .replace(/\{\{?nome\}?\}/gi, contato)
    .replace(/\{\{?nome_cliente\}?\}/gi, contato)
    .replace(/\{\{?nicho\}?\}/gi, nicho)
    .replace(/\{\{?segmento\}?\}/gi, nicho)
    .replace(/\{\{?cidade\}?\}/gi, cidade)
    .replace(/\{\{?vendedor\}?\}/gi, vendedor)
    .replace(/\{\{?nome_atendente\}?\}/gi, vendedor)
    .replace(/\{\{?link_previa\}?\}/gi, linkPrevia)
    .replace(/\{\{?link_demonstracao\}?\}/gi, linkPrevia)
    .replace(/\{\{?preco\}?\}/gi, preco)
    .trim();
}

export function normalizeIncomingForMatch(text = '') {
  return String(text || '')
    .replace(/[*_~\u200e\u200f]/g, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function isResponsibleAbsentText(text = '') {
  const n = normalizeIncomingForMatch(text);
  if (!n) return false;
  return (
    /\b(responsavel|don[oa]|proprietari[oa]|gerente|soci[oa]|gestor(?:a)?|diretor(?:a)?|chefe|patrao|patroa|administrador(?:a)?)\b.{0,45}\b(nao\s+se\s+encontra|nao\s+(?:esta|ta)|saiu|viajou|viajando|ferias|em\s+reuniao|em\s+atendimento|atendendo|ocupad[oa]|indisponivel|ausente|nao\s+veio|chega\s+mais\s+tarde|volta\s+mais\s+tarde|so\s+amanha)/i.test(n) ||
    /\b(nao\s+se\s+encontra|nao\s+(?:esta|ta)\s+(?:no\s+momento|aqui|presente|na\s+loja|na\s+empresa|na\s+barbearia|na\s+clinica|no\s+escritorio))/i.test(n) ||
    /\b(?:passando|passar|repassando|repassar|encaminhando|encaminhar|mostrar|falar\s+com|ver\s+com)\s+(?:pro|para\s+o|pra|para\s+a)?\s*(?:meu\s+|minha\s+)?(?:chefe|dono|dona|gerente|responsavel|soci[oa]|patrao|patroa)/i.test(n) && !n.includes('numero') && !n.includes('contato') ||
    n.includes('saiu para almoco') || n.includes('saiu pro almoco') || n.includes('saiu para o almoco') || n.includes('horario de almoco') ||
    n.includes('assim que chegar') || n.includes('assim que ele chegar') || n.includes('assim que ela chegar') ||
    n.includes('quando chegar passo') || n.includes('quando ele chegar') || n.includes('quando ela chegar') ||
    n.includes('passo sua msg') || n.includes('passo sua mensagem') || n.includes('passo a mensagem') || n.includes('passo a msg') ||
    n.includes('passo pra ele') || n.includes('passo para ele') || n.includes('passo pra ela') || n.includes('passo para ela') || n.includes('passo seu contato') ||
    n.includes('vou passar sua msg') || n.includes('vou passar sua mensagem') || n.includes('vou passar a mensagem') ||
    n.includes('vou passar seu recado') || n.includes('vou passar o recado') ||
    n.includes('repasso sua msg') || n.includes('repasso sua mensagem') || n.includes('vou repassar') || n.includes('posso estar repassando') ||
    n.includes('repassar sua msg') || n.includes('repassar sua mensagem') || n.includes('repassarei') ||
    n.includes('encaminho sua msg') || n.includes('encaminho sua mensagem') || n.includes('vou encaminhar sua msg') || n.includes('vou encaminhar sua mensagem') ||
    n.includes('mostrar pra ele') || n.includes('mostrar para ele') || n.includes('mostrar pra ela') || n.includes('mostrar para ela') ||
    n.includes('mostro pra ele') || n.includes('mostro pra ela') ||
    n.includes('deixo o recado') || n.includes('vou deixar o recado') || n.includes('deixo seu recado') ||
    n.includes('anotei seu recado') || n.includes('anotei o recado') || n.includes('recado anotado') ||
    n.includes('nao agendei') || n.includes('pode cancelar') || n.includes('vou bloquear') || n.includes('para de mandar')
  );
}

/**
 * Avalia a próxima resposta exata do Funil de Script quando um humano responde no WhatsApp.
 * Retorna:
 * - { matched: true, reply, nextStepIndex, stageTitle, action: 'continue'|'handoff'|'pause_bot'|'silent_pause', ruleTriggered }
 */
export function evaluateFunnelReply({ funnel, lead = {}, incomingText = '', context = {} }) {
  if (!funnel || !Array.isArray(funnel.steps) || funnel.steps.length === 0) {
    return { matched: false };
  }

  const normText = normalizeIncomingForMatch(incomingText);
  const currentIdx = typeof lead.funnelStepIndex === 'number' ? lead.funnelStepIndex : 0;

  // 0. Se o atendente avisar que o responsável não está no momento ou que vai repassar a mensagem quando ele chegar: NUNCA mandar mensagem!
  if (isResponsibleAbsentText(incomingText)) {
    return {
      matched: true,
      reply: '[SILENT_PAUSE_HUMAN]',
      nextStepIndex: currentIdx,
      stageTitle: 'AGUARDANDO_RESPONSAVEL',
      action: 'silent_pause',
      ruleTriggered: 'Responsável ausente / recado anotado'
    };
  }

  // 1. Verifica primeiro os Gatilhos / Regras de Ramificação (ex: Preço, Sem Interesse, Objeções específicas definidas pelo usuário)
  const rules = Array.isArray(funnel.branchRules) ? funnel.branchRules : [];
  for (const rule of rules) {
    if (!rule || rule.enabled === false || !rule.response) continue;
    const kwList = Array.isArray(rule.keywords)
      ? rule.keywords
      : String(rule.keywords || '').split(',').map(k => k.trim()).filter(Boolean);

    const hit = kwList.some(kw => {
      const normKw = normalizeIncomingForMatch(kw);
      if (!normKw) return false;
      if (normKw.length <= 3) {
        return normText === normKw || new RegExp(`\\b${normKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(normText);
      }
      return normText.includes(normKw);
    });

    if (hit) {
      let rendered = renderFunnelTemplate(rule.response, lead, context);
      const afterAction = rule.afterAction || 'stay_step'; // stay_step | advance_step | handoff | pause_bot
      let updatedIdx = currentIdx;
      if (afterAction === 'advance_step') {
        updatedIdx = Math.min(currentIdx + 1, funnel.steps.length - 1);
      }
      if (afterAction === 'handoff' && !rendered.includes('[HANDOFF]')) {
        rendered += ' [HANDOFF]';
      } else if (afterAction === 'pause_bot' && !rendered.includes('[PAUSE_BOT]')) {
        rendered += ' [PAUSE_BOT]';
      }

      return {
        matched: true,
        reply: rendered,
        nextStepIndex: updatedIdx,
        stageTitle: `Gatilho: ${rule.name || 'Regra'}`,
        action: afterAction === 'handoff' ? 'handoff' : (afterAction === 'pause_bot' ? 'pause_bot' : 'continue'),
        ruleTriggered: rule.name || 'Regra personalizada'
      };
    }
  }

  // 2. Avança sequencialmente para a próxima Etapa do Funil (currentIdx + 1)
  const nextIdx = currentIdx + 1;

  // Se o lead já passou pela última etapa do funil: NUNCA envia mensagem aleatória! Transfere para humano / pausa o bot!
  if (nextIdx >= funnel.steps.length) {
    const completionMsg = funnel.completionMessage
      ? renderFunnelTemplate(funnel.completionMessage, lead, context)
      : '';
    if (completionMsg) {
      const tagged = completionMsg.includes('[HANDOFF]') ? completionMsg : `${completionMsg} [HANDOFF]`;
      return {
        matched: true,
        reply: tagged,
        nextStepIndex: currentIdx,
        stageTitle: 'Funil Concluído (Transbordo Humano)',
        action: 'handoff',
        ruleTriggered: null
      };
    }
    return {
      matched: true,
      reply: '[SILENT_PAUSE_HUMAN]',
      nextStepIndex: currentIdx,
      stageTitle: 'Funil Concluído (Aguardando Humano)',
      action: 'silent_pause',
      ruleTriggered: null
    };
  }

  const nextStep = funnel.steps[nextIdx];

  // Se a etapa exigir palavras-chave específicas para avançar, verifica:
  if (nextStep.advanceTrigger === 'keywords' && nextStep.triggerKeywords) {
    const stepKws = Array.isArray(nextStep.triggerKeywords)
      ? nextStep.triggerKeywords
      : String(nextStep.triggerKeywords).split(',').map(k => k.trim()).filter(Boolean);

    if (stepKws.length > 0) {
      const stepHit = stepKws.some(kw => normText.includes(normalizeIncomingForMatch(kw)));
      if (!stepHit) {
        // Se não bateu a palavra-chave exigida: se houver fallback da etapa, usa; senão transfere para humano sem inventar texto!
        if (nextStep.fallbackMessage && nextStep.fallbackMessage.trim()) {
          return {
            matched: true,
            reply: renderFunnelTemplate(nextStep.fallbackMessage, lead, context),
            nextStepIndex: currentIdx,
            stageTitle: `${nextStep.title || `Etapa ${nextIdx + 1}`} (Aguardando confirmação)`,
            action: 'continue',
            ruleTriggered: null
          };
        }
        return {
          matched: true,
          reply: '[SILENT_PAUSE_HUMAN]',
          nextStepIndex: currentIdx,
          stageTitle: 'Pausado p/ Atendimento Manual (Resposta fora das palavras-chave)',
          action: 'silent_pause',
          ruleTriggered: null
        };
      }
    }
  }

  let stepReply = renderFunnelTemplate(nextStep.message, lead, context);
  const finalAction = nextStep.finalAction || 'next_step'; // next_step | handoff | pause_bot
  if (finalAction === 'handoff' && !stepReply.includes('[HANDOFF]')) {
    stepReply += ' [HANDOFF]';
  } else if (finalAction === 'pause_bot' && !stepReply.includes('[PAUSE_BOT]')) {
    stepReply += ' [PAUSE_BOT]';
  }

  return {
    matched: true,
    reply: stepReply,
    nextStepIndex: nextIdx,
    stageTitle: nextStep.title || `Etapa ${nextIdx + 1}`,
    action: finalAction === 'handoff' ? 'handoff' : (finalAction === 'pause_bot' ? 'pause_bot' : 'continue'),
    ruleTriggered: null
  };
}
