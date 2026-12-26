/**
 * services/alphaVortex/salesAgentEngine.js
 * ALPHA VORTEX INTELLIGENT SALES AGENT — Arquitetura Modular Completa (Módulos A a G)
 *
 * MÓDULO A — LEAD INTELLIGENCE (análise de perfil, segmento, presença digital e abordagem inicial personalizada)
 * MÓDULO B — CONVERSATION ENGINE (memória contextual, leitura da última pergunta feita e intenção semântica real)
 * MÓDULO C — SALES STRATEGY (etapas consultivas 1-5, conexão dor->solução por segmento, objeções e número errado)
 * MÓDULO D — CONVERSION ENGINE (condução para Prévia Gratuita Personalizada ou Apresentação de 15-20 min c/ Agenda)
 * MÓDULO E — CRM SYNC & SCORING 0-100 (atualização automática dos 23 campos de CRM + pontuação 0-100 e temperatura)
 * MÓDULO F — FOLLOW-UP ENGINE (acompanhamento inteligente apenas para leads engajados e dentro do horário comercial)
 * MÓDULO G — HUMAN HANDOFF (resumo executivo completo para transferência humana)
 */

// ============================================================================
// MÓDULO A — LEAD INTELLIGENCE
// ============================================================================
const KEEP_UPPER_ACRONYMS = new Set(['BH', 'SP', 'RJ', 'MG', 'PR', 'SC', 'RS', 'BA', 'PE', 'CE', 'DF', 'GO', 'ES', 'MT', 'MS', 'PA', 'AM', 'MA', 'PB', 'RN', 'AL', 'SE', 'PI', 'TO', 'RO', 'AC', 'AP', 'RR', 'VIP', 'BR', '3D', '24H', 'XP', 'TI', 'RH', 'IA']);
const LOWER_PREPOSITIONS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos']);

function smartTitleCasePt(str = '', preserveMixedCase = false) {
  const trimmed = String(str || '').trim();
  if (!trimmed) return '';
  const lettersOnly = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const isAllUpper = lettersOnly.length >= 3 && lettersOnly === lettersOnly.toUpperCase();
  const isAllLower = lettersOnly.length >= 3 && lettersOnly === lettersOnly.toLowerCase();
  if (preserveMixedCase && !isAllUpper && !isAllLower) {
    return trimmed;
  }
  return trimmed
    .split(/\s+/)
    .map((word, idx) => {
      const cleanUpper = word.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (KEEP_UPPER_ACRONYMS.has(cleanUpper)) return word.toUpperCase();
      const lower = word.toLowerCase();
      if (idx > 0 && LOWER_PREPOSITIONS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function cleanLeadCompanyName(raw = '') {
  if (!raw || raw === 'não informado') return 'sua empresa';
  const cleaned = String(raw)
    .replace(/\s*\([^)]*\)/g, '')
    .split(/\s*[|•·—–]\s*/)[0]
    .replace(/\s+-\s+.*$/, '')
    .replace(/\b(ltda|me|epp|eireli|s\/a|s\.a\.)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'sua empresa';
  return smartTitleCasePt(cleaned, true);
}

export function cleanLeadSegment(raw = '') {
  if (!raw || raw === 'não informado') return 'serviços';
  return String(raw)
    .replace(/\s+em\s+[a-zà-ÿ\s]+$/i, '')
    .split(/[|,/-]/)[0]
    .trim()
    .toLowerCase() || 'serviços';
}

export function cleanLeadCity(raw = '') {
  if (!raw || raw === 'não informado') return 'sua região';
  const base = String(raw).split(/[,|-]/)[0].trim();
  if (!base) return 'sua região';
  return smartTitleCasePt(base, false);
}

export function analyzeLeadIntelligence(lead = {}) {
  const empresa = cleanLeadCompanyName(lead.nome);
  const segmento = cleanLeadSegment(lead.nicho || lead.segmento);
  const cidade = cleanLeadCity(lead.cidade);
  const ctx = `${segmento} ${empresa} ${lead.bio || ''}`.toLowerCase();

  const hasVerifiedSite = Boolean(
    lead.hasSite &&
    lead.site &&
    lead.site !== 'não informado' &&
    !/instagram\.com|facebook\.com|wa\.me|whatsapp\.com|linktr\.ee/i.test(String(lead.site))
  );
  const hasInstagram = Boolean(lead.instagramHandle || /instagram\.com/i.test(String(lead.site || '')) || lead.origem === 'instagram');

  let vertical = 'servicos_locais';
  let suggestedCoreService = 'Página profissional personalizada integrada ao WhatsApp';
  let vocab = {
    clientNoun: 'clientes',
    actionPhrase: 'conhecer os serviços e solicitar atendimento direto pelo WhatsApp',
    toolQuestion: 'Hoje vocês já possuem alguma página própria ou concentram tudo pelo WhatsApp e Instagram?',
    processQuestion: 'Como vocês costumam organizar e acompanhar os contatos que chegam no dia a dia?'
  };

  if (/restaurante|restatante|hamburgueria|burger|burguer|pizzaria|lanchonete|a[cç]a[ií]|sushi|japa|padaria|confeitaria|doceria|marmita|delivery|espetinho|bar\b|bistrô|bistro|cafeteria/.test(ctx)) {
    vertical = 'alimentacao_delivery';
    suggestedCoreService = 'Cardápio digital próprio com pedidos diretos no WhatsApp';
    vocab = {
      clientNoun: 'clientes',
      actionPhrase: 'consultar o cardápio completo e fazer o pedido direto no WhatsApp',
      toolQuestion: 'Hoje vocês já possuem um cardápio digital próprio ou trabalham mais por aplicativos de entrega e atendimento direto no WhatsApp?',
      processQuestion: 'Quando o movimento aperta, vocês conseguem organizar os pedidos tranquilo pelo WhatsApp ou acaba gerando muita mensagem manual?'
    };
  } else if (/imobiliária|imobiliaria|imóveis|imoveis|corretor|construtora|incorporadora|loteamento|concessionária|concessionaria|veículos|veiculos|seminovos|seguro|consórcio|consorcio/.test(ctx)) {
    vertical = 'imobiliaria_alto_ticket';
    suggestedCoreService = 'Página de captação + CRM comercial para acompanhamento de leads';
    vocab = {
      clientNoun: 'interessados',
      actionPhrase: 'filtrar o que procuram e iniciar atendimento qualificado com a equipe',
      toolQuestion: 'Hoje vocês já utilizam algum CRM ou sistema próprio para acompanhar cada interessado até o fechamento?',
      processQuestion: 'Quando entram vários contatos na semana, a equipe consegue acompanhar o histórico de todos com facilidade?'
    };
  } else if (/tabacaria|head\s*shop|smoke|hookah|narguile|loja|boutique|moda|roupa|calçado|calcado|adega|bebida|distribuidora|mercado|(?<!i)móveis|(?<!i)moveis|autopeça|autopeca|suplemento|farmácia|farmacia|ótica|otica|perfumaria|acessório|acessorio|papelaria|eletrônico|eletronico|celular|floricultura|pet\s*shop/.test(ctx)) {
    vertical = 'varejo_comercio';
    suggestedCoreService = 'Catálogo digital / loja virtual integrada ao WhatsApp';
    vocab = {
      clientNoun: 'clientes',
      actionPhrase: 'consultar os produtos e valores e enviar o pedido pronto no WhatsApp',
      toolQuestion: 'Hoje vocês já possuem algum catálogo digital ou site próprio para apresentar os produtos?',
      processQuestion: 'Como vocês apresentam os produtos e preços quando um cliente novo chama no WhatsApp?'
    };
  } else if (/clínica|clinica|odonto|dentista|médic|medic|fisioterapia|psicolog|nutri|estética\s+facial|estética\s+corporal|harmonização|barbearia|barber|salão|salao|beleza|esmalteria|cílios|cilios|sobrancelha|spa\b|pilates|academia|studio/.test(ctx)) {
    vertical = 'saude_beleza_agenda';
    suggestedCoreService = 'Página profissional + sistema de agendamento e organização de clientes';
    vocab = {
      clientNoun: 'clientes',
      actionPhrase: 'conhecer os procedimentos e solicitar agendamento com praticidade',
      toolQuestion: 'Hoje os horários e agendamentos são organizados manualmente pelo WhatsApp ou vocês já usam algum sistema?',
      processQuestion: 'O que mais toma tempo de vocês hoje na hora de responder dúvidas e confirmar horários?'
    };
  } else if (/estética\s*automotiva|estetica\s*automotiva|auto\s*estética|auto\s*estetica|detail|polimento|ppf|insulfilm|oficina|mecânica|mecanica|lava\s*jato|advocacia|advogad|contabilidade|contador|engenharia|arquitetura|solar|marmoraria|vidraçaria|vidracaria|marcenaria|dedetiza|limpeza|transporte|gráfica|grafica/.test(ctx)) {
    vertical = 'servicos_orcamento';
    suggestedCoreService = 'Página profissional de conversão + funil de orçamento rápido no WhatsApp';
    vocab = {
      clientNoun: 'clientes',
      actionPhrase: 'ver seus trabalhos/serviços e solicitar orçamento direto no WhatsApp',
      toolQuestion: 'Hoje vocês já possuem alguma página própria para apresentar os serviços ou concentram os orçamentos direto pelo Instagram e WhatsApp?',
      processQuestion: 'Quando chega um cliente novo pedindo orçamento, vocês precisam explicar tudo manualmente a cada conversa?'
    };
  }

  const digitalPresenceSummary = hasVerifiedSite
    ? `Possui site (${lead.site})`
    : hasInstagram
      ? 'Presença em redes sociais, sem site próprio verificado'
      : 'Sem site próprio verificado no cadastro';

  return {
    empresa,
    segmento,
    cidade,
    vertical,
    hasVerifiedSite,
    hasInstagram,
    digitalPresenceSummary,
    suggestedCoreService,
    vocab
  };
}

/**
 * ETAPA 1 — ABORDAGEM INICIAL PERSONALIZADA (Seção 4)
 * Curta (2 a 3 frases), sem links, sem vídeos, personalizada com dados reais do lead.
 */
export function buildPersonalizedInitialOutreach(lead = {}) {
  const info = analyzeLeadIntelligence(lead);
  const hour = new Date().getHours();
  const saudacao = hour >= 5 && hour < 12 ? 'Bom dia' : (hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite');
  const citySnippet = info.cidade !== 'sua região' ? ` em ${info.cidade}` : '';
  const hash = Array.from(`${lead.id || ''}:${info.empresa}:${Date.now() % 997}`).reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) >>> 0, 7);

  const variantsByVertical = {
    alimentacao_delivery: [
      `${saudacao}, tudo bem? Conheci a ${info.empresa} pesquisando ${info.segmento}${citySnippet}. Notei uma forma bem prática de organizar o cardápio digital para o pedido já cair pronto no WhatsApp nos horários de maior movimento — vocês já usam algum link próprio assim?`,
      `Oi, ${saudacao.toLowerCase()}! Vi o perfil da ${info.empresa}${citySnippet} e reparei em um formato que ajuda clientes recorrentes a escolherem itens e adicionais direto pelo celular, sem fila de mensagens no WhatsApp. Posso te explicar rapidinho como funciona?`,
      `Olá! Estava olhando referências de ${info.segmento}${citySnippet} e encontrei a ${info.empresa}. Hoje os pedidos de vocês chegam mais por aplicativos ou vocês também fortalecem um canal próprio direto no WhatsApp?`,
      `${saudacao}! Passando aqui porque vi a ${info.empresa}${citySnippet} no Google e identifiquei uma ideia interessante para agilizar a escolha dos clientes antes de chamarem no atendimento. Posso compartilhar em uma mensagem curta?`
    ],
    varejo_comercio: [
      `${saudacao}, tudo bem? Encontrei a ${info.empresa} pesquisando ${info.segmento}${citySnippet}. Pensei em uma vitrine digital rápida onde o cliente já vê os produtos disponíveis antes de chamar no WhatsApp — hoje vocês já contam com algo nessa linha?`,
      `Olá, ${saudacao.toLowerCase()}! Vi a ${info.empresa}${citySnippet} e notei como um catálogo organizado por categorias economiza tempo da equipe na hora de responder preços e fotos no WhatsApp. Posso te mostrar rapidamente essa ideia?`,
      `Oi! Conheci a ${info.empresa} buscando empresas de ${info.segmento}${citySnippet}. Hoje quando um cliente novo entra em contato pelo WhatsApp, vocês apresentam os itens na conversa mesmo ou já usam um catálogo online?`
    ],
    imobiliaria_alto_ticket: [
      `${saudacao}, tudo bem? Vi a atuação da ${info.empresa} em ${info.segmento}${citySnippet}. Desenvolvemos estruturas comerciais que organizam cada interessado por etapa para nenhum retorno se perder na semana — hoje vocês já utilizam algum CRM próprio?`,
      `Olá, ${saudacao.toLowerCase()}! Encontrei a ${info.empresa}${citySnippet} e queria trocar uma ideia rápida sobre captação e acompanhamento organizado dos contatos que chegam pelo digital. Posso explicar em poucas linhas por aqui?`,
      `Oi! Conheci o perfil da ${info.empresa}${citySnippet} pesquisando ${info.segmento}. Quando entram vários interessados novos ao mesmo tempo, vocês controlam o follow-up direto pelo WhatsApp ou têm um painel dedicado?`
    ],
    saude_beleza_agenda: [
      `${saudacao}, tudo bem? Vi o perfil da ${info.empresa} em ${info.segmento}${citySnippet}. Uma página própria apresentando procedimentos e facilitando o pré-agendamento no WhatsApp costuma poupar bastante tempo da recepção — vocês já têm algo assim?`,
      `Olá! Encontrei a ${info.empresa}${citySnippet} no Google e notei uma oportunidade legal para deixar as informações principais organizadas para quem procura horário pelo celular. Posso te explicar rapidinho como seria?`,
      `Oi, ${saudacao.toLowerCase()}! Conheci o trabalho da ${info.empresa}${citySnippet}. Hoje a confirmação de horários e dúvidas iniciais dos clientes é feita toda manualmente no WhatsApp ou vocês usam algum sistema de apoio?`
    ],
    servicos_orcamento: [
      `${saudacao}, tudo bem? Vi o trabalho da ${info.empresa} em ${info.segmento}${citySnippet}. Uma página profissional apresentando seus serviços e facilitando o pedido de orçamento no WhatsApp transmite muita segurança pra quem pesquisa no Google — vocês já têm uma estrutura dedicada?`,
      `Olá, ${saudacao.toLowerCase()}! Encontrei a ${info.empresa} buscando ${info.segmento}${citySnippet} e identifiquei uma forma prática de filtrar melhor os pedidos de orçamento que chegam pela internet. Posso te contar rapidamente por aqui?`,
      `Oi! Conheci a ${info.empresa}${citySnippet} pesquisando empresas do setor. Hoje quando um cliente novo pede orçamento pelo WhatsApp, ele já chega sabendo como vocês trabalham ou vocês precisam explicar tudo do zero a cada conversa?`
    ],
    servicos_locais: [
      `${saudacao}, tudo bem? Encontrei a ${info.empresa} pesquisando ${info.segmento}${citySnippet} e identifiquei uma oportunidade prática para destacar o trabalho de vocês para quem busca na região pelo celular. Posso te explicar rapidamente?`,
      `Olá, ${saudacao.toLowerCase()}! Conheci o perfil da ${info.empresa}${citySnippet} e pensei em uma estrutura simples para organizar a chegada de novos clientes direto no WhatsApp. Faz sentido eu te resumir em poucas linhas?`,
      `Oi! Vi a ${info.empresa} no segmento de ${info.segmento}${citySnippet}. Hoje a maior parte dos clientes novos encontra vocês por indicação, Instagram ou pesquisando no Google?`
    ]
  };

  const pool = variantsByVertical[info.vertical] || variantsByVertical.servicos_locais;
  return pool[hash % pool.length];
}

// ============================================================================
// MÓDULO B — CONVERSATION ENGINE (MEMÓRIA E LEITURA CONTEXTUAL — SEÇÃO 13)
// ============================================================================
function normalizeText(raw = '') {
  return String(raw || '')
    .replace(/[*_~\u200e\u200f]/g, '')
    .toLowerCase()
    .trim();
}

export function resolveDemoLinkForLead(lead = {}, config = {}) {
  const links = config?.demoLinksByNiche || {};
  if (!links || typeof links !== 'object') return null;

  const ctx = `${lead.nicho || lead.segmento || ''} ${lead.nome || ''} ${lead.bio || ''}`.toLowerCase();
  const pick = (key, label) => {
    const url = typeof links[key] === 'string' ? links[key].trim() : '';
    return url ? { key, label, url } : null;
  };

  if (/hamburgu|burger|burguer|smash|lanchonete|lanche|hot\s*dog/.test(ctx)) {
    return pick('hamburgueria', 'hamburgueria') || pick('restaurante', 'delivery') || pick('geral', 'modelo');
  }
  if (/pizzar|pizza|esfih|forneria|cantina|massa/.test(ctx)) {
    return pick('pizzaria', 'pizzaria') || pick('restaurante', 'delivery') || pick('geral', 'modelo');
  }
  if (/a[cç]a[ií]|sorvet|gelat|milk\s*shake|paleta/.test(ctx)) {
    return pick('acai', 'açaí') || pick('restaurante', 'delivery') || pick('geral', 'modelo');
  }
  if (/sushi|japa|temaki|oriental|poke|yakisoba/.test(ctx)) {
    return pick('sushi', 'comida japonesa') || pick('restaurante', 'delivery') || pick('geral', 'modelo');
  }
  if (/padaria|confeitaria|doceria|bolo|cafeteria|café|cafe\b/.test(ctx)) {
    return pick('padaria', 'padaria/confeitaria') || pick('restaurante', 'delivery') || pick('geral', 'modelo');
  }
  if (/restaurante|restatante|marmita|churrasc|delivery|espetinho|bar\b|bistrô|bistro|almoço|comida|lanchonete/.test(ctx)) {
    return pick('restaurante', 'restaurante e delivery') || pick('hamburgueria', 'delivery') || pick('pizzaria', 'delivery') || pick('acai', 'delivery') || pick('geral', 'modelo');
  }
  if (/tabacaria|head\s*shop|hookah|narguile|smoke|adega|bebida|distribuidora/.test(ctx)) {
    return pick('tabacaria', 'tabacaria/adega') || pick('geral', 'modelo');
  }
  if (/barbearia|barber|salão|salao|beleza|esmalteria/.test(ctx)) {
    return pick('barbearia', 'barbearia/salão') || pick('geral', 'modelo');
  }
  if (/clínica|clinica|odonto|dentista|médic|fisioterapia|estética|harmonização|psicolog|nutri/.test(ctx)) {
    return pick('clinica', 'clínica/estética') || pick('geral', 'modelo');
  }
  if (/academia|crossfit|muscula|pilates|studio/.test(ctx)) {
    return pick('academia', 'academia/studio') || pick('geral', 'modelo');
  }
  if (/imobiliária|imobiliaria|imóveis|imoveis|corretor|construtora/.test(ctx)) {
    return pick('imobiliaria', 'imobiliária') || pick('geral', 'modelo');
  }
  if (/energia\s*solar|fotovoltaic|placa\s*solar|painel\s*solar|usina\s*solar|\bsolar\b/.test(ctx)) {
    return pick('energia_solar', 'energia solar') || pick('geral', 'modelo');
  }

  return pick('geral', 'nosso portfólio');
}

export function detectLastAgentQuestionType(lastAssistantMsg = '') {
  const a = normalizeText(lastAssistantMsg);
  if (!a) return 'none';
  if (a.includes('horários livres') || a.includes('opções disponíveis') || (a.includes('1)') && a.includes('2)'))) return 'suggested_calendar_slots';
  if (a.includes('15 a 20 minutos') || a.includes('10 a 15 minutos') || a.includes('disponibilidade em algum momento desta semana') || a.includes('qual horário seria melhor')) return 'offered_meeting';
  if (a.includes('cardápio já pronto como exemplo') || a.includes('cardapio ja pronto como exemplo') || a.includes('modelo já pronto') || a.includes('modelo ja pronto') || a.includes('mostrar um cardápio') || a.includes('mostrar um modelo') || a.includes('mandar um cardápio') || a.includes('mandar um modelo') || a.includes('posso te enviar esse modelo') || a.includes('posso enviar esse modelo') || a.includes('posso te mandar esse modelo')) return 'asked_to_show_demo';
  if (a.includes('prévia visual') || a.includes('previa visual') || a.includes('prévia gratuita') || a.includes('previa gratuita') || a.includes('prévia personalizada') || a.includes('gostaria de ver') || a.includes('posso montar?') || a.includes('posso preparar para você ver')) return 'offered_free_preview';
  if (a.includes('existe alguém responsável') || a.includes('existe alguem responsavel') || a.includes('alguém adequado para conversar') || a.includes('alguem adequado para conversar')) return 'asked_for_another_responsible';
  if (a.includes('quem cuida dessa parte') || a.includes('administração da') || a.includes('pessoa responsável por avaliar')) return 'asked_if_responsible';
  if (a.includes('catálogo digital') || a.includes('catalogo digital') || a.includes('possuem algum site') || a.includes('possuem alguma página') || a.includes('contam com uma página') || a.includes('página própria') || a.includes('pagina propria') || a.includes('concentram tudo') || a.includes('cardápio digital próprio') || a.includes('cardápio próprio') || a.includes('cardapio proprio') || a.includes('link próprio') || a.includes('possuem algo parecido')) return 'asked_catalog_or_site';
  if (a.includes('utilizam algum sistema') || a.includes('utilizam algum crm') || a.includes('organizam os pedidos') || a.includes('organizar e acompanhar') || a.includes('fazem tudo por aqui mesmo') || a.includes('explicar tudo manualmente')) return 'asked_process_or_crm';
  if (a.includes('instagram, google ou indicação') || a.includes('como os clientes encontram') || a.includes('como os clientes costumam chegar') || a.includes('chega pelo instagram')) return 'asked_acquisition_channel';
  if (a.includes('considerar algo assim') || a.includes('seria interessante para vocês') || a.includes('ajudaria na rotina') || a.includes('faz sentido para')) return 'asked_if_opportunity_makes_sense';
  if (a.includes('posso te explicar') || a.includes('posso explicar')) return 'asked_permission_to_explain';
  return 'general';
}

export function analyzeConversationContext({ message = '', history = [], lead = {} }) {
  const rawText = String(message || '').trim();
  const t = normalizeText(rawText);
  const leadIntel = analyzeLeadIntelligence(lead);

  const assistantMsgs = (history || []).filter(m => m.role === 'assistant').map(m => String(m.content || m.text || ''));
  const lastAssistantMsg = assistantMsgs.length > 0 ? assistantMsgs[assistantMsgs.length - 1] : '';
  const allAssistantText = normalizeText(assistantMsgs.join(' \n '));
  const lastQuestionType = detectLastAgentQuestionType(lastAssistantMsg);

  const stateFlags = {
    hasRequestedAttendant: Boolean(lead.pediuAtendente) || allAssistantText.includes('falar com um atendente') || allAssistantText.includes('falar com atendente'),
    hasConfirmedResponsible: Boolean(lead.responsavelIdentificado),
    hasAskedResponsible: Boolean(lead.perguntouResponsavel) || allAssistantText.includes('quem cuida dessa parte') || allAssistantText.includes('responsável por avaliar') || allAssistantText.includes('existe alguém responsável'),
    hasAskedChannel: allAssistantText.includes('instagram, google ou indicação') || allAssistantText.includes('como os clientes encontram') || allAssistantText.includes('chega pelo instagram'),
    hasAskedCatalogOrProcess: allAssistantText.includes('catálogo') || allAssistantText.includes('cardápio') || allAssistantText.includes('página própria') || allAssistantText.includes('pagina propria') || allAssistantText.includes('concentram tudo') || allAssistantText.includes('utilizam algum') || allAssistantText.includes('organizam os'),
    hasPresentedOpportunity: Boolean(lead.oportunidadeApresentada) || allAssistantText.includes('uma oportunidade interessante seria') || allAssistantText.includes('uma oportunidade seria') || allAssistantText.includes('imagine seu cliente'),
    hasOfferedPreview: Boolean(lead.previaOferecida) || allAssistantText.includes('prévia visual') || allAssistantText.includes('previa visual') || allAssistantText.includes('prévia gratuita') || allAssistantText.includes('previa gratuita'),
    hasOfferedMeeting: Boolean(lead.reuniaoOferecida) || allAssistantText.includes('15 a 20 minutos') || allAssistantText.includes('10 a 15 minutos'),
    hasExplainedService: Boolean(lead.explicouServico) || allAssistantText.includes('funciona assim:') || allAssistantText.includes('para montar o da'),
    hasAskedToShowDemo: Boolean(lead.perguntouMostrarExemplo) || allAssistantText.includes('como exemplo') || allAssistantText.includes('modelo pronto') || allAssistantText.includes('posso te mostrar um cardápio') || allAssistantText.includes('posso te mandar um cardápio') || allAssistantText.includes('tenho uma prévia') || allAssistantText.includes('prévia de como poderia ficar'),
    hasSentDemoLink: Boolean(lead.linkModeloEnviado) || /https?:\/\//i.test(allAssistantText)
  };

  // 1. Cartão de contato vCard
  if (rawText.includes('BEGIN:VCARD') || t.includes('begin:vcard')) {
    return { intent: 'vcard_received', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 2. Pedido explícito de descadastro / bloqueio / reclamação (Regra 16)
  if (
    t.includes('não agendei') || t.includes('nao agendei') || t.includes('pode cancelar') ||
    t.includes('vou bloquear') || t.includes('vou e bloquear') || t.includes('para de mandar') ||
    t.includes('pare de mandar') || t.includes('me tira da lista') || t.includes('não quero receber') ||
    t.includes('nao quero receber') || t.includes('não me mande mais') || t.includes('nao me mande mais') ||
    t.includes('descadastrar') || t.includes('remover meu número') || t.includes('remover meu numero')
  ) {
    return { intent: 'unsubscribe_stop', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 3. SEÇÃO 12 — Número errado / Negócio inexistente / Pessoa sem relação com a empresa (OBRIGATÓRIO)
  const isWrongNumberOrInvalidLead = (
    t.includes('não tenho esse estabelecimento') || t.includes('nao tenho esse estabelecimento') ||
    t.includes('não tenho estabelecimento') || t.includes('nao tenho estabelecimento') ||
    t.includes('pessoa errada') || t.includes('número errado') || t.includes('numero errado') ||
    t.includes('mandou errado') || t.includes('engano') && (t.includes('número') || t.includes('numero') || t.includes('não sou') || t.includes('nao sou') || t.includes('aqui é') || t.includes('aqui e')) ||
    t.includes('não trabalho nessa empresa') || t.includes('nao trabalho nessa empresa') ||
    t.includes('não trabalho mais lá') || t.includes('nao trabalho mais la') || t.includes('saí da empresa') ||
    t.includes('esse número é pessoal') || t.includes('esse numero e pessoal') ||
    t.includes('número pessoal') || t.includes('numero pessoal') || t.includes('número particular') || t.includes('numero particular') ||
    t.includes('não sou empresário') || t.includes('nao sou empresario') || t.includes('não sou empresária') ||
    t.includes('não tenho empresa') || t.includes('nao tenho empresa') ||
    t.includes('não tenho esse tipo de negócio') || t.includes('nao tenho esse tipo de negocio') ||
    t.includes('não tenho negócio') || t.includes('nao tenho negocio') ||
    t.includes('fechou a loja') || t.includes('fechamos a empresa') || t.includes('encerrei as atividades') || t.includes('não existe mais')
  );
  if (isWrongNumberOrInvalidLead) {
    return { intent: 'wrong_number_disqualified', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 4. Saudação automática / URA / menu do WhatsApp Business / cardápio automático do cliente
  const hasEmojiMenu = /[1-9]\uFE0F?\u20E3/.test(rawText);
  const hasNumberedList = (rawText.match(/(?:^|\n)\s*(?:[*_~]*[1-9](?:\uFE0F?\u20E3|\s*[-.)\]])|op[çc][ãa]o\s*[1-9])/gim) || []).length >= 2;
  const hasExternalMenuLink = /(?:instadelivery\.com|menudino\.com|anota\.ai|goomer\.app|ola\.click|cardapioweb|pedir\.site|linktr\.ee|ifood\.com\.br)/i.test(t);
  const isAutoWelcomeOrBot = (
    hasEmojiMenu || hasNumberedList || hasExternalMenuLink ||
    /\bbem[-\s]?vind[oa]/i.test(t) ||
    /obrigad[oa]\s+pelo?\s+(?:seu\s+)?contato/i.test(t) ||
    /obrigad[oa]\s+por\s+entrar\s+em\s+contato/i.test(t) ||
    t.includes('agradece seu contato') || t.includes('agradece o seu contato') || t.includes('agradecemos sua mensagem') ||
    t.includes('agradecemos seu contato') || t.includes('que bom receber sua mensagem') ||
    t.includes('assistente virtual') || t.includes('atendente virtual') || t.includes('assistente de atendimento') ||
    t.includes('atendimento automático') || t.includes('atendimento automatico') ||
    t.includes('atendimento está temporariamente') || t.includes('atendimento esta temporariamente') ||
    t.includes('estamos com alta demanda') || t.includes('estamos ausentes no momento') ||
    t.includes('retornaremos assim que possível') || t.includes('retornaremos assim que possivel') ||
    t.includes('entraremos em contato assim que possível') || t.includes('não estamos disponíveis no momento') ||
    t.includes('nosso horário de funcionamento') || t.includes('nosso horário de atendimento') ||
    t.includes('farei seu atendimento em alguns minutos') || t.includes('acabei de notificar nossa equipe') ||
    t.includes('trabalhamos com:') || t.includes('para agilizar seu orçamento') ||
    t.includes('para agilizar seu pedido') || t.includes('forma de pagamento:') ||
    t.includes('pedidos favor acessar') || t.includes('acesse nosso cardápio') || t.includes('acesse nosso cardapio') ||
    t.includes('qual é a ocasião') || t.includes('qual e a ocasiao') || t.includes('sua mensagem chegou para mim como indisponível') ||
    t.includes('apps.apple.com') || t.includes('play.google.com') || t.includes('utilize nosso app') ||
    (rawText.length > 260 && (t.includes('horário') || t.includes('horario') || t.includes('endereço') || t.includes('endereco') || t.includes('self service') || t.includes('retirada no balcão')))
  );
  if (isAutoWelcomeOrBot && !t.includes('pode explicar') && !t.includes('como funciona')) {
    return { intent: hasEmojiMenu || hasNumberedList || t.includes('assistente virtual') ? 'active_chatbot_menu' : 'passive_auto_welcome', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 5. Responsável ausente / mensagem encaminhada para equipe ou responsável -> silêncio total!
  const isResponsibleAbsent = (
    (lastQuestionType === 'asked_for_another_responsible' && /\b(n[aã]o|nao|nesse\s+momento\s+n[aã]o|no\s+momento\s+n[aã]o|agora\s+n[aã]o|n[aã]o\s+(?:est[aá]|t[aá]|tem|h[aá])|ningu[eé]m)\b/i.test(t)) ||
    /\b(respons[aá]vel|don[oa]|propriet[aá]ri[oa]|gerente|s[oó]ci[oa]|gestor(?:a)?|diretor(?:a)?|chefe|patr[aã]o|patroa)\b.{0,45}\b(n[aã]o\s+se\s+encontra|n[aã]o\s+(?:est[aá]|t[aá])|saiu|viajou|viajando|f[eé]rias|em\s+reuni[aã]o|em\s+atendimento|atendendo|ocupad[oa]|indispon[ií]vel|ausente|n[aã]o\s+veio|chega\s+mais\s+tarde|s[oó]\s+amanh[aã])/i.test(t) ||
    /\b(n[aã]o\s+se\s+encontra|n[aã]o\s+(?:est[aá]|t[aá])\s+(?:no\s+momento|aqui|presente|na\s+loja|na\s+empresa))/i.test(t) ||
    (/\b(?:passando|passar|repassando|repassar|encaminhando|encaminhei|mostrar|falar\s+com)\s+(?:sua\s+mensagem\s+)?(?:pro|para\s+o|pra|para\s+a)?\s*(?:meu\s+|minha\s+)?(?:chefe|dono|dona|gerente|respons[aá]vel|s[oó]ci[oa]|equipe|loja|setor|administra[çc][aã]o)/i.test(t) && !t.includes('número') && !t.includes('numero') && !t.includes('contato')) ||
    t.includes('já encaminhei') || t.includes('ja encaminhei') ||
    t.includes('encaminhei sua mensagem') || t.includes('encaminhei a mensagem') ||
    t.includes('dará continuidade ao atendimento') || t.includes('dara continuidade ao atendimento') ||
    t.includes('vai dar continuidade') || t.includes('assim que chegar') || t.includes('passo sua msg') || t.includes('passo sua mensagem') ||
    t.includes('vou passar sua msg') || t.includes('vou passar sua mensagem') || t.includes('vou repassar') ||
    t.includes('deixo o recado') || t.includes('vou deixar o recado') || t.includes('anotei seu recado')
  );
  if (isResponsibleAbsent) {
    return { intent: 'responsible_absent', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 6. Funcionário vai passar número/contato do chefe
  if (
    /(?:passar|mandar|enviar|te\s+dar)\s+(?:o\s+)?(?:n[uú]mero|contato|whats|whatsapp|zap|telefone)\s+(?:do|da)\s+(?:meu\s+|minha\s+)?(?:chefe|dono|dona|gerente|respons[aá]vel|s[oó]ci[oa])/i.test(t) ||
    t.includes('número do meu chefe') || t.includes('numero do meu chefe') || t.includes('olha com ele') || t.includes('olha com ela')
  ) {
    return { intent: 'passing_boss_contact', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 6.5. Se a pessoa diz explicitamente "Não sou o/a responsável / sou apenas atendente" (ANTES da checagem de ferramenta!)
  if (
    (lastQuestionType === 'asked_if_responsible' && /^(n[aã]o|nao)\b/i.test(t) && !t.includes('interesse')) ||
    /n[aã]o\s+sou\s+[oa]?\s*respons[aá]vel/i.test(t) ||
    t.includes('sou apenas atendente') || t.includes('sou da recepção') || t.includes('sou da recepcao') ||
    t.includes('sou funcionári') || t.includes('sou funcionari')
  ) {
    return { intent: 'not_responsible_gatekeeper', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 7. INTELIGÊNCIA CONTEXTUAL CRÍTICA (Seção 13):
  // Se a última pergunta foi "Vocês possuem site/catálogo/sistema?" e o lead responde "Não, fazemos tudo por aqui mesmo" -> NÃO É RECUSA! É DOR IDENTIFICADA!
  const isAnsweringToolQuestionNegatively =
    (lastQuestionType === 'asked_catalog_or_site' || lastQuestionType === 'asked_process_or_crm') &&
    (/\b(n[aã]o|nao|ainda\s+n[aã]o|ainda\s+nao|por\s+aqui\s+mesmo|tudo\s+pelo\s+whats|tudo\s+no\s+whats|manual|no\s+caderno|na\s+planilha|s[oó]\s+instagram|so\s+instagram|somente\s+pelo\s+instagram|s[oó]\s+pelo\s+instagram|somente\s+pelo\s+whats|s[oó]\s+pelo\s+whats|instagram\s+e\s+whats|whats\w*\s+e\s+instagram|s[oó]\s+ifood)\b/i.test(t)) &&
    !t.includes('interesse') && !t.includes('não quero') && !t.includes('nao quero');

  if (isAnsweringToolQuestionNegatively) {
    return { intent: 'no_tool_manual_whatsapp', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 9. Pedido de apresentação / proposta / portfólio (Seção 11 — mesmo se vier junto com "por agora não dá" ou "nap tenho interesse mas manda")
  if (
    t.includes('manda uma apresentação') || t.includes('manda apresentação') || t.includes('manda apresentacao') ||
    t.includes('manda sua proposta') || t.includes('manda a proposta') || t.includes('manda proposta') ||
    t.includes('envia a proposta') || t.includes('envia sua proposta') || t.includes('portfólio') || t.includes('portfolio') ||
    t.includes('manda o material') || t.includes('me manda material')
  ) {
    return { intent: 'objection_send_presentation', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 10. Recusa clara ou recusa educada ("Não tenho interesse", "Não consigo falar sobre esse assunto", "Nesse momento não", "Não quero") — NUNCA insistir!
  const isClearRefusal = (
    /\b(n[aã]o|nap|nao|n|nn|num)\s+(?:tenho\s+interesse|temos\s+interesse|quero|queremos|preciso|precisamos|estou\s+interessad|estamos\s+interessad|consigo\s+falar|posso\s+falar|d[aá]\s+pra\s+falar|da\s+pra\s+falar|tenho\s+como|vou\s+querer|vamos\s+querer|me\s+interessa|nos\s+interessa)\b/i.test(t) ||
    t.includes('sem interesse') || t.includes('dispenso') ||
    t.includes('não consigo falar') || t.includes('nao consigo falar') ||
    t.includes('não posso falar') || t.includes('nao posso falar') ||
    t.includes('falar sobre esse assunto') && /\b(n[aã]o|nao)\b/.test(t) ||
    t.includes('no momento não') || t.includes('no momento nao') ||
    t.includes('nesse momento não') || t.includes('nesse momento nao') ||
    t.includes('por enquanto não') || t.includes('por enquanto nao') ||
    t.includes('agora não') || t.includes('agora nao') ||
    t.includes('desculpe, não') || t.includes('desculpa, não') ||
    t.includes('desculpe, nao') || t.includes('desculpa, nao') ||
    t.includes('obrigado, não') || t.includes('obrigada, não') ||
    t.includes('obrigado mas não') || t.includes('obrigada mas não') ||
    t === 'não obrigado' || t === 'nao obrigado' || t === 'não, obrigado' || t === 'nao, obrigado' ||
    ((t === 'não' || t === 'nao') && (lastQuestionType === 'asked_permission_to_explain' || lastQuestionType === 'offered_free_preview' || lastQuestionType === 'offered_meeting' || lastQuestionType === 'asked_if_opportunity_makes_sense' || lastQuestionType === 'asked_to_show_demo'))
  );
  if (isClearRefusal) {
    return { intent: 'clear_refusal', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 11. Já tem alguém cuidando / olhando isso
  if (
    t.includes('pessoa olhando') || t.includes('alguém olhando') || t.includes('alguem olhando') ||
    t.includes('pessoa fazendo') || t.includes('alguém fazendo') || t.includes('já contratei') || t.includes('ja contratei') ||
    t.includes('agência cuidando') || t.includes('agencia cuidando')
  ) {
    return { intent: 'objection_already_has_someone', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 12. Objeções Clássicas ("Já tenho site", "Já tenho Instagram", "Já tenho sistema", "Está caro", "Não tenho tempo", "Vou pensar", "Quanto custa?")
  if (
    t.includes('outro faz mais barato') || t.includes('outro profissional faz mais barato') ||
    t.includes('mais barato com outro') || t.includes('cobra menos') || t.includes('cobram menos') ||
    t.includes('achei mais barato') || t.includes('concorrente faz') ||
    (t.includes('outro profissional') && (t.includes('barato') || t.includes('menor') || t.includes('menos')))
  ) {
    return { intent: 'objection_cheaper_competitor', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    t.includes('quero fechar') || t.includes('vamos fechar') || t.includes('como pago') || t.includes('chave pix') ||
    t.includes('manda o pix') || t.includes('fechar com vocês') || t.includes('fechar com voces') ||
    t.includes('faz um desconto') || t.includes('dá desconto') || t.includes('da desconto') ||
    t.includes('consegue fazer mais barato') || t.includes('dá pra fazer mais barato') || t.includes('da pra fazer mais barato') ||
    t.includes('reclamar') || t.includes('absurdo') || t.includes('falta de respeito')
  ) {
    return { intent: 'human_handoff_priority', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    (t.includes('já tenho instagram') || t.includes('ja tenho instagram') || t.includes('já temos instagram') || t.includes('ja temos instagram') || t.includes('só uso instagram') || t.includes('so uso instagram') || t.includes('uso só instagram') || t.includes('so instagram') || t.includes('só instagram')) &&
    !t.includes('site')
  ) {
    return { intent: 'objection_has_instagram', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('já tenho site') || t.includes('ja tenho site') || t.includes('já temos site') || t.includes('ja temos site') || t.includes('temos site') || t.includes('já possuímos site')) {
    return { intent: 'objection_has_site', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('já tenho sistema') || t.includes('ja tenho sistema') || t.includes('já temos sistema') || t.includes('ja temos sistema') || t.includes('temos sistema') || t.includes('uso sistema') || t.includes('já uso crm') || t.includes('ja uso crm')) {
    return { intent: 'objection_has_system', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    t.includes('pagar somente depois') || t.includes('só pago depois') || t.includes('so pago depois') ||
    t.includes('medo de perder dinheiro') || t.includes('não conheço a empresa') || t.includes('nao conheco a empresa') ||
    t.includes('receio de investir') || t.includes('como sei que') || t.includes('só pago quando ficar pronto')
  ) {
    return { intent: 'objection_financial_distrust', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('outras prioridades') || t.includes('coisas mais importantes') || t.includes('não é prioridade') || t.includes('nao e prioridade')) {
    return { intent: 'objection_priority', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('não tenho dinheiro') || t.includes('nao tenho dinheiro') || t.includes('sem dinheiro') || t.includes('apertado agora') || t.includes('sem caixa')) {
    return { intent: 'objection_no_budget_now', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('sócio') || t.includes('socio') || t.includes('minha esposa') || t.includes('meu marido') || t.includes('conversar com a equipe') || t.includes('falar com meu pai') || t.includes('ver com ele')) {
    return { intent: 'objection_talk_to_partner', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('não vejo necessidade') || t.includes('nao vejo necessidade') || t.includes('não preciso disso') || t.includes('nao preciso disso') || t.includes('estamos bem assim') || t.includes('tá bom assim') || t.includes('ta bom assim')) {
    return { intent: 'objection_no_need', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('deixar para depois') || t.includes('deixar pra depois') || t.includes('mês que vem') || t.includes('mes que vem') || t.includes('mais tarde eu vejo') || t.includes('ano que vem')) {
    return { intent: 'objection_postpone', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('pesquisando outras') || t.includes('outros orçamentos') || t.includes('outros orcamentos') || t.includes('vendo outra empresa') || t.includes('comparando') || t.includes('outra agência')) {
    return { intent: 'objection_comparing_competitors', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('diferencial') || t.includes('por que vocês') || t.includes('por que voces') || t.includes('o que vocês têm de diferente') || t.includes('melhor que os outros')) {
    return { intent: 'objection_what_is_differential', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('tá caro') || t.includes('ta caro') || t.includes('está caro') || t.includes('esta caro') || t.includes('muito caro') || t.includes('ficou caro') || t.includes('achei caro') || t.includes('sem orçamento') || t.includes('sem verba')) {
    return { intent: 'objection_expensive', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    t.includes('não tenho tempo') || t.includes('nao tenho tempo') || t.includes('estou sem tempo') ||
    t.includes('to sem tempo') || t.includes('tô sem tempo') || t.includes('por agora não dá') ||
    t.includes('por agora nao da') || t.includes('agora não dá') || t.includes('agora nao da') ||
    t.includes('correria agora') || t.includes('muito corrido') || t.includes('dia corrido') ||
    t.includes('amanhã conversamos') || t.includes('amanha conversamos') || t.includes('falamos amanhã') || t.includes('falamos amanha') ||
    t.includes('depois conversamos') || t.includes('mais tarde conversamos') || t.includes('estou ocupado') || t.includes('tô ocupado') || t.includes('to ocupado') ||
    t.includes('mais pra frente') || t.includes('outro momento')
  ) {
    return { intent: 'objection_no_time', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (t.includes('vou pensar') || t.includes('pensar melhor') || t.includes('vou avaliar') || t.includes('vou analisar') || t.includes('depois vejo')) {
    return { intent: 'objection_will_think', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    /\bquanto\s+(custa|fica|é|e|sai|seria|cobram|cobra|vale)\b/i.test(t) ||
    /\b(qual\s+(?:seria\s+)?(?:o\s+|um\s+)?(?:valor|pre[çc]o|custo|investimento)|custo|valores|pre[çc]o|tabela\s+de\s+pre[çc]o|mensalidade|condi[çc][õo]es)\b/i.test(t)
  ) {
    return { intent: 'objection_price_question', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 13. Perguntas diretas de escopo (ex: "só fazem pra loja física?", "fazem catálogo / sistema / crm?")
  if (
    t.includes('loja física') || t.includes('loja fisica') || t.includes('loja online') || t.includes('loja virtual') ||
    t.includes('ecommerce') || t.includes('e-commerce') ||
    ((t.includes('só fazem') || t.includes('so fazem') || t.includes('vocês fazem') || t.includes('voces fazem') || t.includes('trabalham com')) && t.includes('?') && !t.includes('prévia') && !t.includes('previa'))
  ) {
    return { intent: 'direct_scope_question', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 14. Confirmação explícita de horário da agenda (Seção 10 — SOMENTE se já sugerimos/oferecemos reunião e SEM negação!)
  const hasScheduleNegation = /\b(n[aã]o|nao|nap|nunca|sem\s+tempo|depois|proposta|portf[oó]lio|cancel|bloque|imposs[ií]vel|correria|ocupad|dificil|dif[ií]cil)\b/i.test(t);
  const hasExplicitHour = /\b([01]?\d|2[0-3])\s*(h|hs|hrs|horas)\b/i.test(t) || /\b([01]?\d|2[0-3]):[0-5]\d\b/.test(t) || /\b(às|as)\s*([01]?\d|2[0-3])\b/i.test(t);
  const picksSlotOption = lastQuestionType === 'suggested_calendar_slots' && (/\b(op[çc][ãa]o\s*[123]|primeir[oa]|segund[oa]|terceir[oa])\b/i.test(t) || /^[123]$/.test(t));
  if (
    !hasScheduleNegation &&
    (lastQuestionType === 'suggested_calendar_slots' || lastQuestionType === 'offered_meeting' || stateFlags.hasOfferedMeeting) &&
    (picksSlotOption || hasExplicitHour || /\b(segunda|terça|terca|quarta|quinta|sexta|sábado|sabado)\b/i.test(t) && hasExplicitHour)
  ) {
    return { intent: 'confirms_meeting_slot', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 15. Demonstra interesse em reunião (Etapa 7)
  if (
    !hasScheduleNegation && (
      t.includes('marcar uma reunião') || t.includes('marcar reunião') || t.includes('agendar uma reunião') ||
      t.includes('vamos conversar') || t.includes('prefiro conversar') ||
      (lastQuestionType === 'offered_meeting' && /\b(sim|claro|tenho|pode\s+ser|topo|vamos|bora|essa\s+semana|manhã|manha|tarde)\b/i.test(t))
    )
  ) {
    return { intent: 'wants_meeting', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 16. Cliente pediu para mandar a prévia / respondeu "pode mandar a prévia" / "pode sim" / "sim"
  // Se ainda não enviamos o link da prévia pronta do nicho, envia o link pronto na hora!
  const asksReadyPreview =
    t.includes('prévia') || t.includes('previa') ||
    t.includes('modelo') || t.includes('amostra') || t.includes('exemplo');

  if (asksReadyPreview && !stateFlags.hasSentDemoLink) {
    return { intent: 'simple_positive_open', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // Se o cliente JÁ viu a prévia pronta e pede explicitamente uma prévia personalizada da própria empresa:
  if (
    stateFlags.hasSentDemoLink &&
    (t.includes('prévia do meu') || t.includes('previa do meu') || t.includes('prévia da minha') || t.includes('previa da minha') || t.includes('prévia gratuita') || t.includes('previa gratuita') || t.includes('teste grátis') || t.includes('teste gratis'))
  ) {
    return { intent: 'accepts_free_preview', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 16.5. Cliente perguntou "como seria?" / "como funciona?" / "pode sim, como seria?" -> EXPLICAR DIRETO sem se reapresentar!
  if (
    t.includes('como seria') || t.includes('como funciona') || t.includes('como é feito') || t.includes('como e feito') ||
    t.includes('como que funciona') || t.includes('como que é') || t.includes('como que e') ||
    t.includes('o que precisa') || t.includes('quais informações') || t.includes('quais informacoes') ||
    t.includes('me explica') || t.includes('pode explicar como')
  ) {
    return { intent: 'asks_how_it_works', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 16.6. Cliente respondeu "pode", "pode sim", "oi pode sim", "sim", "manda", "quero ver" antes de receber o link do modelo -> enviar o link do modelo pronto do nicho na hora!
  const hasNegationWord = /\b(n[aã]o|nao|nap|nunca|sem\s+interesse|agora\s+n[aã]o|depois)\b/i.test(t);
  const isShortPositiveOpen = (
    !hasNegationWord &&
    !stateFlags.hasSentDemoLink &&
    lastQuestionType !== 'asked_if_responsible' &&
    lastQuestionType !== 'asked_catalog_or_site' &&
    lastQuestionType !== 'asked_process_or_crm' &&
    lastQuestionType !== 'offered_meeting' &&
    lastQuestionType !== 'suggested_calendar_slots' &&
    /\b(pode|pode\s+sim|pode\s+mandar|pode\s+enviar|pode\s+mostrar|pode\s+apresentar|manda|manda\s+a[ií]|claro|quero\s+ver|quero\s+sim|bora|sim)\b/i.test(t)
  );
  if (isShortPositiveOpen) {
    return { intent: 'simple_positive_open', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 16.7. Cliente reagiu positivamente depois de ver o link do modelo pronto -> avançar para coleta de dados da prévia!
  if (
    stateFlags.hasSentDemoLink &&
    !lead.previaSolicitada &&
    /\b(gostei|top|muito\s+bom|legal|show|bacana|bonito|interessante|quero|pode\s+fazer|vamos|sim|adorei|curti)\b/i.test(t)
  ) {
    return { intent: 'liked_demo_ready_for_data', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 17. Confirma que É o responsável pelo negócio (Etapa 2)
  if (
    (lastQuestionType === 'asked_if_responsible' && /\b(sim|sou\s+eu|eu\s+mesm[oa]|isso|exato|comigo|propriet[aá]ri[oa]|don[oa]|s[oó]ci[oa]|gerente|eu\s+que\s+cuido)\b/i.test(t)) ||
    t.includes('sou eu mesmo') || t.includes('sou o responsável') || t.includes('sou a responsável') ||
    t.includes('sou o dono') || t.includes('sou a dona') || t.includes('sou o proprietário') || t.includes('eu que cuido')
  ) {
    return { intent: 'confirmed_is_responsible', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 18. Revelação de dor / canal / rotina (Etapa 3 & 4 — exemplos exatos da Seção 7!)
  if (
    t.includes('ifood') || t.includes('rappi') || t.includes('99food') || t.includes('aiqfome') ||
    t.includes('aplicativo de entrega') || t.includes('taxa alta') || t.includes('terceiros') ||
    t.includes('não temos nosso próprio') || t.includes('nao temos nosso proprio') || t.includes('não temos próprio') || t.includes('nao temos proprio')
  ) {
    return { intent: 'pain_delivery_platform', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    t.includes('difícil acompanhar') || t.includes('dificil acompanhar') || t.includes('muitos leads') ||
    t.includes('muitas mensagens') || t.includes('perde contato') || t.includes('esquece de responder') ||
    t.includes('correria') || t.includes('não damos conta') || t.includes('nao damos conta')
  ) {
    return { intent: 'pain_lead_tracking_overload', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    t.includes('perguntam os preços') || t.includes('perguntam preço') || t.includes('perguntam valor') ||
    t.includes('responder um por um') || t.includes('mandar foto') || t.includes('explicar tudo') ||
    t.includes('muita pergunta repetida')
  ) {
    return { intent: 'pain_manual_price_inquiries', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }
  if (
    t.includes('instagram') || t.includes('google') || t.includes('indicação') || t.includes('indicacao') ||
    t.includes('boca a boca') || t.includes('redes sociais') || t.includes('anúncio') || t.includes('anuncio') || t.includes('tráfego')
  ) {
    return { intent: 'answered_acquisition_channel', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  // 19. Resposta positiva / abertura de interesse
  if (
    t.includes('fique a vontade') || t.includes('fique à vontade') || t.includes('pode explicar') ||
    t.includes('como funciona') || t.includes('como seria') ||
    /\b(sim|pode|claro|quero|interessante|gostei|faz\s+sentido|seria\s+bom|ajudaria|legal|bacana|com\s+certeza|bora|ok|beleza)\b/i.test(t)
  ) {
    return { intent: 'positive_open', lastQuestionType, leadIntel, stateFlags, rawText, t };
  }

  return { intent: 'neutral_reply', lastQuestionType, leadIntel, stateFlags, rawText, t };
}

// ============================================================================
// MÓDULO E — QUALIFICAÇÃO 0–100 & CRM SYNC (SEÇÕES 14 E 15)
// ============================================================================
export function calculateLeadQualification(lead = {}) {
  // Regra obrigatória Seção 14: recusa, número errado ou descadastro prevalece sobre qualquer pontuação!
  if (lead.numeroIncorreto || lead.doNotContact || lead.etapaFunil === 'SEM_INTERESSE' || lead.etapaFunil === 'NUMERO_INCORRETO' || lead.status === 'PERDIDO') {
    return {
      pontuacao: 0,
      temperatura: lead.numeroIncorreto ? 'Lead inválido' : 'Lead perdido',
      breakdown: {
        responsavelIdentificado: 0,
        necessidadeIdentificada: 0,
        interesseSolucao: 0,
        intencaoMelhorar: 0,
        previaSolicitada: 0,
        interesseReuniao: 0
      }
    };
  }

  const breakdown = {
    responsavelIdentificado: lead.responsavelIdentificado ? 15 : 0,
    necessidadeIdentificada: (lead.necessidadeIdentificada || lead.principalDor) ? 20 : 0,
    interesseSolucao: lead.interesseConhecerSolucao ? 20 : 0,
    intencaoMelhorar: lead.intencaoMelhorarOperacao ? 15 : 0,
    previaSolicitada: lead.previaSolicitada ? 15 : 0,
    interesseReuniao: (lead.reuniaoSolicitada || lead.reuniaoAgendada) ? 15 : 0
  };

  const pontuacao = Math.min(
    100,
    breakdown.responsavelIdentificado +
    breakdown.necessidadeIdentificada +
    breakdown.interesseSolucao +
    breakdown.intencaoMelhorar +
    breakdown.previaSolicitada +
    breakdown.interesseReuniao
  );

  let temperatura = 'Lead frio';
  if (pontuacao >= 75) temperatura = 'Lead quente';
  else if (pontuacao >= 50) temperatura = 'Lead qualificado';
  else if (pontuacao >= 25) temperatura = 'Lead em desenvolvimento';

  return { pontuacao, temperatura, breakdown };
}

export function syncLeadCrmFields(lead = {}, updates = {}, incomingMsg = '', botReply = '') {
  if (!lead || typeof lead !== 'object') return lead;
  const intel = analyzeLeadIntelligence(lead);

  Object.assign(lead, updates);

  // Garante todos os campos exigidos na Seção 15 sem duplicar registros
  lead.nome = lead.nome || 'Empresa não informada';
  lead.nomeContato = lead.nomeContato || lead.contato || '';
  lead.telefone = lead.telefone || lead.whatsapp || 'não informado';
  lead.nicho = lead.nicho || intel.segmento;
  lead.cidade = lead.cidade || intel.cidade;
  lead.responsavelDecisao = lead.responsavelDecisao || (lead.responsavelIdentificado ? (lead.nomeContato || 'Confirmado no WhatsApp') : 'Em identificação');
  lead.origem = lead.origem || 'google_maps';
  lead.presencaDigital = lead.presencaDigital || intel.digitalPresenceSummary;
  lead.site = lead.site || 'não informado';
  lead.necessidadeIdentificada = lead.necessidadeIdentificada || '';
  lead.principalDor = lead.principalDor || lead.necessidadeIdentificada || '';
  lead.solucaoInteresse = lead.solucaoInteresse || intel.suggestedCoreService;
  if (!Array.isArray(lead.objecoesApresentadas)) lead.objecoesApresentadas = [];
  if (incomingMsg) lead.ultimaMensagemCliente = incomingMsg;
  lead.etapaFunil = lead.etapaFunil || 'EM_CONVERSA';
  lead.previaSolicitada = Boolean(lead.previaSolicitada);
  lead.previaEntregue = Boolean(lead.previaEntregue);
  lead.reuniaoSolicitada = Boolean(lead.reuniaoSolicitada);
  lead.reuniaoAgendada = Boolean(lead.reuniaoAgendada);
  lead.dataReuniao = lead.dataReuniao || null;
  lead.statusAtendimento = lead.statusAtendimento || (lead.pausarBot ? 'Aguardando consultor humano' : 'Atendimento IA Consultivo');
  lead.proximaAcao = lead.proximaAcao || 'Aguardar resposta do lead';
  lead.ultimoContatoAt = new Date().toISOString();

  // Histórico isolado por lead (evita misturar conversas entre contatos!)
  if (!Array.isArray(lead.conversationHistory)) lead.conversationHistory = [];
  if (incomingMsg) {
    lead.conversationHistory.push({
      role: 'user',
      content: incomingMsg,
      at: new Date().toISOString()
    });
  }
  if (botReply && !botReply.startsWith('[')) {
    const cleanReply = botReply.replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '').replace(/\n?---SPLIT---\n?/g, '\n\n').trim();
    if (cleanReply) {
      lead.conversationHistory.push({
        role: 'assistant',
        content: cleanReply,
        at: new Date().toISOString()
      });
    }
  }
  if (lead.conversationHistory.length > 40) {
    lead.conversationHistory = lead.conversationHistory.slice(-40);
  }

  // Calcula pontuação 0-100 e temperatura
  const qual = calculateLeadQualification(lead);
  lead.pontuacao = qual.pontuacao;
  lead.score = qual.pontuacao;
  lead.temperatura = qual.temperatura;
  lead.qualificacaoDetalhes = qual.breakdown;

  // Atualiza status macro do CRM sem sobrescrever FECHADO/CONVERTIDO
  const currentMacro = String(lead.status || '').toUpperCase();
  if (!['FECHADO', 'VENDIDO', 'CONVERTIDO'].includes(currentMacro)) {
    if (lead.numeroIncorreto || lead.etapaFunil === 'SEM_INTERESSE' || lead.etapaFunil === 'NUMERO_INCORRETO') {
      lead.status = 'PERDIDO';
    } else if (lead.reuniaoAgendada || lead.previaSolicitada || qual.pontuacao >= 75) {
      lead.status = 'QUENTE';
    } else if (qual.pontuacao >= 50) {
      lead.status = 'NEGOCIANDO';
    } else if (incomingMsg) {
      lead.status = 'RESPONDIDO';
    }
  }

  // Gera resumo executivo conciso da conversa
  const parts = [`Etapa: ${lead.etapaFunil}`];
  if (lead.responsavelIdentificado) parts.push(`Decisor: ${lead.responsavelDecisao}`);
  if (lead.principalDor) parts.push(`Dor: ${lead.principalDor}`);
  if (lead.solucaoInteresse) parts.push(`Solução: ${lead.solucaoInteresse}`);
  if (lead.objecoesApresentadas.length > 0) parts.push(`Objeções: ${lead.objecoesApresentadas.join(', ')}`);
  if (lead.previaSolicitada) parts.push('Prévia gratuita solicitada');
  if (lead.reuniaoAgendada && lead.dataReuniao) parts.push(`Reunião confirmada (${lead.dataReuniao})`);
  lead.resumoConversa = parts.join(' | ');

  return lead;
}

function addObjectionOnce(lead, label) {
  if (!lead || typeof lead !== 'object') return;
  if (!Array.isArray(lead.objecoesApresentadas)) lead.objecoesApresentadas = [];
  if (!lead.objecoesApresentadas.includes(label)) lead.objecoesApresentadas.push(label);
}

// ============================================================================
// MÓDULO G — HUMAN HANDOFF BRIEFING
// ============================================================================
export function buildHumanHandoffSummary(lead = {}, reason = 'INTERESSE_QUALIFICADO') {
  const header = reason === 'PREVIA_SOLICITADA'
    ? '🎨 *PRÉVIA GRATUITA SOLICITADA — ALPHA VORTEX*'
    : reason === 'REUNIAO_CONFIRMADA'
      ? '📅 *APRESENTAÇÃO COMERCIAL AGENDADA — ALPHA VORTEX*'
      : reason === 'APRESENTACAO_SOLICITADA'
        ? '📋 *APRESENTAÇÃO / PROPOSTA SOLICITADA — ALPHA VORTEX*'
        : '🚨 *OPORTUNIDADE QUALIFICADA — ALPHA VORTEX*';

  return [
    header,
    `• *Empresa:* ${lead.nome || 'Não informada'}`,
    `• *Segmento:* ${lead.nicho || 'Não informado'} (${lead.cidade || 'Região'})`,
    `• *Responsável:* ${lead.responsavelDecisao || lead.nomeContato || 'Em conversa'}`,
    `• *Telefone:* ${lead.whatsapp || lead.telefone || ''}`,
    `• *Dor Identificada:* ${lead.principalDor || lead.necessidadeIdentificada || 'Interesse direto na estrutura'}`,
    `• *Solução de Interesse:* ${lead.solucaoInteresse || 'Solução digital personalizada'}`,
    `• *Pontuação:* ${lead.pontuacao ?? 0}/100 (${lead.temperatura || 'Qualificado'})`,
    lead.dataReuniao ? `• *Horário Confirmado:* ${lead.dataReuniao}` : null,
    `• *Próxima Ação:* ${lead.proximaAcao || 'Assumir conversa comercial'}`
  ].filter(Boolean).join('\n');
}

// ============================================================================
// MÓDULOS C & D — SALES STRATEGY + CONVERSION ENGINE (ORQUESTRADOR PRINCIPAL)
// ============================================================================
export async function processSalesAgentTurn({
  userId,
  message,
  history = [],
  lead = {},
  config = {},
  calendarService = null
}) {
  const ctx = analyzeConversationContext({ message, history, lead });
  const { intent, lastQuestionType, leadIntel, stateFlags, rawText, t } = ctx;
  const { empresa, segmento, cidade, vertical, suggestedCoreService, vocab } = leadIntel;

  // Extrai possível nome de quem está falando ("Me chamo Marcos", "Aqui é a Ana")
  const introMatch = rawText.match(/(?:me\s+chamo|aqui\s+[eé]\s+[oa]?|meu\s+nome\s+[eé])\s+([A-ZÀ-ÿ][a-zà-ÿ]+)/i);
  if (introMatch && introMatch[1] && !/^(atendente|empresa|equipe|assistente)$/i.test(introMatch[1])) {
    lead.nomeContato = introMatch[1].trim();
  }

  // --- CASOS ESPECIAIS DE PROTEÇÃO E HIGIENE ---
  if (intent === 'vcard_received') {
    const fnMatch = rawText.match(/(?:^|\n)FN:([^\r\n]+)/i);
    const telMatch = rawText.match(/waid=(\d+)/i) || rawText.match(/TEL[^:]*:([^\r\n]+)/i);
    const person = fnMatch ? fnMatch[1].trim() : '';
    const phone = telMatch ? telMatch[1].trim() : '';
    const reply = `Perfeito, muito obrigado${person ? ` pelo contato de ${person.split(' ')[0]}` : ' pelo contato'}! Vou falar diretamente por lá. Bom trabalho! 😊 [PAUSE_BOT]`;
    syncLeadCrmFields(lead, {
      responsavelDecisao: [person, phone].filter(Boolean).join(' - ') || 'Contato recebido via vCard',
      contatoResponsavel: [person, phone].filter(Boolean).join(' - '),
      etapaFunil: 'CONTATO_DECISOR_RECEBIDO',
      pausarBot: true,
      proximaAcao: `Chamar o responsável no contato enviado (${phone || person})`,
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'pause_bot' };
  }

  if (intent === 'unsubscribe_stop') {
    addObjectionOnce(lead, 'Solicitou encerramento/descadastro');
    syncLeadCrmFields(lead, {
      doNotContact: true,
      pausarBot: true,
      etapaFunil: 'SEM_INTERESSE',
      motivoPerda: 'Solicitou não receber mensagens',
      proximaAcao: 'Nenhuma — contato bloqueado por solicitação',
      _botReplyDeterministic: true
    }, message, '');
    return { reply: '[SILENT_PAUSE_HUMAN]', intent, action: 'silent_pause' };
  }

  // SEÇÃO 12 — NÚMERO ERRADO / LEAD DESQUALIFICADO (RESPOSTA EXATA OBRIGATÓRIA)
  if (intent === 'wrong_number_disqualified') {
    const reply = `Ah, entendi! Peço desculpas pelo engano e agradeço por avisar. Não vou continuar com a abordagem. [PAUSE_BOT]`;
    syncLeadCrmFields(lead, {
      numeroIncorreto: true,
      doNotContact: true,
      pausarBot: true,
      status: 'PERDIDO',
      etapaFunil: 'NUMERO_INCORRETO',
      motivoPerda: 'Número incorreto / Lead sem relação com a empresa',
      statusAtendimento: 'Encerrado — Número incorreto',
      proximaAcao: 'Nenhuma — contato inválido',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'pause_bot' };
  }

  // SAUDAÇÃO AUTOMÁTICA / ROBÔ DO CLIENTE -> Pede atendente ou responsável 1x; silencia se repetir!
  if (intent === 'active_chatbot_menu' || intent === 'passive_auto_welcome') {
    if (stateFlags.hasRequestedAttendant) {
      syncLeadCrmFields(lead, {
        etapaFunil: 'AGUARDANDO_ATENDENTE',
        _botReplyDeterministic: true
      }, message, '');
      return {
        reply: intent === 'active_chatbot_menu' ? '[SILENT_PAUSE_HUMAN]' : '[IGNORE_AUTO_MESSAGE]',
        intent,
        action: 'ignore_auto'
      };
    }
    const reply = intent === 'active_chatbot_menu'
      ? `Falar com atendente\n---SPLIT---\nOlá! Gostaria de falar com um atendente ou com o responsável pela empresa, por gentileza.`
      : `Olá! Gostaria de falar com um atendente ou com o responsável pela empresa, por gentileza.`;
    syncLeadCrmFields(lead, {
      pediuAtendente: true,
      etapaFunil: 'AGUARDANDO_ATENDENTE',
      proximaAcao: 'Aguardar atendente ou responsável humano assumir',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'responsible_absent') {
    syncLeadCrmFields(lead, {
      pausarBot: true,
      etapaFunil: 'AGUARDANDO_RESPONSAVEL',
      statusAtendimento: 'Aguardando responsável retornar',
      proximaAcao: 'Aguardar retorno do responsável (recado deixado)',
      _botReplyDeterministic: true
    }, message, '');
    return { reply: '[SILENT_PAUSE_HUMAN]', intent, action: 'silent_pause' };
  }

  if (intent === 'passing_boss_contact') {
    const inlinePhone = rawText.match(/(?:\+?55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}/);
    if (inlinePhone) {
      const reply = `Perfeito, muito obrigado pelo contato! Vou falar diretamente por lá. Bom trabalho! 😊 [PAUSE_BOT]`;
      syncLeadCrmFields(lead, {
        contatoResponsavel: inlinePhone[0].trim(),
        responsavelDecisao: inlinePhone[0].trim(),
        pausarBot: true,
        etapaFunil: 'CONTATO_DECISOR_RECEBIDO',
        proximaAcao: `Contatar decisor pelo número ${inlinePhone[0].trim()}`,
        _botReplyDeterministic: true
      }, message, reply);
      return { reply, intent, action: 'pause_bot' };
    }
    const reply = `Perfeito, muito obrigado! Pode me mandar o contato dele por aqui que eu chamo diretamente por lá.`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'IDENTIFICACAO_DECISOR',
      proximaAcao: 'Receber contato do responsável',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'not_responsible_gatekeeper') {
    const reply = `Sem problemas! Existe alguém responsável pela parte comercial ou pela administração da ${empresa} com quem eu possa conversar rapidamente?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'IDENTIFICACAO_DECISOR',
      proximaAcao: 'Identificar pessoa responsável pela decisão',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // --- SEÇÃO 11: MOTOR INTELIGENTE DE OBJEÇÕES ---
  if (intent === 'clear_refusal') {
    addObjectionOnce(lead, 'Não tenho interesse');
    const reply = `Tudo bem, agradeço pela atenção e pelo retorno! Não vou insistir. Desejo ótimos negócios para a ${empresa}! [PAUSE_BOT]`;
    syncLeadCrmFields(lead, {
      pausarBot: true,
      status: 'PERDIDO',
      etapaFunil: 'SEM_INTERESSE',
      motivoPerda: 'Sem interesse comercial',
      proximaAcao: 'Encerrado sem insistência',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'pause_bot' };
  }

  if (intent === 'objection_already_has_someone') {
    addObjectionOnce(lead, 'Já tem alguém cuidando');
    const reply = `Ótimo saber que vocês já estão olhando essa parte! Não vou tomar seu tempo agora — deixo nosso contato à disposição caso queiram comparar ideias ou integrar alguma solução no futuro. Bons negócios! [PAUSE_BOT]`;
    syncLeadCrmFields(lead, {
      pausarBot: true,
      status: 'PERDIDO',
      etapaFunil: 'JA_POSSUI_FORNECEDOR',
      motivoPerda: 'Já possui profissional/agência cuidando',
      proximaAcao: 'Encerrado cordialmente',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'pause_bot' };
  }

  if (intent === 'human_handoff_priority') {
    const reply = `Perfeito! Vou chamar nosso consultor comercial agora mesmo para alinhar isso diretamente com você por aqui. Um instante! [HANDOFF]`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      pausarBot: true,
      etapaFunil: 'HANDOFF_FECHAMENTO',
      proximaAcao: 'Consultor assumir imediatamente (fechamento, desconto ou atendimento prioritário)',
      _handoffReason: 'ATENDIMENTO_PRIORITARIO_FECHAMENTO',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'handoff' };
  }

  if (intent === 'objection_has_instagram') {
    addObjectionOnce(lead, 'Já tenho Instagram');
    const localRef = cidade !== 'sua região' ? ` em ${cidade}` : ' na região';
    const askExampleLine = vertical === 'alimentacao_delivery'
      ? `\n---SPLIT---\nPosso te mostrar um cardápio já pronto como exemplo pra você ver como funciona na prática no celular?`
      : `\n---SPLIT---\nPosso te mostrar um modelo já pronto do seu segmento como exemplo pra você ver a diferença na prática?`;
    const reply = `O Instagram é ótimo para quem já conhece a ${empresa}! O ponto é que o Google traz quem ainda não conhece vocês e já está procurando ${segmento}${localRef} agora — hoje essa busca acaba caindo no concorrente.${askExampleLine}`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'OPORTUNIDADE_APRESENTADA',
      perguntouMostrarExemplo: true,
      necessidadeIdentificada: 'Dependência apenas do Instagram (sem captação orgânica no Google)',
      principalDor: 'Clientes que buscam no Google acabam encontrando concorrentes',
      proximaAcao: 'Aguardar confirmação para enviar link do exemplo pronto',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_has_site') {
    addObjectionOnce(lead, 'Já tenho site');
    const reply = `Perfeito! Então vocês já possuem uma presença digital estruturada. Minha intenção não é oferecer algo que vocês já têm, mas entender se existe alguma oportunidade de melhorar a conversão atual ou integrar automação e CRM no atendimento. Hoje o site traz contatos constantes para o WhatsApp?`;
    syncLeadCrmFields(lead, {
      hasSite: true,
      etapaFunil: 'DIAGNOSTICO',
      solucaoInteresse: 'Otimização de conversão / CRM / Automação integrada ao site',
      proximaAcao: 'Avaliar performance do site atual e gargalos de atendimento',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_has_system') {
    addObjectionOnce(lead, 'Já tenho sistema');
    const reply = `Ótimo! Isso já facilita bastante a operação. Ele atende bem todas as necessidades de vocês hoje ou ainda existe algum processo no atendimento e captação de clientes que acabam fazendo manualmente?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'DIAGNOSTICO',
      solucaoInteresse: 'Integração digital / captação de clientes / automação complementar',
      proximaAcao: 'Identificar limitações manuais fora do sistema atual',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_cheaper_competitor') {
    addObjectionOnce(lead, 'Outro profissional faz mais barato');
    const reply = `Entendo perfeitamente — hoje existem diferentes profissionais e propostas no mercado. Mas me diz: além do preço, o que você está considerando na hora de escolher para a ${empresa}? Quero entender se estamos comparando exatamente o mesmo nível de entrega, personalização e suporte.`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'TRATAMENTO_OBJECAO',
      proximaAcao: 'Isolar critério de valor além do preço (sem dar desconto automático)',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_financial_distrust') {
    addObjectionOnce(lead, 'Desconfiança financeira / quer pagar só depois');
    const reply = `Entendo totalmente o seu cuidado — é super válido ter segurança antes de investir! É exatamente por isso que trabalhamos de forma transparente: você paga apenas *R$ 200 de entrada* para iniciarmos o desenvolvimento personalizado da ${empresa} e os outros *R$ 200 somente na entrega do projeto pronto*. Existe alguma dúvida sobre as etapas da entrega que eu possa esclarecer pra você se sentir tranquilo?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'REDUCAO_DE_RISCO',
      proximaAcao: 'Eliminar insegurança mostrando transparência (R$ 200 entrada + R$ 200 na entrega)',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_priority') {
    addObjectionOnce(lead, 'Outras prioridades no momento');
    const reply = `Faz total sentido priorizar o que é mais urgente na operação da ${empresa}! Só para eu não te incomodar fora de hora: faz mais sentido deixarmos esse projeto para outro momento ou tem algum ponto rápido no atendimento que já ajudaria a desafogar vocês hoje?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'FOLLOW_UP_FUTURO',
      proximaAcao: 'Validar se há dor urgente ou respeitar pausa para retomada futura',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_no_budget_now') {
    addObjectionOnce(lead, 'Sem dinheiro / fluxo de caixa agora');
    const reply = `Entendo perfeitamente. Só para eu não te apresentar algo fora do seu momento: o que faria mais sentido para a ${empresa} seria organizar o investimento para mais adiante ou avaliar uma alternativa mais enxuta (lembrando que fazemos *R$ 200 de entrada* e *R$ 200 só na entrega*)?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'TRATAMENTO_OBJECAO',
      proximaAcao: 'Entender se o bloqueio é timing ou modelo de pagamento (200+200)',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_talk_to_partner') {
    addObjectionOnce(lead, 'Precisa conversar com sócio/parceiro');
    const demoRef = resolveDemoLinkForLead(lead, config);
    const demoSnippet = demoRef ? ` Posso te mandar um resumo bem direto junto com o modelo (${demoRef.url}) para ficar fácil de vocês avaliarem juntos.` : ' Posso te mandar um resumo bem objetivo dos pontos principais para ficar fácil de vocês avaliarem juntos.';
    const reply = `Faz total sentido alinhar com quem decide junto com você!${demoSnippet} Qual é o ponto que ele(a) costuma analisar com mais cuidado antes de aprovar um projeto assim?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'ALINHAMENTO_SOCIO',
      proximaAcao: 'Equipar o interlocutor com resumo objetivo para aprovação do sócio',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_no_need') {
    addObjectionOnce(lead, 'Não vê necessidade no momento');
    const localRef = cidade !== 'sua região' ? ` em ${cidade}` : ' na região';
    const reply = `Entendo completamente — sinal de que a operação de vocês já roda bem! Só uma pergunta rápida para eu não tomar seu tempo: hoje quem procura ${segmento}${localRef} no Google já encontra a ${empresa} fácil ou vocês acabam dependendo só de quem já conhece vocês?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'DIAGNOSTICO',
      proximaAcao: 'Validar com pergunta calibrada (NEPQ) se há dor implícita de captação',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_postpone') {
    addObjectionOnce(lead, 'Quer deixar para depois');
    const reply = `Tranquilo, respeito totalmente o ritmo de vocês! Só para eu entender: deixar para depois é por conta da correria deste mês ou ainda ficou alguma dúvida sobre como o projeto funcionaria na prática para a ${empresa}?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'FOLLOW_UP_FUTURO',
      proximaAcao: 'Validar se é timing operacional ou objeção oculta',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_comparing_competitors') {
    addObjectionOnce(lead, 'Pesquisando outras empresas');
    const reply = `Faz muito bem em comparar antes de escolher! Na sua visão, o que pesa mais na hora de decidir pela empresa certa para a ${empresa}: visual profissional, facilidade pro cliente comprar no celular ou suporte próximo depois que o projeto vai ao ar?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'TRATAMENTO_OBJECAO',
      proximaAcao: 'Descobrir critério decisivo de compra e posicionar diferencial Alpha Vortex',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_what_is_differential') {
    addObjectionOnce(lead, 'Perguntou diferencial');
    const reply = `Nosso foco na ALPHA VORTEX não é entregar um modelo genérico parado na internet, mas uma estrutura 100% personalizada com a identidade da ${empresa}, ultra-rápida no celular e pensada do zero para converter quem acessa direto em pedido ou contato no seu WhatsApp — com acompanhamento próximo do início até ir ao ar.\n---SPLIT---\nEntre agilizar o atendimento no WhatsApp e atrair novos clientes da região, o que faria mais diferença para a ${empresa} hoje?`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      etapaFunil: 'CONDUCAO_FECHAMENTO',
      proximaAcao: 'Conectar diferencial à prioridade escolhida e conduzir para fechamento',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_expensive') {
    addObjectionOnce(lead, 'Está caro');
    const reply = `Entendo perfeitamente. Só para eu compreender: o que pesou mais para você foi o investimento inicial (*R$ 200 na entrada* e *R$ 200 na entrega*) ou ainda não conseguiu visualizar o retorno que essa estrutura própria pode trazer para a ${empresa}?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'TRATAMENTO_OBJECAO',
      proximaAcao: 'Isolar objeção de preço vs valor percebido (sem oferecer desconto automático)',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_no_time') {
    addObjectionOnce(lead, 'Sem tempo no momento');
    const reply = `Sem problemas! Não vou tomar seu tempo agora. Quando estiver mais tranquilo e quiser retomar sobre o projeto da ${empresa}, estamos à disposição por aqui. Bom trabalho! [PAUSE_BOT]`;
    syncLeadCrmFields(lead, {
      pausarBot: true,
      etapaFunil: 'FOLLOW_UP_FUTURO',
      motivoPerda: 'Sem disponibilidade de tempo no momento',
      proximaAcao: 'Retomar apenas em momento oportuno',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'pause_bot' };
  }

  if (intent === 'objection_send_presentation') {
    addObjectionOnce(lead, 'Pediu apresentação/proposta');
    const reply = `Claro! Vou direcionar uma apresentação com foco no que faz sentido para a ${empresa}, para não te enviar algo genérico. Nosso consultor já vai encaminhar por aqui! [HANDOFF]`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      pausarBot: true,
      etapaFunil: 'APRESENTACAO_SOLICITADA',
      proximaAcao: 'Enviar apresentação direcionada ao segmento do lead',
      _handoffReason: 'APRESENTACAO_SOLICITADA',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'handoff' };
  }

  if (intent === 'objection_will_think') {
    addObjectionOnce(lead, 'Vou pensar');
    const reply = `Tranquilo! Só para eu te ajudar melhor: hoje a sua dúvida maior é sobre o valor, o momento ou se uma página própria faz sentido para a ${empresa}?`;
    syncLeadCrmFields(lead, {
      etapaFunil: 'EM_AVALIACAO',
      proximaAcao: 'Descobrir objeção real (valor, momento ou aderência)',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'objection_price_question') {
    addObjectionOnce(lead, 'Perguntou preço/investimento');
    const isFood = vertical === 'alimentacao_delivery';
    const likedPrefix = /\b(gostei|bom|top|legal|show|bonito|curti|adorei)\b/i.test(t) ? 'Que bom que curtiu! ' : '';
    let reply = '';
    if (isFood) {
      reply = `${likedPrefix}Para desenvolver o cardápio digital completo e personalizado da ${empresa} nesse mesmo padrão — com a identidade visual de vocês, fotos atrativas, categorias, adicionais e pedido caindo pronto direto no seu WhatsApp sem taxa por pedido — o investimento é de *R$ 400*.\n---SPLIT---\nE pra facilitar e dar total segurança pra você: pode pagar *R$ 200 de entrada* para começarmos e os outros *R$ 200 somente na entrega do cardápio pronto*! Faz sentido já começarmos o da ${empresa} hoje?`;
    } else {
      reply = `${likedPrefix}Para desenvolver uma estrutura personalizada nesse padrão para a ${empresa} — com design exclusivo no celular e integração direta no seu WhatsApp — o investimento é de *R$ 400*.\n---SPLIT---\nE pra facilitar pra você: pode pagar *R$ 200 de entrada* para iniciarmos e os outros *R$ 200 na entrega do projeto pronto*! Faz sentido já alinharmos o da ${empresa}?`;
    }
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      etapaFunil: 'NEGOCIACAO_VALORES',
      proximaAcao: 'Conduzir fechamento (R$ 400 — R$ 200 entrada + R$ 200 na entrega)',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'direct_scope_question') {
    const reply = `Atendemos tanto negócios físicos quanto operações online e delivery! Desenvolvemos desde páginas profissionais e catálogos digitais até lojas virtuais, CRM e sistemas sob medida.\n---SPLIT---\nHoje na ${empresa}, o foco maior de vocês é fortalecer as vendas presenciais, entregas na região ou vender online também?`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      etapaFunil: 'DIAGNOSTICO',
      proximaAcao: 'Entender modelo de operação do cliente',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // --- RESPOSTA DIRETA QUANDO O CLIENTE PERGUNTA "COMO SERIA?" OU RESPONDE "SIM" (SEM REAPRESENTAR!) ---
  const nicheDemo = resolveDemoLinkForLead(lead, config);

  if (intent === 'asks_how_it_works') {
    let balloon1 = '';
    let balloon2 = '';
    const alreadySentDemo = Boolean(stateFlags.hasSentDemoLink || lead.linkModeloEnviado);

    if (vertical === 'alimentacao_delivery') {
      balloon1 = `Funciona assim: nós criamos um cardápio digital próprio e exclusivo da ${empresa}, com a identidade visual de vocês, fotos atrativas, descrições, categorias e adicionais. O cliente abre no celular, monta o pedido sozinho e ele já cai pronto e organizado aqui no seu WhatsApp — sem pagar taxa por pedido.`;
      balloon2 = alreadySentDemo
        ? `Para fazermos o da ${empresa} nesse mesmo padrão é super simples: a gente só precisa do seu cardápio atual (pode ser foto, PDF ou link), as fotos dos produtos (ou pegamos do Instagram de vocês) e a logo.\n\nO investimento para desenvolver completo é de *R$ 400* (podendo pagar *R$ 200 de entrada* e *R$ 200 na entrega do cardápio pronto*). Faz sentido já começarmos o da ${empresa}?`
        : `Para fazermos o da ${empresa} é super simples: a gente só precisa do seu cardápio atual (pode ser foto, PDF ou link), as fotos dos produtos (ou pegamos do Instagram de vocês) e a logo.\n\nAntes de mais nada, posso te mostrar um cardápio já pronto como exemplo pra você ver como funciona na prática?`;
    } else if (vertical === 'varejo_comercio') {
      balloon1 = `Funciona assim: nós montamos um catálogo digital exclusivo da ${empresa}, com fotos organizadas por categoria, descrição e botão direto pro seu WhatsApp — assim o cliente já escolhe o que quer antes de chamar.`;
      balloon2 = alreadySentDemo
        ? `Para fazer o da ${empresa}, só precisamos da logo, dos principais produtos/categorias e de algumas fotos (podemos pegar do Instagram também). O investimento é de *R$ 400* (*R$ 200 de entrada* e *R$ 200 na entrega*). Faz sentido já começarmos?`
        : `Para fazer o da ${empresa}, só precisamos da logo, dos principais produtos/categorias e de algumas fotos (podemos pegar do Instagram de vocês também). Posso te mostrar um modelo já pronto como exemplo pra você ver na prática?`;
    } else {
      balloon1 = `Funciona assim: nós desenvolvemos uma página profissional exclusiva da ${empresa}, focada no celular, apresentando seus principais serviços, diferenciais e botão direto pro seu WhatsApp — pronta para captar quem pesquisa no Google.`;
      balloon2 = alreadySentDemo
        ? `Para desenvolvermos o da ${empresa} é bem rápido: só precisamos do nome exato, cidade que atendem, principais serviços e a logo. O investimento é de *R$ 400* (*R$ 200 de entrada* e *R$ 200 na entrega*). Faz sentido já alinharmos para começar?`
        : `Para desenvolvermos o da ${empresa} é bem rápido: só precisamos do nome exato, cidade que atendem, os principais serviços e a logo (ou fotos do Instagram). Posso te mostrar um modelo já pronto como exemplo pra você ver na prática?`;
    }

    const reply = `${balloon1}\n---SPLIT---\n${balloon2}`;
    syncLeadCrmFields(lead, {
      explicouServico: true,
      perguntouMostrarExemplo: !alreadySentDemo,
      interesseConhecerSolucao: true,
      etapaFunil: alreadySentDemo ? 'NEGOCIACAO_VALORES' : 'EXPLICACAO_SERVICO',
      proximaAcao: alreadySentDemo
        ? 'Conduzir fechamento (R$ 400 — R$ 200 entrada + R$ 200 entrega)'
        : 'Aguardar confirmação do cliente para enviar link do cardápio/modelo pronto',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'simple_positive_open') {
    const clientExplicitlyAskedLink = /\b(pr[eé]via|link|modelo|exemplo|amostra|manda|envia)\b/i.test(t);
    const alreadyAskedPermission = stateFlags.hasAskedToShowDemo || lastQuestionType === 'asked_to_show_demo';

    // REGRA: Antes de mandar o link, perguntar se pode mostrar um cardápio/modelo já pronto como exemplo!
    if (nicheDemo && !alreadyAskedPermission && !clientExplicitlyAskedLink) {
      const askMsg = vertical === 'alimentacao_delivery'
        ? `Perfeito! Antes de explicar os detalhes, posso te mostrar um cardápio já pronto como exemplo pra você ver na prática como funciona no celular?`
        : `Perfeito! Antes de explicar os detalhes, posso te mostrar um modelo já pronto como exemplo pra você ver na prática como fica no celular?`;
      syncLeadCrmFields(lead, {
        perguntouMostrarExemplo: true,
        interesseConhecerSolucao: true,
        etapaFunil: 'PERGUNTOU_MOSTRAR_EXEMPLO',
        proximaAcao: 'Aguardar cliente confirmar para enviar link do modelo pronto',
        _botReplyDeterministic: true
      }, message, askMsg);
      return { reply: askMsg, intent: 'asked_permission_for_demo', action: 'continue' };
    }

    if (nicheDemo) {
      const actionLine = vertical === 'alimentacao_delivery'
        ? 'O cliente vê tudo com fotos, monta o pedido em segundos e já cai pronto aqui no seu WhatsApp, sem taxa por pedido.'
        : 'O cliente encontra tudo organizado no celular e já chama decidido direto no seu WhatsApp.';
      const reply = `Show! Olha só um cardápio/modelo pronto de ${nicheDemo.label} como exemplo pra você ver na prática no celular:\n\n${nicheDemo.url}\n---SPLIT---\n${actionLine} Dá uma olhada aí e me diz o que achou desse estilo pra ${empresa}!`;
      syncLeadCrmFields(lead, {
        linkModeloEnviado: nicheDemo.url,
        interesseConhecerSolucao: true,
        etapaFunil: 'MODELO_ENVIADO',
        proximaAcao: 'Aguardar feedback do modelo enviado e conduzir até o fechamento',
        _botReplyDeterministic: true
      }, message, reply);
      return { reply, intent, action: 'continue' };
    }

    // Sem link cadastrado ainda para o nicho -> explica direto como funciona sem oferecer prévia gratuita!
    const isFood = vertical === 'alimentacao_delivery';
    const reply = isFood
      ? `Show! Funciona assim: montamos um cardápio digital próprio da ${empresa} com fotos atrativas, adicionais e pedido caindo pronto direto no seu WhatsApp, sem pagar comissão por venda.\n---SPLIT---\nPara fazermos o de vocês só precisamos do cardápio atual (foto, PDF ou link), fotos ou Instagram e a logo. Faz sentido eu te passar as condições para montarmos o da ${empresa}?`
      : `Show! Funciona assim: montamos uma página própria da ${empresa} organizada pro celular para o cliente ver tudo com clareza e chamar direto no seu WhatsApp.\n---SPLIT---\nPara desenvolvermos só precisamos dos principais serviços/produtos, a cidade que atendem e a logo (ou Instagram). Faz sentido eu te passar as condições para fecharmos o da ${empresa}?`;
    syncLeadCrmFields(lead, {
      explicouServico: true,
      interesseConhecerSolucao: true,
      etapaFunil: 'EXPLICACAO_SERVICO',
      proximaAcao: 'Apresentar condições e conduzir até o fechamento',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'liked_demo_ready_for_data') {
    const isFood = vertical === 'alimentacao_delivery';
    const reply = isFood
      ? `Que bom que curtiu! A gente personaliza exatamente nesse nível com a cara da ${empresa} — suas cores, fotos, categorias e pedidos prontos no WhatsApp.\n---SPLIT---\nPara começarmos só precisamos do seu cardápio atual, fotos (ou Instagram) e a logo. Quer que eu te passe as condições pra já deixarmos o da ${empresa} no ar?`
      : `Que bom que curtiu! A gente desenvolve exatamente nesse padrão com a identidade da ${empresa} focado em gerar mais contatos no seu WhatsApp.\n---SPLIT---\nQuer que eu te passe as condições e o prazo de entrega pra já colocarmos o da ${empresa} no ar?`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      intencaoMelhorarOperacao: true,
      etapaFunil: 'CONDUCAO_FECHAMENTO',
      proximaAcao: 'Passar condições/valores e conduzir até o fechamento da venda',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // --- MÓDULO D: ETAPA 6 & ETAPA 7 (CONVERSÃO EM PRÉVIA GRATUITA OU AGENDAMENTO COM GOOGLE CALENDAR) ---
  if (intent === 'accepts_free_preview') {
    // REGRA 7 (Urgência Real) + REGRA 10 (Facilidade — passo pequeno: nome, cidade e 3 serviços)
    const reply = `Perfeito! Consigo montar a prévia da ${empresa} ainda hoje para você visualizar sem compromisso.\n---SPLIT---\nPara ficar com a cara de vocês, me passa só 3 coisinhas agora: o nome exato que quer na página, a cidade que atendem e os 3 principais serviços? [HANDOFF]`;
    syncLeadCrmFields(lead, {
      previaSolicitada: true,
      previaSolicitadaEm: new Date().toISOString(),
      interesseConhecerSolucao: true,
      intencaoMelhorarOperacao: true,
      pausarBot: true,
      etapaFunil: 'PREVIA_SOLICITADA',
      proximaAcao: `Receber nome/cidade/3 serviços, depois logo, e entregar prévia gratuita para ${empresa}`,
      _handoffReason: 'PREVIA_SOLICITADA',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'handoff' };
  }

  if (intent === 'confirms_meeting_slot') {
    const offeredSlots = Array.isArray(lead._lastSuggestedSlots) ? lead._lastSuggestedSlots : [];
    let chosenSlot = null;
    if (/1|primeir/i.test(t) && offeredSlots[0]) chosenSlot = offeredSlots[0];
    else if (/2|segund/i.test(t) && offeredSlots[1]) chosenSlot = offeredSlots[1];
    else if (/3|terceir/i.test(t) && offeredSlots[2]) chosenSlot = offeredSlots[2];

    if (calendarService && calendarService.isCalendarConfigured(config)) {
      const evt = await calendarService.confirmAndCreateMeeting({
        userId,
        config,
        lead,
        chosenSlot,
        customTimeLabel: rawText
      });
      const reply = `Perfeito! Confirmado e registrado na nossa agenda para *${evt.label}*. Nossa equipe vai falar com você nesse horário para apresentar a estrutura pensada para a ${empresa}. Até lá! [HANDOFF]`;
      syncLeadCrmFields(lead, {
        reuniaoSolicitada: true,
        reuniaoAgendada: true,
        dataReuniao: evt.label,
        calendarEventId: evt.id,
        interesseConhecerSolucao: true,
        intencaoMelhorarOperacao: true,
        pausarBot: true,
        etapaFunil: 'REUNIAO_AGENDADA',
        proximaAcao: `Realizar apresentação comercial em ${evt.label}`,
        _handoffReason: 'REUNIAO_CONFIRMADA',
        _botReplyDeterministic: true
      }, message, reply);
      return { reply, intent, action: 'handoff' };
    }

    // Se o calendário externo não estiver conectado: NUNCA afirmar que já está agendado antes de confirmar na agenda!
    const reply = `Ótimo! Anotei sua preferência de horário (${rawText}) e já encaminhei para nosso consultor confirmar na agenda e te enviar o convite certinho por aqui. Muito obrigado! [HANDOFF]`;
    syncLeadCrmFields(lead, {
      reuniaoSolicitada: true,
      reuniaoAgendada: false,
      preferenciaHorario: rawText,
      interesseConhecerSolucao: true,
      intencaoMelhorarOperacao: true,
      pausarBot: true,
      etapaFunil: 'REUNIAO_SOLICITADA',
      proximaAcao: `Confirmar horário "${rawText}" na agenda com o cliente`,
      _handoffReason: 'INTERESSE_QUALIFICADO',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'handoff' };
  }

  if (intent === 'wants_meeting') {
    if (calendarService) {
      const availability = await calendarService.getAvailableSlots(userId, config, 3);
      if (availability.connected && availability.slots.length > 0) {
        lead._lastSuggestedSlots = availability.slots;
        const listText = availability.slots.map((s, idx) => `${idx + 1}) ${s.label}`).join('\n');
        const reply = `Ótimo! Consultei nossa agenda e tenho estes horários livres para nossa apresentação de 15 a 20 minutos:\n\n${listText}\n\nQual dessas opções fica melhor para você?`;
        syncLeadCrmFields(lead, {
          reuniaoSolicitada: true,
          reuniaoOferecida: true,
          interesseConhecerSolucao: true,
          etapaFunil: 'ESCOLHENDO_HORARIO_REUNIAO',
          proximaAcao: 'Aguardar confirmação de uma das 3 opções reais do calendário',
          _botReplyDeterministic: true
        }, message, reply);
        return { reply, intent, action: 'continue' };
      }
    }
    const reply = `Perfeito! Qual dia desta semana e período (manhã ou tarde) costuma ser mais tranquilo para você, para verificarmos na nossa agenda?`;
    syncLeadCrmFields(lead, {
      reuniaoSolicitada: true,
      reuniaoOferecida: true,
      interesseConhecerSolucao: true,
      etapaFunil: 'REUNIAO_SOLICITADA',
      proximaAcao: 'Coletar preferência de dia/período para consultar agenda',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // --- PROGRESSÃO ESTRATÉGICA CONSULTIVA (ETAPAS 2 -> 3 -> 4 -> 5 -> 6/7) ---

  // ETAPA 2: Cliente confirmou que É o responsável -> Abre Diagnóstico Inteligente (Etapa 3)
  if (intent === 'confirmed_is_responsible') {
    const greetingName = lead.nomeContato ? `, ${lead.nomeContato}` : '';
    const reply = `Ótimo${greetingName}! Queria entender rapidinho como vocês trabalham hoje para ver se realmente existe alguma oportunidade útil para a ${empresa}.\n---SPLIT---\nAtualmente, a maioria dos clientes novos encontra vocês pelo Instagram, Google ou indicação?`;
    syncLeadCrmFields(lead, {
      responsavelIdentificado: true,
      responsavelDecisao: lead.nomeContato || 'Responsável confirmado',
      etapaFunil: 'DIAGNOSTICO',
      proximaAcao: 'Identificar canais de entrada de clientes',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // ETAPA 4 (EXEMPLOS EXATOS DA SEÇÃO 7): Dores específicas reveladas pelo lead
  if (intent === 'pain_delivery_platform') {
    const reply = `Entendi! Plataformas como iFood ajudam bastante na entrada de pedidos. Uma oportunidade interessante seria também ter um canal próprio da ${empresa} com cardápio digital para receber pedidos direto no WhatsApp, fidelizando clientes sem depender só de taxas de terceiros. Vocês já chegaram a considerar algo assim?`;
    syncLeadCrmFields(lead, {
      responsavelIdentificado: lead.responsavelIdentificado || true,
      necessidadeIdentificada: 'Dependência de plataformas de terceiros para pedidos',
      principalDor: 'Falta de cardápio digital próprio integrado ao WhatsApp',
      solucaoInteresse: 'Cardápio digital próprio com pedidos diretos no WhatsApp',
      oportunidadeApresentada: true,
      etapaFunil: 'OPORTUNIDADE_APRESENTADA',
      proximaAcao: 'Validar interesse em canal próprio de pedidos',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'pain_lead_tracking_overload') {
    const reply = `Esse é justamente um ponto muito importante. Quando vários interessados chamam ao mesmo tempo, fica fácil perder o histórico e deixar oportunidades esfriarem sem acompanhamento. Uma estrutura de CRM comercial organiza cada cliente por etapa da negociação. Hoje vocês utilizam algum sistema para isso?`;
    syncLeadCrmFields(lead, {
      responsavelIdentificado: lead.responsavelIdentificado || true,
      necessidadeIdentificada: 'Alto volume de contatos sem controle estruturado de follow-up',
      principalDor: 'Dificuldade em acompanhar todos os leads e negociações',
      solucaoInteresse: 'CRM comercial personalizado + automação de atendimento',
      oportunidadeApresentada: true,
      etapaFunil: 'OPORTUNIDADE_APRESENTADA',
      proximaAcao: 'Verificar se já utilizam CRM e conduzir para prévia',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (intent === 'pain_manual_price_inquiries' || intent === 'no_tool_manual_whatsapp') {
    const sol = vertical === 'alimentacao_delivery'
      ? 'um cardápio digital próprio'
      : vertical === 'varejo_comercio'
        ? 'um catálogo digital próprio'
        : 'uma página profissional com as informações principais';
    const dor = vertical === 'varejo_comercio'
      ? 'Atendimento manual respondendo produtos e preços individualmente no WhatsApp'
      : 'Atendimento 100% manual no WhatsApp sem página/catálogo de apoio';
    const askDemo = vertical === 'alimentacao_delivery'
      ? 'Posso te mostrar um cardápio já pronto como exemplo pra você ver como funciona na prática?'
      : 'Posso te mostrar um modelo já pronto como exemplo pra você ver como funciona na prática?';
    const reply = `Entendi! Então os clientes precisam conversar diretamente com vocês no WhatsApp para consultar informações e valores. Ter ${sol} da ${empresa} deixaria tudo organizado para o cliente ver e já chamar vocês decidido. ${askDemo}`;
    syncLeadCrmFields(lead, {
      responsavelIdentificado: lead.responsavelIdentificado || true,
      perguntouMostrarExemplo: true,
      necessidadeIdentificada: dor,
      principalDor: dor,
      solucaoInteresse: suggestedCoreService,
      oportunidadeApresentada: true,
      etapaFunil: 'PERGUNTOU_MOSTRAR_EXEMPLO',
      proximaAcao: 'Aguardar cliente confirmar para enviar link do cardápio/modelo pronto',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // ETAPA 3 -> 4: Cliente respondeu por onde vêm os clientes (Instagram / Google / Indicação)
  if (intent === 'answered_acquisition_channel' && !stateFlags.hasAskedCatalogOrProcess) {
    const channelCited = t.includes('instagram') ? 'o Instagram' : t.includes('google') ? 'o Google' : 'a indicação';
    const reply = `Legal! Ter ${channelCited} trazendo clientes já é um ótimo sinal. ${vocab.toolQuestion}`;
    syncLeadCrmFields(lead, {
      canalPrincipalClientes: rawText,
      etapaFunil: 'DIAGNOSTICO',
      proximaAcao: 'Descobrir como apresentam produtos/serviços e organizam contatos',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // PROTEÇÃO CONTRA RESPOSTAS SEM SENTIDO:
  // Se a mensagem do cliente não casou com nenhuma intenção comercial conhecida (neutral_reply):
  // - Só faz a pergunta de identificação na 1ª resposta se for uma saudação ou resposta curta natural;
  // - Se já perguntamos pelo responsável ou já enviamos link/explicação, NÃO repete script nem chuta — pausa silenciosamente para humano!
  if (intent === 'neutral_reply') {
    const isSimpleGreetingOrAck = /^(?:oi+|ol[aá]+|opa|e\s*a[ií]|bom\s+dia|boa\s+tarde|boa\s+noite|tudo\s+bem|tudo\s+sim|tudo\s+[oó]timo|ol[aá],?\s+como\s+posso\s+ajudar|como\s+posso\s+ajudar|como\s+podemos\s+(?:ajudar|ser\s+[uú]til)|pois\s+n[aã]o|pode\s+falar|diga|fala|sim|ok|blz|beleza)[\s!?.]*$/i.test(t);
    if (stateFlags.hasAskedResponsible || stateFlags.hasSentDemoLink || stateFlags.hasExplainedService || !isSimpleGreetingOrAck) {
      syncLeadCrmFields(lead, {
        pausarBot: true,
        proximaAcao: 'Mensagem fora do roteiro — verificar manualmente para responder com precisão',
        _botReplyDeterministic: true
      }, message, '');
      return { reply: '[SILENT_PAUSE_HUMAN]', intent: 'ambiguous_human_review', action: 'silent_pause' };
    }
  }

  // ETAPA 2: Primeira resposta positiva à abordagem inicial -> Identificar se fala com o responsável (Seção 5: OBRIGATÓRIO antes de apresentar proposta!)
  if (!stateFlags.hasConfirmedResponsible && !stateFlags.hasAskedResponsible) {
    const reply = `Perfeito! Prazer, aqui é da ALPHA VORTEX. Você é quem cuida dessa parte comercial ou da administração da ${empresa}?`;
    syncLeadCrmFields(lead, {
      perguntouResponsavel: true,
      etapaFunil: 'IDENTIFICACAO_DECISOR',
      proximaAcao: 'Confirmar se o interlocutor é o responsável pelo negócio',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // Se perguntamos quem era o responsável e respondeu de forma aberta/positiva, registra e inicia diagnóstico
  if (!stateFlags.hasAskedChannel) {
    const reply = `Ótimo! Queria entender um pouco como vocês trabalham atualmente para identificar se existe alguma oportunidade real de melhoria. Hoje os clientes novos encontram a ${empresa} mais pelo Instagram, Google ou indicação?`;
    syncLeadCrmFields(lead, {
      responsavelIdentificado: true,
      etapaFunil: 'DIAGNOSTICO',
      proximaAcao: 'Mapear origem dos clientes',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  if (!stateFlags.hasAskedCatalogOrProcess) {
    const reply = vocab.toolQuestion;
    syncLeadCrmFields(lead, {
      etapaFunil: 'DIAGNOSTICO',
      proximaAcao: 'Identificar ferramenta/estrutura atual',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // ETAPA 5 & ETAPA 6: Contraste Antes x Depois + Perguntar se pode mostrar cardápio/modelo já pronto como exemplo!
  if (!stateFlags.hasOfferedPreview && !stateFlags.hasSentDemoLink) {
    const localRef = cidade !== 'sua região' ? ` em ${cidade}` : ' na região';
    const contrastAction = vertical === 'alimentacao_delivery'
      ? `vê o cardápio completo com fotos e faz o pedido direto no seu WhatsApp`
      : vertical === 'varejo_comercio'
        ? `vê o catálogo organizado e chama já sabendo o que quer no seu WhatsApp`
        : `vê os serviços e clica direto no seu WhatsApp`;
    const askDemoLine = vertical === 'alimentacao_delivery'
      ? `Posso te mostrar um cardápio já pronto como exemplo pra você ver como funciona na prática no celular?`
      : `Posso te mostrar um modelo já pronto como exemplo pra você ver como funciona na prática?`;
    const reply = `Hoje quem procura ${segmento}${localRef} no Google acaba encontrando o concorrente, não vocês. Com a página própria, o cliente acha a ${empresa}, ${contrastAction}.\n---SPLIT---\n${askDemoLine}`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      intencaoMelhorarOperacao: true,
      perguntouMostrarExemplo: true,
      previaOferecida: true,
      etapaFunil: 'PERGUNTOU_MOSTRAR_EXEMPLO',
      proximaAcao: 'Aguardar cliente confirmar para enviar link do exemplo pronto',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // ETAPA 7: Se já oferecemos prévia e o cliente quer entender melhor / conversar -> Sugere apresentação de 15 a 20 min
  if (!stateFlags.hasOfferedMeeting) {
    const reply = `Podemos fazer melhor ainda: marcar uma apresentação rápida de 15 a 20 minutos para mostrar na prática como essa estrutura funcionaria para a ${empresa}.\n\nVocê teria disponibilidade em algum momento desta semana?`;
    syncLeadCrmFields(lead, {
      interesseConhecerSolucao: true,
      reuniaoOferecida: true,
      etapaFunil: 'OFERTA_REUNIAO',
      proximaAcao: 'Verificar disponibilidade para apresentação de 15 a 20 minutos',
      _botReplyDeterministic: true
    }, message, reply);
    return { reply, intent, action: 'continue' };
  }

  // Se já percorreu todas as etapas, faz transbordo humano consultivo sem repetir mensagens
  const reply = `Perfeito! Vou passar nosso histórico aqui para o consultor da ALPHA VORTEX alinhar os próximos passos diretamente com você. Muito obrigado pela conversa! [HANDOFF]`;
  syncLeadCrmFields(lead, {
    interesseConhecerSolucao: true,
    pausarBot: true,
    etapaFunil: 'QUALIFICADO_HANDOFF',
    proximaAcao: 'Consultor assumir atendimento qualificado',
    _handoffReason: 'INTERESSE_QUALIFICADO',
    _botReplyDeterministic: true
  }, message, reply);
  return { reply, intent, action: 'handoff' };
}

// ============================================================================
// MÓDULO F — FOLLOW-UP ENGINE INTELIGENTE (SEÇÃO 16)
// ============================================================================
export function evaluateSmartFollowUp(lead = {}, chatState = {}, nowMs = Date.now()) {
  if (!lead || typeof lead !== 'object') return { shouldSend: false, reason: 'no_lead' };

  // Regras absolutas de bloqueio (Seção 16):
  if (lead.doNotContact || lead.numeroIncorreto || lead.pausarBot) return { shouldSend: false, reason: 'blocked_or_paused' };
  const blockedStages = ['SEM_INTERESSE', 'NUMERO_INCORRETO', 'PREVIA_SOLICITADA', 'REUNIAO_AGENDADA', 'AGUARDANDO_RESPONSAVEL', 'AGUARDANDO_ATENDENTE', 'PRIMEIRA_ABORDAGEM', 'NOVO'];
  if (blockedStages.includes(lead.etapaFunil)) return { shouldSend: false, reason: 'stage_not_eligible' };
  if (['PERDIDO', 'FECHADO', 'VENDIDO', 'CONVERTIDO', 'CANCELADO', 'FRIO', 'NOVO'].includes(String(lead.status || '').toUpperCase())) {
    return { shouldSend: false, reason: 'status_not_eligible' };
  }

  // Somente para leads que iniciaram conversa comercial ou demonstraram interesse!
  const hasHumanReplyInHistory = Array.isArray(lead.conversationHistory) && lead.conversationHistory.some(m => m.role === 'user');
  if (!hasHumanReplyInHistory && (lead.pontuacao || 0) < 15) {
    return { shouldSend: false, reason: 'never_engaged' };
  }

  // Respeitar horário comercial (08:30 às 19:30, Seg a Sáb)
  const nowDate = new Date(nowMs);
  const day = nowDate.getDay();
  const minutesOfDay = nowDate.getHours() * 60 + nowDate.getMinutes();
  if (day === 0 || minutesOfDay < (8 * 60 + 30) || minutesOfDay > (19 * 60 + 30)) {
    return { shouldSend: false, reason: 'outside_business_hours' };
  }

  const followUpCount = Number(chatState.followUpCount || lead.followUpCount || 0);
  const lastActivity = Number(chatState.lastActivity || (lead.ultimoContatoAt ? new Date(lead.ultimoContatoAt).getTime() : 0));
  if (!lastActivity) return { shouldSend: false, reason: 'no_timestamp' };

  const elapsedMs = nowMs - lastActivity;
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  const FORTY_EIGHT_HOURS = 48 * 60 * 60 * 1000;

  // PROIBIDO mais de um follow-up por dia: 24h uma retomada contextual, 48-72h encerra!
  if (followUpCount === 0 && elapsedMs >= TWENTY_FOUR_HOURS) {
    return {
      shouldSend: true,
      followUpNumber: 1,
      message: `Oi! Passando rapidamente porque fiquei com uma dúvida sobre nossa conversa. Você ainda considera melhorar a estrutura digital da ${cleanLeadCompanyName(lead.nome)} ou esse projeto acabou ficando para outro momento?`
    };
  }

  if (followUpCount === 1 && elapsedMs >= FORTY_EIGHT_HOURS) {
    return {
      shouldSend: true,
      followUpNumber: 2,
      message: `Olá! Não quero insistir por aqui — estou encerrando esse contato, mas se em outro momento quiser retomar o projeto da ${cleanLeadCompanyName(lead.nome)}, fico à disposição. Ótimos negócios!`
    };
  }

  return { shouldSend: false, reason: 'cooldown_or_limit_reached' };
}

// ============================================================================
// ELITE SALES PSYCHOLOGY AI — PERFIL COMPORTAMENTAL & MODO ESPECIALISTA (SEÇÕES 4, 5, 13 E 14)
// ============================================================================
export function analyzeBuyerPsychology(lead = {}, history = []) {
  const userMsgs = (Array.isArray(history) ? history : [])
    .filter(m => m.role === 'user')
    .map(m => String(m.content || '').toLowerCase());
  if (lead.ultimaMensagemCliente) userMsgs.push(String(lead.ultimaMensagemCliente).toLowerCase());
  const joined = userMsgs.join(' ');
  const avgLen = userMsgs.length > 0 ? userMsgs.reduce((s, m) => s + m.length, 0) / userMsgs.length : 0;

  let perfil = 'OBJETIVO';
  let descricaoPerfil = 'Comunicação direta e concisa (hipótese) — priorize benefícios claros, escopo enxuto e próximo passo objetivo.';
  let framework = 'AIDA';
  let tecnica = 'Contraste + Fechamento por Alternativas';

  if (/caro|dinheiro|valor|preço|preco|quanto custa|desconto|orçamento|orcamento|verba/.test(joined)) {
    perfil = 'SENSIVEL_A_PRECO';
    descricaoPerfil = 'Sinaliza sensibilidade a investimento (hipótese) — construir valor percebido e custo de oportunidade antes de falar de preço, usando ancoragem de pacote sem dar desconto automático.';
    framework = 'BANT + Ancoragem';
    tecnica = 'Ancoragem de Preço + Custo de Oportunidade';
  } else if (/como funciona|como seria|detalhes|etapas|prazo|diferencial|funciona|o que precisa/.test(joined)) {
    perfil = 'ANALITICO';
    descricaoPerfil = 'Busca clareza sobre processo e funcionamento (hipótese) — apresente etapas concretas, entregáveis e exemplo visual real.';
    framework = 'SPIN Selling';
    tecnica = 'Demonstração Visual + Autoridade Consultiva';
  } else if (/gostei|top|show|adorei|curti|vamos|bora|quero fechar|muito bom/.test(joined)) {
    perfil = 'ENTUSIASMADO';
    descricaoPerfil = 'Demonstra receptividade e engajamento (hipótese) — aproveite o momento para aprofundar a necessidade e conduzir ao fechamento com passo simples.';
    framework = 'AIDA (Desejo → Ação)';
    tecnica = 'Fechamento Consultivo / por Etapas';
  } else if (/vou pensar|sócio|socio|depois|sem tempo|talvez|avaliar/.test(joined)) {
    perfil = 'INDECISO';
    descricaoPerfil = 'Adia decisão ou precisa de segurança adicional (hipótese) — simplifique as opções e faça pergunta calibrada para descobrir a barreira real.';
    framework = 'NEPQ (Perguntas Calibradas)';
    tecnica = 'Rotulagem Emocional + Redução de Risco Percebido';
  } else if (/golpe|confiável|confiavel|garantia|pesquisando outras|outra empresa|já tive problema/.test(joined)) {
    perfil = 'DESCONFIADO';
    descricaoPerfil = 'Cauteloso quanto à contratação (hipótese) — transparência total, zero promessa exagerada e prova concreta via modelo pronto do nicho.';
    framework = 'NEPQ + Redução de Risco';
    tecnica = 'Transparência + Demonstração Real';
  } else if (avgLen > 0 && avgLen <= 22) {
    perfil = 'OBJETIVO';
  }

  return { perfil, descricaoPerfil, framework, tecnica };
}

export function generateExpertNegotiationAnalysis(lead = {}, config = {}) {
  const intel = analyzeLeadIntelligence(lead);
  const qual = calculateLeadQualification(lead);
  const history = Array.isArray(lead.conversationHistory) ? lead.conversationHistory : [];
  const psych = analyzeBuyerPsychology(lead, history);
  const demo = resolveDemoLinkForLead(lead, config);
  const lastObj = Array.isArray(lead.objecoesApresentadas) && lead.objecoesApresentadas.length > 0
    ? lead.objecoesApresentadas[lead.objecoesApresentadas.length - 1]
    : 'Nenhuma objeção explícita registrada ainda';

  const etapa = lead.etapaFunil || 'PRIMEIRA_ABORDAGEM';
  const diagnosticoComercial = `${intel.empresa} (${intel.segmento} em ${intel.cidade}) está na etapa "${etapa}" com qualificação ${qual.pontuacao}/100 (${qual.temperatura}). ${lead.principalDor ? `Dor observada: ${lead.principalDor}.` : 'Dor ainda em validação consultiva.'}`;

  let estrategiaAbordagem = 'Conduzir com perguntas calibradas (SPIN/NEPQ), reforçar contraste antes × depois e direcionar para o fechamento.';
  let mensagemPronta = '';
  let proximoPasso = 'Validar principal prioridade da empresa e apresentar pacote completo ancorado.';

  if (psych.perfil === 'SENSIVEL_A_PRECO') {
    estrategiaAbordagem = 'Reenquadrar preço em valor percebido e custo de oportunidade (sem oferecer desconto automático) e apresentar pacote completo primeiro.';
    mensagemPronta = `Entendo totalmente olhar o investimento com cuidado! O foco aqui é criar uma estrutura que trabalhe pela ${intel.empresa} todos os dias no celular e no WhatsApp. Entre começar com o pacote completo ou uma versão mais enxuta em etapas, qual faz mais sentido para o momento de vocês?`;
    proximoPasso = 'Fechamento por alternativas (pacote completo vs essencial/etapas).';
  } else if (psych.perfil === 'ENTUSIASMADO') {
    estrategiaAbordagem = 'Aproveitar o momentum positivo com fechamento consultivo direto e próximo passo datado.';
    mensagemPronta = `Que ótimo que fez sentido para a ${intel.empresa}! Para já colocarmos no ar com a identidade de vocês, prefere que eu te passe agora as condições do pacote completo para fecharmos ainda esta semana?`;
    proximoPasso = 'Apresentar condições comerciais e formalizar fechamento.';
  } else if (psych.perfil === 'INDECISO') {
    estrategiaAbordagem = 'Reduzir atrito e identificar o bloqueio real com pergunta calibrada de fechamento por barreira.';
    mensagemPronta = `Tranquilo, sem pressa alguma! Só para eu conseguir te ajudar da melhor forma: hoje existe algum ponto específico sobre o projeto da ${intel.empresa} — valor, prazo ou funcionamento — que ainda ficou em aberto pra você?`;
    proximoPasso = 'Isolar a barreira real e reenquadrar com clareza.';
  } else {
    estrategiaAbordagem = demo
      ? `Usar demonstração visual real (${demo.label}) para elevar valor percebido e conduzir para escolha de escopo.`
      : 'Explicar etapas concretas de entrega e conduzir com pergunta de fechamento consultivo.';
    mensagemPronta = demo
      ? `Olha só esse modelo pronto de ${demo.label} que mostra exatamente como fica na prática no celular: ${demo.url}\n\nFaz sentido avançarmos para montarmos uma estrutura personalizada assim para a ${intel.empresa}?`
      : `Para deixar bem objetivo: nós cuidamos de toda a estrutura personalizada da ${intel.empresa} focada em gerar contatos e pedidos direto no seu WhatsApp. Faz sentido avançarmos para eu te passar as condições e o prazo de entrega?`;
    proximoPasso = 'Confirmar aderência e conduzir para apresentação de condições / fechamento.';
  }

  return {
    diagnosticoComercial,
    perfilInteresse: `${psych.perfil} — ${psych.descricaoPerfil}`,
    principalObjecao: lastObj,
    tecnicaPsicologica: `${psych.framework} | ${psych.tecnica}`,
    estrategiaAbordagem,
    mensagemPronta,
    proximoPasso
  };
}

// ============================================================================
// ALPHA CLOSER AI — QUEBRA DE OBJEÇÕES (12 CATEGORIAS), RECUPERAÇÃO & FECHAMENTO (5 PARTES)
// ============================================================================
export function generateAlphaCloserPlaybook({ lead = {}, objectionText = '', config = {} }) {
  const intel = analyzeLeadIntelligence(lead);
  const history = Array.isArray(lead.conversationHistory) ? lead.conversationHistory : [];
  const rawObj = String(objectionText || lead.ultimaMensagemCliente || '').trim();
  const t = normalizeText(rawObj);
  const demo = resolveDemoLinkForLead(lead, config);

  let categoria = 'SILÊNCIO / RECUPERAÇÃO';
  let perfilAdaptativo = 'PRAGMÁTICO';
  let diagnostico = `A conversa com ${intel.empresa} esfriou ou ficou sem resposta após o último contato. Precisamos reabrir sem pressão nem cobrança.`;
  let objetivo = 'Reabrir o diálogo com leveza e confirmar se o projeto ainda faz sentido neste momento.';
  let estrategia = 'Recuperação Consultiva (Pergunta Calibrada + Zero Pressão)';
  let respostaPronta = `Oi! Passando rapidamente porque fiquei com uma dúvida sobre nossa conversa. Você ainda considera melhorar a presença digital da ${intel.empresa} ou esse projeto acabou ficando para outro momento?`;
  let proximoPasso = 'Se responder positivo, conduzir para fechamento por próximo passo (R$ 400 — R$ 200 entrada + R$ 200 na entrega). Se disser que ficou pra depois, encerrar com elegância.';

  if (/caro|or[çc]amento|sem dinheiro|n[aã]o tenho dinheiro|apertado/.test(t)) {
    categoria = 'PREÇO';
    perfilAdaptativo = 'FINANCEIRO';
    diagnostico = 'Resistência ligada ao investimento inicial ou percepção de valor ainda incompleta.';
    objetivo = 'Isolar se a barreira é fluxo de caixa ou percepção de valor — sem oferecer desconto automático.';
    estrategia = 'Isolamento de Objeção + Reenquadramento de Valor + Redução de Risco (200 + 200)';
    respostaPronta = `Entendo perfeitamente. Só para eu compreender: o que pesou mais para você foi o investimento inicial (*R$ 200 de entrada* e *R$ 200 só na entrega*) ou ainda não conseguiu visualizar o retorno que essa estrutura própria pode trazer para a ${intel.empresa}?`;
    proximoPasso = 'Se for valor, reforçar custo de oportunidade (taxas de terceiros / buscas perdidas). Se for fluxo, propor fechamento por compromisso com data combinada.';
  } else if (/mais barato|outro profissional|concorrente|cobra menos/.test(t)) {
    categoria = 'COMPARAÇÃO';
    perfilAdaptativo = 'ANALÍTICO';
    diagnostico = 'O cliente está comparando propostas apenas pelo menor preço, possivelmente comparando entregas diferentes.';
    objetivo = 'Deslocar a comparação de preço bruto para nível de entrega, personalização e conversão.';
    estrategia = 'Contraste de Valor + Pergunta Calibrada';
    respostaPronta = `Entendo. Hoje existem diferentes profissionais e propostas no mercado. Mas me diz: além do preço, o que você está considerando na hora de escolher para a ${intel.empresa}? Quero entender se estamos comparando exatamente o mesmo nível de entrega.`;
    proximoPasso = 'Destacar personalização real, velocidade no celular e suporte próximo; depois conduzir com fechamento por resumo de benefícios.';
  } else if (/s[oó]cio|esposa|marido|equipe|consultar/.test(t)) {
    categoria = 'AUTORIDADE';
    perfilAdaptativo = 'RELACIONAL';
    diagnostico = 'A decisão é compartilhada; o interlocutor precisa de argumentos claros para apresentar ao sócio/parceiro.';
    objetivo = 'Descobrir a principal dúvida do sócio e equipar o contato com um resumo objetivo.';
    estrategia = 'Acolhimento + Alinhamento de Decisores + Demonstração Real';
    respostaPronta = `Perfeito! Inclusive, acho importante que vocês estejam alinhados. Qual seria a principal dúvida que ele(a) provavelmente teria? Posso te passar as informações de forma organizada${demo ? ` junto com o modelo (${demo.url})` : ''} para facilitar essa decisão.`;
    proximoPasso = 'Enviar resumo de 3 pontos (o que entregamos, prazo e R$ 200 entrada + R$ 200 na entrega) e agendar retorno combinado.';
  } else if (/pagar.*depois|medo|n[aã]o conhe[çc]o|receio|confi[aá]vel|garantia/.test(t)) {
    categoria = 'DESCONFIANÇA FINANCEIRA';
    perfilAdaptativo = 'ANALÍTICO';
    diagnostico = 'Receio legítimo de investir sem garantia de entrega ou sem conhecer o processo.';
    objetivo = 'Eliminar insegurança com transparência de etapas e divisão 50/50 (R$ 200 entrada + R$ 200 só na entrega).';
    estrategia = 'Redução de Risco Percebido + Transparência de Processo';
    respostaPronta = `Entendo totalmente seu cuidado! Trabalhamos justamente para dar segurança total: você acompanha a criação personalizada da ${intel.empresa} e paga *R$ 200 de entrada* para iniciarmos e os outros *R$ 200 somente quando o projeto estiver pronto e aprovado*. Existe alguma dúvida sobre as etapas de entrega que eu possa esclarecer?`;
    proximoPasso = 'Após validar a segurança no processo, aplicar Fechamento por Compromisso: "Resolvendo esse ponto, podemos iniciar hoje?"';
  } else if (/instagram|j[aá] tenho site|n[aã]o preciso/.test(t)) {
    categoria = 'NECESSIDADE';
    perfilAdaptativo = 'PRAGMÁTICO';
    diagnostico = 'O cliente acredita que o canal atual (Instagram/WhatsApp) já supre toda a demanda.';
    objetivo = 'Mostrar que a solução complementa (não substitui) o Instagram, organizando pedidos e captando quem pesquisa no Google.';
    estrategia = 'Reenquadramento + Contraste de Valor';
    respostaPronta = `Isso é ótimo! O Instagram é importante para atrair e manter relacionamento. A proposta não é substituir seu Instagram, mas criar um espaço próprio da ${intel.empresa} para apresentar tudo organizado, facilitar o pedido direto no WhatsApp e converter quem ainda não conhece vocês.`;
    proximoPasso = 'Perguntar se faz sentido ver o modelo pronto do segmento e avançar para o pacote de R$ 400.';
  } else if (/vou pensar|analisar|avaliar|depois|m[eê]s que vem|sem tempo/.test(t)) {
    categoria = 'INDECISÃO / TEMPO';
    perfilAdaptativo = 'INDECISO';
    diagnostico = 'Adiamento da decisão — geralmente esconde uma dúvida específica não verbalizada (valor, prazo ou retorno).';
    objetivo = 'Descobrir gentilmente qual ponto específico ainda está gerando dúvida.';
    estrategia = 'Isolamento de Objeção + Pergunta Calibrada';
    respostaPronta = `Claro, é importante avaliar antes de tomar uma decisão. Mas me conta uma coisa: existe algum ponto específico sobre o projeto da ${intel.empresa} que ainda está te deixando em dúvida? Se for algo que eu consiga esclarecer, posso te ajudar agora.`;
    proximoPasso = 'Isolar a dúvida real, responder com objetividade e aplicar Fechamento por Alternativas.';
  } else if (/n[aã]o tenho interesse|sem interesse/.test(t)) {
    categoria = 'DESINTERESSE';
    perfilAdaptativo = 'PRAGMÁTICO';
    diagnostico = 'Recusa inicial — validar educadamente uma única vez se já está atendido ou encerrar respeitando a autonomia.';
    objetivo = 'Validar sem insistir e encerrar com profissionalismo se a recusa for definitiva.';
    estrategia = 'Respeito à Autonomia + Diagnóstico Leve';
    respostaPronta = `Sem problemas! Só para eu entender e não insistir em algo que não faz sentido: você já possui uma solução que atende bem a ${intel.empresa} ou simplesmente não está pensando nisso neste momento?`;
    proximoPasso = 'Se confirmar recusa definitiva, agradecer e encerrar sem novos disparos.';
  }

  return {
    categoriaObjecao: categoria,
    perfilAdaptativo,
    diagnostico,
    objetivo,
    estrategia,
    respostaPronta,
    proximoPasso,
    historicoAnalisado: history.length
  };
}
