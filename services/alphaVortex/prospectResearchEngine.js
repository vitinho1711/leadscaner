/**
 * services/alphaVortex/prospectResearchEngine.js
 * ALPHA VORTEX — INTELLIGENT PROSPECT RESEARCH & PERSONALIZED OUTREACH (Módulos 1 a 11)
 *
 * Princípio central: MENOS DISPAROS. MAIS PESQUISA. MAIS PERSONALIZAÇÃO. MAIS CONEXÃO.
 * - Nunca inventa dados ausentes nem investiga dados privados/pessoais sem relevância comercial.
 * - Separa rigorosamente FATOS CONFIRMADOS, HIPÓTESES COMERCIAIS e INFORMAÇÕES DESCONHECIDAS.
 * - Avalia Qualidade da Personalização (0–100) com trava automática abaixo de 80 (<60 bloqueia, 60–79 revisão humana, 80+ apta).
 * - Gerencia Cadência Inteligente D1, D3, D6, D10, D15 e D21 com interrupção imediata ao receber resposta (Módulo 8).
 * - Registra aprendizado por estratégia A–H, segmento e etapa da cadência (Módulo 11).
 */

import { analyzeLeadIntelligence, cleanLeadCompanyName, cleanLeadSegment, cleanLeadCity } from './salesAgentEngine.js';

const LINK_AGGREGATOR_DOMAINS = [
  'linktr.ee', 'linktree.com', 'beacons.ai', 'bio.site', 'campsite.bio',
  'taplink.cc', 'instabio.cc', 'linkbio.co', 'bio.link', 'lnk.bio', 'carrd.co', 'solo.to'
];

const SPAM_OR_FORBIDDEN_PHRASES = [
  'garantimos aumento',
  'dobrar suas vendas',
  'resultado garantido',
  'últimas vagas',
  'ultimas vagas',
  'só hoje',
  'so hoje',
  'vocês estão perdendo vendas',
  'voces estao perdendo vendas',
  'seu atendimento é ruim',
  'promoção imperdível'
];

export const OUTREACH_STRATEGIES = {
  A: { id: 'A', code: 'ESTRATEGIA_A_OPORTUNIDADE', name: 'Estratégia A — Oportunidade Identificada', focus: 'Observação pública real + possibilidade concreta de melhoria' },
  B: { id: 'B', code: 'ESTRATEGIA_B_CURIOSIDADE', name: 'Estratégia B — Curiosidade', focus: 'Oportunidade comercial despertando curiosidade sem entregar tudo de imediato' },
  C: { id: 'C', code: 'ESTRATEGIA_C_EXPERIENCIA_CLIENTE', name: 'Estratégia C — Experiência do Cliente', focus: 'Facilitar a jornada de quem consulta, pede ou agenda' },
  D: { id: 'D', code: 'ESTRATEGIA_D_CRESCIMENTO', name: 'Estratégia D — Crescimento', focus: 'Fortalecer captação pelo Google e apresentação comercial' },
  E: { id: 'E', code: 'ESTRATEGIA_E_ORGANIZACAO', name: 'Estratégia E — Organização', focus: 'Organizar pedidos, atendimentos, contatos e follow-up comercial' },
  F: { id: 'F', code: 'ESTRATEGIA_F_DIFERENCIACAO', name: 'Estratégia F — Diferenciação', focus: 'Destacar diferenciais e autoridade da empresa com mais profissionalismo' },
  G: { id: 'G', code: 'ESTRATEGIA_G_DIAGNOSTICO_CONSULTIVO', name: 'Estratégia G — Diagnóstico Consultivo', focus: 'Abrir conversa com pergunta inteligente sobre a rotina do segmento' },
  H: { id: 'H', code: 'ESTRATEGIA_H_OFERTA_VALOR', name: 'Estratégia H — Oferta de Valor', focus: 'Oferecer prévia visual gratuita ou análise inicial personalizada' }
};

export const DEFAULT_CADENCE_SCHEDULE = [
  { step: 1, day: 1, key: 'D1', label: 'Dia 1 — Primeira Abordagem', goal: 'Chamar atenção e iniciar conexão com observação real e pergunta leve', minHoursSincePrev: 0 },
  { step: 2, day: 3, key: 'D3', label: 'Dia 3 — Segunda Abordagem', goal: 'Acrescentar contexto sob um novo ângulo da oportunidade', minHoursSincePrev: 48 },
  { step: 3, day: 6, key: 'D6', label: 'Dia 6 — Terceira Abordagem', goal: 'Entregar valor apresentando uma ideia prática aplicada ao negócio', minHoursSincePrev: 72 },
  { step: 4, day: 10, key: 'D10', label: 'Dia 10 — Quarta Abordagem', goal: 'Despertar interesse oferecendo prévia gratuita ou análise inicial', minHoursSincePrev: 96 },
  { step: 5, day: 15, key: 'D15', label: 'Dia 15 — Quinta Abordagem', goal: 'Facilitar decisão mostrando como conhecer a estrutura sem compromisso', minHoursSincePrev: 120 },
  { step: 6, day: 21, key: 'D21', label: 'Dia 21 — Encerramento Respeitoso', goal: 'Encerrar respeitosamente a sequência deixando portas abertas', minHoursSincePrev: 144 }
];

function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// ============================================================================
// MÓDULO 1 — PESQUISA PRÉVIA OBRIGATÓRIA (FONTES PÚBLICAS E VERIFICÁVEIS)
// ============================================================================
export async function inspectPublicWebsiteSignals(rawUrl = '') {
  if (!rawUrl || rawUrl === 'não informado') return null;
  let url = String(rawUrl).trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  const lower = url.toLowerCase();
  if (lower.includes('wa.me') || lower.includes('whatsapp.com') || lower.includes('instagram.com') || lower.includes('facebook.com')) {
    return null;
  }

  const isAggregator = LINK_AGGREGATOR_DOMAINS.some(d => lower.includes(d));

  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; AlphaVortexCommercialResearch/1.0)',
        'Accept': 'text/html,application/xhtml+xml'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000)
    });

    const checkedAt = new Date().toISOString();
    if (!resp.ok) {
      return {
        url,
        reachable: false,
        statusHttp: resp.status,
        isAggregator,
        checkedAt
      };
    }

    const html = (await resp.text()).slice(0, 120000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]{1,200}?)<\/title>/i);
    const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,300})["']/i)
      || html.match(/<meta[^>]+content=["']([^"']{1,300})["'][^>]+name=["']description["']/i);
    const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
    const hasWhatsappCta = /wa\.me\/|api\.whatsapp\.com\/send|whatsapp/i.test(html);
    const hasCatalogOrStore = /cat[aá]logo|card[aá]pio|carrinho|comprar|adicionar ao carrinho|woocommerce|shopify|nuvemshop/i.test(html);
    const hasBookingOrQuoteForm = /agendar|agendamento|solicitar or[çc]amento|pe[çc]a um or[çc]amento|<form\b/i.test(html);

    const igMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,30})/i);
    const liMatch = html.match(/https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_-]+/i);

    // Extrai responsável técnico / sócio / diretor SOMENTE se publicado institucionalmente no próprio site comercial
    let publicResponsible = null;
    const respMatch = html.match(/(?:Respons[aá]vel\s+T[eé]cnico|Diretor(?:a)?(?:\s+Comercial|\s+Executivo)?|Fundador(?:a)?|S[oó]cio(?:a)?[- ]Administrador(?:a)?|Dr\(a\)\.|Dr\.|Dra\.)\s*:?\s*([A-ZÀ-Ÿ][a-zà-ÿ]+(?:\s+[A-ZÀ-Ÿ][a-zà-ÿ]+){1,3})/);
    if (respMatch && respMatch[1]) {
      publicResponsible = {
        nome: decodeHtmlEntities(respMatch[1]),
        cargo: decodeHtmlEntities(respMatch[0].split(respMatch[1])[0].replace(/[:\s]+$/, '').trim()) || 'Responsável Institucional',
        fonte: url
      };
    }

    return {
      url,
      reachable: true,
      statusHttp: resp.status,
      isAggregator,
      title: titleMatch ? decodeHtmlEntities(titleMatch[1]) : '',
      metaDescription: descMatch ? decodeHtmlEntities(descMatch[1]) : '',
      hasViewport,
      hasWhatsappCta,
      hasCatalogOrStore,
      hasBookingOrQuoteForm,
      detectedInstagram: igMatch ? `@${igMatch[1].toLowerCase()}` : null,
      detectedLinkedin: liMatch ? liMatch[0] : null,
      publicResponsible,
      checkedAt
    };
  } catch {
    return {
      url,
      reachable: false,
      statusHttp: 0,
      isAggregator,
      checkedAt: new Date().toISOString()
    };
  }
}

export async function conductProspectResearch(lead = {}, options = {}) {
  const { allLeads = [], skipNetwork = false } = options;
  const nowIso = new Date().toISOString();
  const intel = analyzeLeadIntelligence(lead);
  const sources = [];

  // Fonte 1: Perfil comercial público registrado no CRM (Google Perfil da Empresa / Instagram Comercial)
  if (lead.origem === 'instagram' || lead.instagramHandle) {
    const cleanIg = String(lead.instagramHandle || '').replace(/^@+/, '');
    sources.push({
      tipo: 'perfil_instagram_comercial',
      descricao: `Perfil comercial público no Instagram${cleanIg ? ` (@${cleanIg})` : ''}`,
      url: cleanIg ? `https://www.instagram.com/${cleanIg}/` : null,
      consultadoEm: lead.discoveredAt || lead.lastInteraction || nowIso,
      verificado: true
    });
  } else {
    sources.push({
      tipo: 'perfil_google_empresa',
      descricao: `Ficha pública comercial no Google (${intel.empresa} — ${intel.cidade})`,
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${intel.empresa} ${intel.cidade}`)}`,
      consultadoEm: lead.lastInteraction || nowIso,
      verificado: true
    });
  }

  // Fonte 2: Inspeção técnica em tempo real do site público (quando cadastrado)
  let siteAudit = null;
  if (!skipNetwork && lead.site && lead.site !== 'não informado') {
    siteAudit = await inspectPublicWebsiteSignals(lead.site);
    if (siteAudit) {
      sources.push({
        tipo: siteAudit.isAggregator ? 'agregador_links_publico' : 'site_institucional_publico',
        descricao: siteAudit.reachable
          ? `Site público auditado (${siteAudit.title || siteAudit.url})`
          : `URL registrada inacessível ou fora do ar (${siteAudit.url})`,
        url: siteAudit.url,
        consultadoEm: siteAudit.checkedAt,
        verificado: siteAudit.reachable
      });
    }
  }

  // Concorrentes locais relevantes na própria base verificada (somente se houver dados reais na mesma cidade e nicho!)
  const peerCompetitorsWithSite = Array.isArray(allLeads)
    ? allLeads.filter(other =>
        other.id !== lead.id &&
        other.hasSite &&
        other.site &&
        other.site !== 'não informado' &&
        cleanLeadCity(other.cidade).toLowerCase() === intel.cidade.toLowerCase() &&
        cleanLeadSegment(other.nicho) === intel.segmento
      ).slice(0, 3).map(c => cleanLeadCompanyName(c.nome))
    : [];

  // Responsável publicamente identificado (NUNCA inventa nome ou cargo quando ausente!)
  const publicOwnerName =
    (lead.responsavelDecisao && !/identifica|confirmado|recep/i.test(lead.responsavelDecisao) ? lead.responsavelDecisao : '') ||
    (lead.nomeContato && lead.nomeContato !== 'não informado' ? lead.nomeContato : '') ||
    (lead.contato && lead.contato !== 'não informado' && lead.contato.toLowerCase() !== intel.empresa.toLowerCase() ? lead.contato : '') ||
    siteAudit?.publicResponsible?.nome ||
    null;

  const publicOwnerRole =
    lead.cargoResponsavel ||
    siteAudit?.publicResponsible?.cargo ||
    (publicOwnerName ? 'Responsável Comercial / Gestão (a confirmar na conversa)' : 'Não identificado publicamente');

  const ratingNum = parseFloat(String(lead.nota || lead.rating || '').replace(',', '.'));
  const reviewsNum = parseInt(String(lead.reviews || lead.reviewsCount || '0').replace(/\D/g, ''), 10) || 0;

  // Diferenciais públicos reais identificáveis (somente quando sustentados por dados reais!)
  const diferenciaisIdentificados = [];
  if (!isNaN(ratingNum) && ratingNum >= 4.5 && reviewsNum >= 10) {
    diferenciaisIdentificados.push(`Boa reputação pública no Google (${ratingNum.toFixed(1)} estrelas em ${reviewsNum} avaliações)`);
  } else if (!isNaN(ratingNum) && ratingNum >= 4.5) {
    diferenciaisIdentificados.push(`Avaliação positiva no perfil público do Google (${ratingNum.toFixed(1)} estrelas)`);
  }
  if (siteAudit?.title) {
    diferenciaisIdentificados.push(`Posicionamento público na web: "${siteAudit.title.slice(0, 90)}"`);
  }
  if (lead.bio && String(lead.bio).trim().length > 15) {
    diferenciaisIdentificados.push(`Descrição comercial pública: "${String(lead.bio).trim().slice(0, 110)}"`);
  }

  return {
    pesquisadoEm: nowIso,
    empresa: {
      nomeComercial: intel.empresa,
      segmentoAtuacao: intel.segmento,
      vertical: intel.vertical,
      localizacao: intel.cidade,
      servicosProdutos: siteAudit?.metaDescription || lead.bio || `Atuação comercial em ${intel.segmento}`,
      siteInstitucional: intel.hasVerifiedSite ? lead.site : (siteAudit?.isAggregator ? `Agregador de links (${lead.site})` : 'Não encontrado em fonte pública'),
      instagram: lead.instagramHandle ? `@${String(lead.instagramHandle).replace(/^@+/, '')}` : (siteAudit?.detectedInstagram || 'Não identificado'),
      linkedin: siteAudit?.detectedLinkedin || 'Não identificado',
      avaliacoesPublicas: !isNaN(ratingNum) ? { nota: ratingNum, totalAvaliacoes: reviewsNum } : null,
      posicionamentoComercial: siteAudit?.title || (intel.hasVerifiedSite ? 'Presença com domínio próprio' : 'Captação concentrada em canais diretos / busca local'),
      diferenciaisIdentificados,
      presencaDigital: intel.digitalPresenceSummary,
      formasContato: [
        (lead.whatsapp && lead.whatsapp !== 'não informado') ? 'WhatsApp comercial público' : null,
        (lead.telefone && lead.telefone !== 'não informado') ? 'Telefone público' : null,
        siteAudit?.hasWhatsappCta ? 'Botão WhatsApp no site' : null,
        siteAudit?.hasBookingOrQuoteForm ? 'Formulário no site' : null
      ].filter(Boolean),
      concorrentesLocaisComSite: peerCompetitorsWithSite,
      siteAudit
    },
    responsavel: {
      nome: publicOwnerName,
      cargo: publicOwnerName ? publicOwnerRole : null,
      identificadoPublicamente: Boolean(publicOwnerName),
      fonteResponsavel: siteAudit?.publicResponsible?.fonte || (publicOwnerName ? 'Cadastro comercial público' : null)
    },
    fontesConsultadas: sources
  };
}

// ============================================================================
// MÓDULO 2 — DIAGNÓSTICO DE OPORTUNIDADES (FATOS x HIPÓTESES x DESCONHECIDOS)
// ============================================================================
export function diagnoseCommercialOpportunities(lead = {}, research = {}) {
  const emp = research.empresa || {};
  const audit = emp.siteAudit || null;
  const vertical = emp.vertical || 'servicos_locais';

  const fatosConfirmados = [];
  const hipotesesComerciais = [];
  const informacoesDesconhecidas = [];
  const oportunidades = [];

  // 1. FATOS CONFIRMADOS (100% comprovados nas fontes públicas consultadas)
  if (emp.siteInstitucional === 'Não encontrado em fonte pública') {
    fatosConfirmados.push({
      tipo: 'FATO_CONFIRMADO',
      descricao: `Não há site institucional próprio vinculado ao cadastro público da ${emp.nomeComercial}.`,
      fonte: research.fontesConsultadas?.[0]?.descricao || 'Ficha pública comercial'
    });
    oportunidades.push({
      codigo: 'SEM_SITE_INSTITUCIONAL',
      titulo: 'Criação de página/site institucional próprio focado em conversão no Google',
      prioridade: 'alta'
    });
  } else if (audit && audit.isAggregator) {
    fatosConfirmados.push({
      tipo: 'FATO_CONFIRMADO',
      descricao: `A empresa utiliza um agregador genérico de links (${audit.url}) em vez de página própria com identidade da marca.`,
      fonte: audit.url
    });
    oportunidades.push({
      codigo: 'SUBSTITUIR_AGREGADOR_POR_PAGINA',
      titulo: 'Página própria profissional unificando apresentação comercial e contato rápido',
      prioridade: 'alta'
    });
  } else if (audit && audit.reachable === false) {
    fatosConfirmados.push({
      tipo: 'FATO_CONFIRMADO',
      descricao: `O link de site registrado publicamente (${audit.url}) não carregou corretamente na verificação.`,
      fonte: audit.url
    });
    oportunidades.push({
      codigo: 'REESTRUTURACAO_SITE_INACESSIVEL',
      titulo: 'Reestruturação de site institucional rápido e acessível no celular',
      prioridade: 'alta'
    });
  } else if (audit && audit.reachable) {
    fatosConfirmados.push({
      tipo: 'FATO_CONFIRMADO',
      descricao: `A empresa já possui site publicado (${audit.url}).`,
      fonte: audit.url
    });
    if (!audit.hasViewport) {
      fatosConfirmados.push({
        tipo: 'FATO_CONFIRMADO',
        descricao: 'O site atual não apresenta tag de adaptação mobile (viewport) na página inicial.',
        fonte: audit.url
      });
      oportunidades.push({
        codigo: 'MODERNIZACAO_NAVEGACAO_MOBILE',
        titulo: 'Modernização da experiência mobile para quem acessa pelo celular',
        prioridade: 'alta'
      });
    }
    if (!audit.hasWhatsappCta) {
      fatosConfirmados.push({
        tipo: 'FATO_CONFIRMADO',
        descricao: 'Não foi identificado botão direto de WhatsApp na página inicial do site.',
        fonte: audit.url
      });
      oportunidades.push({
        codigo: 'INTEGRACAO_CONVERSAO_WHATSAPP',
        titulo: 'Canal rápido de conversão e orçamento integrado ao WhatsApp',
        prioridade: 'media'
      });
    }
    if ((vertical === 'varejo_comercio' || vertical === 'alimentacao_delivery') && !audit.hasCatalogOrStore) {
      fatosConfirmados.push({
        tipo: 'FATO_CONFIRMADO',
        descricao: 'O site atual é institucional e não exibe catálogo/cardápio interativo de produtos.',
        fonte: audit.url
      });
      oportunidades.push({
        codigo: 'AUSENCIA_CATALOGO_DIGITAL',
        titulo: vertical === 'alimentacao_delivery' ? 'Cardápio digital próprio integrado ao WhatsApp' : 'Catálogo digital organizado de produtos',
        prioridade: 'alta'
      });
    }
  }

  if (emp.avaliacoesPublicas && emp.avaliacoesPublicas.nota >= 4.5) {
    fatosConfirmados.push({
      tipo: 'FATO_CONFIRMADO',
      descricao: `Perfil bem avaliado pelos clientes (${emp.avaliacoesPublicas.nota} estrelas).`,
      fonte: 'Perfil público no Google'
    });
  }

  if (emp.concorrentesLocaisComSite?.length > 0 && emp.siteInstitucional === 'Não encontrado em fonte pública') {
    fatosConfirmados.push({
      tipo: 'FATO_CONFIRMADO',
      descricao: `Outras empresas do mesmo segmento em ${emp.localizacao} já utilizam páginas próprias na busca local.`,
      fonte: 'Índice público regional'
    });
  }

  // Oportunidades específicas por vertical quando não tem site
  if (emp.siteInstitucional === 'Não encontrado em fonte pública') {
    if (vertical === 'varejo_comercio') {
      oportunidades.unshift({
        codigo: 'AUSENCIA_CATALOGO_DIGITAL',
        titulo: 'Catálogo digital próprio para apresentar produtos e agilizar pedidos no WhatsApp',
        prioridade: 'alta'
      });
    } else if (vertical === 'alimentacao_delivery') {
      oportunidades.unshift({
        codigo: 'CANAL_PROPRIO_CARDAPIO',
        titulo: 'Cardápio digital próprio para pedidos diretos no WhatsApp sem depender só de apps terceiros',
        prioridade: 'alta'
      });
    }
  }

  if (oportunidades.length === 0) {
    oportunidades.push({
      codigo: 'ORGANIZACAO_CRM_AUTOMACAO',
      titulo: 'Estrutura de CRM comercial e automação de acompanhamento de leads no WhatsApp',
      prioridade: 'media'
    });
  }

  // 2. HIPÓTESES COMERCIAIS (NUNCA afirmadas como fato — sempre convertidas em perguntas consultivas!)
  if (vertical === 'varejo_comercio') {
    hipotesesComerciais.push({
      tipo: 'HIPOTESE_COMERCIAL',
      hipotese: 'Possibilidade de a equipe gastar tempo respondendo preços e fotos individualmente no WhatsApp.',
      perguntaConsultiva: 'Hoje os clientes já conseguem consultar os produtos e faixas de valor em algum catálogo ou vocês costumam responder tudo individualmente pelo WhatsApp?'
    });
  } else if (vertical === 'alimentacao_delivery') {
    hipotesesComerciais.push({
      tipo: 'HIPOTESE_COMERCIAL',
      hipotese: 'Possibilidade de alta dependência de plataformas de terceiros ou atendimento manual nos horários de pico.',
      perguntaConsultiva: 'Hoje os pedidos chegam mais por aplicativos de entrega ou vocês já contam com um cardápio digital próprio direto no WhatsApp?'
    });
  } else if (vertical === 'imobiliaria_alto_ticket') {
    hipotesesComerciais.push({
      tipo: 'HIPOTESE_COMERCIAL',
      hipotese: 'Possível dificuldade em acompanhar o histórico e o follow-up de todos os interessados que entram na semana.',
      perguntaConsultiva: 'Quando entram vários contatos interessados ao mesmo tempo, vocês já usam algum CRM para acompanhar cada negociação ou controlam pelo WhatsApp mesmo?'
    });
  } else if (vertical === 'saude_beleza_agenda') {
    hipotesesComerciais.push({
      tipo: 'HIPOTESE_COMERCIAL',
      hipotese: 'Possibilidade de a confirmação de horários e dúvidas iniciais ocuparem bastante tempo manual da recepção.',
      perguntaConsultiva: 'Hoje os agendamentos e dúvidas iniciais são organizados manualmente pelo WhatsApp ou vocês já utilizam alguma página/sistema de apoio?'
    });
  } else {
    hipotesesComerciais.push({
      tipo: 'HIPOTESE_COMERCIAL',
      hipotese: 'Possibilidade de melhorar a apresentação profissional e agilizar pedidos de orçamento vindos do Google.',
      perguntaConsultiva: 'Hoje quando um cliente novo encontra vocês pela internet, como vocês costumam apresentar os serviços e organizar os orçamentos?'
    });
  }

  // 3. INFORMAÇÕES DESCONHECIDAS (a descobrir durante a conversa)
  if (!research.responsavel?.identificadoPublicamente) {
    informacoesDesconhecidas.push('Quem é a pessoa responsável pela decisão comercial/administrativa');
  }
  informacoesDesconhecidas.push('Qual canal traz a maior fatia de clientes novos atualmente');
  informacoesDesconhecidas.push('Se já utilizam alguma ferramenta interna de gestão ou CRM');

  return {
    fatosConfirmados,
    hipotesesComerciais,
    informacoesDesconhecidas,
    oportunidadePrincipal: oportunidades[0],
    oportunidadesSecundarias: oportunidades.slice(1)
  };
}

// ============================================================================
// MÓDULOS 3, 4 e 6 — PERSONALIZAÇÃO, SELETOR DE ESTRATÉGIA (A–H) & OFERTA DE VALOR
// ============================================================================
export function matchValueOffer(vertical = 'servicos_locais', mainOpportunityCode = '') {
  if (vertical === 'alimentacao_delivery' || mainOpportunityCode === 'CANAL_PROPRIO_CARDAPIO') {
    return {
      tipo: 'SIMULACAO_CARDAPIO_DIGITAL',
      titulo: 'Prévia gratuita de um cardápio digital personalizado com pedido direto no WhatsApp',
      descricaoCurta: 'uma prévia visual de como ficaria um cardápio digital próprio da empresa integrado ao WhatsApp'
    };
  }
  if (vertical === 'varejo_comercio' || mainOpportunityCode === 'AUSENCIA_CATALOGO_DIGITAL') {
    return {
      tipo: 'DEMONSTRACAO_CATALOGO_LOJA',
      titulo: 'Demonstração gratuita de um catálogo digital / vitrine online da empresa',
      descricaoCurta: 'uma prévia visual de um catálogo digital organizado com os produtos caindo direto no WhatsApp'
    };
  }
  if (vertical === 'imobiliaria_alto_ticket' || mainOpportunityCode === 'ORGANIZACAO_CRM_AUTOMACAO') {
    return {
      tipo: 'DEMONSTRACAO_CRM_ACOMPANHAMENTO',
      titulo: 'Demonstração prática de um painel de CRM comercial e organização de contatos',
      descricaoCurta: 'uma simulação prática de como organizar cada contato por etapa comercial sem perder oportunidades'
    };
  }
  if (mainOpportunityCode === 'MODERNIZACAO_NAVEGACAO_MOBILE' || mainOpportunityCode === 'INTEGRACAO_CONVERSAO_WHATSAPP') {
    return {
      tipo: 'ANALISE_PRESENCA_DIGITAL',
      titulo: 'Análise objetiva da presença digital atual + prévia de melhoria de conversão',
      descricaoCurta: 'uma análise rápida com uma prévia visual de como facilitar a chegada de clientes pelo celular'
    };
  }
  return {
    tipo: 'PREVIA_SITE_PERSONALIZADO',
    titulo: 'Prévia visual gratuita de uma página profissional personalizada para a empresa',
    descricaoCurta: 'uma prévia visual personalizada de como ficaria essa página aplicada à realidade da empresa'
  };
}

// Memória anti-repetição para garantir que empresas seguidas recebam abordagens, aberturas e ângulos realmente diferentes
const recentOutreachState = {
  byVerticalCursor: {},
  usedSignatures: [],
  usedMessages: []
};

export function resetOutreachDiversityMemory() {
  recentOutreachState.byVerticalCursor = {};
  recentOutreachState.usedSignatures = [];
  recentOutreachState.usedMessages = [];
}

function stableLeadSeed(lead = {}, extraSalt = '') {
  const raw = `${lead.id || ''}|${lead.nome || ''}|${lead.whatsapp || lead.telefone || ''}|${extraSalt}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function detectMicroNicheProfile(lead = {}, emp = {}) {
  const ctx = `${emp.nomeComercial || lead.nome || ''} ${emp.segmentoAtuacao || lead.nicho || ''} ${lead.bio || ''}`.toLowerCase();

  if (/a[cç]a[ií]|sorvet|gelat|milk\s*shake|paleta/.test(ctx)) {
    return {
      id: 'acai_sorveteria',
      itemPlural: 'copos, tamanhos e complementos',
      painAngle: 'organizar a escolha de tamanhos e adicionais antes da mensagem cair no WhatsApp',
      growthAngle: 'facilitar a recompra direta dos clientes do bairro sem depender só de aplicativos',
      expQuestion: 'Hoje o cliente já monta o açaí com os adicionais por algum link próprio ou manda tudo digitado na conversa do WhatsApp?',
      orgQuestion: 'Nos horários de maior movimento, vocês conseguem organizar tranquilo os pedidos que chegam no WhatsApp ou vira correria com os complementos?'
    };
  }
  if (/burger|burguer|hamburguer|smash|lanchonete|sanduích|sanduich|hot\s*dog|dogão/.test(ctx)) {
    return {
      id: 'hamburgueria_lanche',
      itemPlural: 'lanches, combos e adicionais',
      painAngle: 'receber o pedido já com ponto, adicionais e endereço prontos direto no WhatsApp',
      growthAngle: 'fortalecer o canal próprio de pedidos para fidelizar quem pede toda semana sem taxa de terceiros',
      expQuestion: 'Hoje quem pede direto pelo WhatsApp já acessa um cardápio digital interativo da casa ou escolhe por foto/PDF na conversa?',
      orgQuestion: 'Quando bate o pico da noite, os pedidos chegam organizados no WhatsApp ou ainda exige bastante troca manual de mensagens?'
    };
  }
  if (/pizzar|pizza|esfih|forneria|cantina|massa/.test(ctx)) {
    return {
      id: 'pizzaria_massas',
      itemPlural: 'sabores, meio-a-meio, bordas e bebidas',
      painAngle: 'facilitar a montagem de sabores meio-a-meio e bordas pelo celular antes de chamar no WhatsApp',
      growthAngle: 'aumentar os pedidos diretos da região sem ficar refém apenas das plataformas de entrega',
      expQuestion: 'Hoje vocês já têm um cardápio próprio no WhatsApp onde o cliente monta os sabores sozinho ou atendem pedido por pedido na conversa?',
      orgQuestion: 'Nos fins de semana de pico, como vocês costumam organizar a fila de pedidos que entram pelo WhatsApp?'
    };
  }
  if (/tap\s*house|brewpub|cervejaria|choperia|pub\b|bar\b|bistrô|bistro|espetinho|boteco|gastrobar/.test(ctx)) {
    return {
      id: 'bar_pub_gastronomia',
      itemPlural: 'rótulos, pratos da casa e reservas de mesa',
      painAngle: 'apresentar a carta da casa, eventos e reservas em uma página rápida pensada pro celular',
      growthAngle: 'converter quem pesquisa onde ir na região no Google direto em reservas pelo WhatsApp',
      expQuestion: 'Hoje quem encontra vocês buscando lugares na região já consegue ver a carta e reservar fácil pelo WhatsApp ou tudo passa só pelo Instagram?',
      orgQuestion: 'Como vocês costumam organizar hoje as dúvidas sobre cardápio, programação e reservas que chegam no WhatsApp?'
    };
  }
  if (/sushi|japa|temaki|oriental|poke|yakisoba/.test(ctx)) {
    return {
      id: 'japa_oriental',
      itemPlural: 'combinados, peças e entradas',
      painAngle: 'deixar a visualização dos combinados bem clara no celular para o pedido chegar pronto no WhatsApp',
      growthAngle: 'incentivar os clientes fiéis a pedirem pelo canal próprio da casa com praticidade',
      expQuestion: 'Hoje os clientes já conseguem montar o combinado em um cardápio próprio por link ou costumam pedir direto pelos aplicativos?',
      orgQuestion: 'No horário do jantar, o atendimento no WhatsApp flui rápido ou explicar cada combinado toma bastante tempo da equipe?'
    };
  }
  if (/padaria|confeitaria|doceria|bolo|brigadeiro|cafeteria|café|cafe\b|tortas/.test(ctx)) {
    return {
      id: 'padaria_confeitaria_cafe',
      itemPlural: 'encomendas, vitrine do dia e kits',
      painAngle: 'organizar o catálogo de encomendas, tamanhos e sabores para agilizar o orçamento no WhatsApp',
      growthAngle: 'destacar as encomendas e produtos da casa para quem procura na região pelo Google',
      expQuestion: 'Hoje quando alguém chama querendo encomendar ou ver as opções do dia, vocês já enviam um catálogo interativo ou respondem caso a caso?',
      orgQuestion: 'Como vocês organizam atualmente os pedidos sob encomenda e horários de retirada pelo WhatsApp?'
    };
  }
  if (/restaurante|marmita|churrascaria|almoço|executivo|cozinha/.test(ctx)) {
    return {
      id: 'restaurante_marmita',
      itemPlural: 'pratos do dia, proteínas e acompanhamentos',
      painAngle: 'agilizar a escolha do cardápio do dia para os pedidos chegarem prontos antes do pico do almoço',
      growthAngle: 'atrair tanto quem pesquisa onde comer no Google quanto quem pede entrega recorrente no bairro',
      expQuestion: 'Hoje vocês já usam um link próprio para atualizar os pratos e receber pedidos prontos no WhatsApp ou mandam lista diária na conversa?',
      orgQuestion: 'No horário de pico, vocês conseguem dar vazão tranquila às mensagens no WhatsApp ou acaba acumulando espera?'
    };
  }
  if (/tabacaria|head\s*shop|hookah|narguile|smoke|adega|bebida|distribuidora/.test(ctx)) {
    return {
      id: 'tabacaria_adega',
      itemPlural: 'essências, kits, bebidas e acessórios',
      painAngle: 'ter um catálogo digital organizado onde o cliente já escolhe os itens disponíveis antes de chamar no WhatsApp',
      growthAngle: 'captar quem busca entrega rápida ou loja aberta na região pelo Google direto pro WhatsApp',
      expQuestion: 'Hoje os clientes já conseguem consultar os itens e valores em um catálogo digital ou vocês apresentam tudo direto nas mensagens?',
      orgQuestion: 'Quando vários clientes perguntam disponibilidade e preço ao mesmo tempo no WhatsApp, como vocês costumam agilizar esse atendimento?'
    };
  }
  if (/moda|boutique|roupa|calçado|calcado|ótica|otica|perfumaria|joia|semijoia|acessório|acessorio/.test(ctx)) {
    return {
      id: 'moda_varejo_visual',
      itemPlural: 'peças, coleções e tamanhos disponíveis',
      painAngle: 'apresentar as novidades em uma vitrine digital limpa para o cliente já chamar sabendo o que quer provar ou comprar',
      growthAngle: 'transformar quem visita o perfil ou busca na região em conversas comerciais muito mais prontas no WhatsApp',
      expQuestion: 'Hoje vocês já contam com uma vitrine online própria além do Instagram para o cliente filtrar peças e chamar no WhatsApp?',
      orgQuestion: 'A equipe ainda gasta muito tempo enviando fotos avulsas de tamanhos e modelos em cada conversa no WhatsApp?'
    };
  }
  if (/barbearia|barber/.test(ctx)) {
    return {
      id: 'barbearia',
      itemPlural: 'cortes, barba, combos e horários',
      painAngle: 'facilitar o agendamento rápido pelo celular sem precisar parar o atendimento na cadeira pra responder cada mensagem',
      growthAngle: 'converter quem procura barbearia perto no Google em novos clientes recorrentes na agenda',
      expQuestion: 'Hoje a marcação de horários de vocês acontece manualmente na conversa do WhatsApp ou já usam algum link de agendamento?',
      orgQuestion: 'Na correria dos cortes, como vocês fazem hoje para não deixar cliente novo esperando resposta no WhatsApp?'
    };
  }
  if (/salão|salao|beleza|esmalteria|cílios|cilios|sobrancelha|estética|harmonização|spa\b/.test(ctx)) {
    return {
      id: 'salao_estetica',
      itemPlural: 'procedimentos, resultados e avaliação',
      painAngle: 'apresentar os procedimentos com autoridade e organizar os pedidos de horário direto no WhatsApp',
      growthAngle: 'passar ainda mais confiança para quem pesquisa estética e beleza na região antes de agendar',
      expQuestion: 'Hoje vocês já utilizam uma página própria para explicar os procedimentos antes da cliente chamar no WhatsApp?',
      orgQuestion: 'O que mais toma tempo hoje da recepção na hora de tirar dúvidas iniciais e encaixar horários na agenda?'
    };
  }
  if (/academia|crossfit|muscula|treinamento\s*funcional|box\b|jiu[\s-]*jitsu|muay\s*thai|artes\s*marciais|dança|danca|studio\s*fitness/.test(ctx)) {
    return {
      id: 'academia_fitness',
      itemPlural: 'modalidades, horários de turmas, planos e aula experimental',
      painAngle: 'apresentar as modalidades e planos com clareza para converter interessados direto em aulas experimentais pelo WhatsApp',
      growthAngle: 'transformar quem pesquisa academia ou treino na região pelo Google em novos alunos chamando decididos',
      expQuestion: 'Hoje quando alguém procura vocês querendo conhecer as modalidades e planos, já acessa uma página própria ou recebe tudo direto na conversa do WhatsApp?',
      orgQuestion: 'Como vocês organizam hoje o acompanhamento de quem pede informações de planos ou agenda aula experimental pelo WhatsApp?',
      nextQuestion: 'Ótimo! Hoje quando um interessado chama querendo saber valores de planos ou marcar aula experimental, como funciona esse atendimento aí na recepção?'
    };
  }
  if (/clínica|clinica|odonto|dentista|médic|medic|fisioterapia|psicolog|nutri|pilates/.test(ctx)) {
    return {
      id: 'clinica_saude',
      itemPlural: 'especialidades, corpo clínico e agendamento de consultas',
      painAngle: 'unir presença institucional de confiança no Google com triagem ágil de pacientes no WhatsApp',
      growthAngle: 'facilitar que novos pacientes encontrem as especialidades e chamem a recepção prontos para agendar',
      expQuestion: 'Hoje os pacientes novos chegam mais por indicação ou pesquisando especialidades no Google e Instagram?',
      orgQuestion: 'A recepção hoje organiza o retorno e a confirmação dos pacientes manualmente pelo WhatsApp ou já tem um sistema integrado?'
    };
  }
  if (/imobiliária|imobiliaria|imóveis|imoveis|corretor|construtora|incorporadora|loteamento/.test(ctx)) {
    return {
      id: 'imobiliaria_corretor',
      itemPlural: 'imóveis, captação e acompanhamento de propostas',
      painAngle: 'organizar cada contato interessado por etapa comercial em um CRM para nenhum follow-up esfriar',
      growthAngle: 'estruturar captação própria qualificada integrada direto com a equipe de corretores no WhatsApp',
      expQuestion: 'Quando entram vários interessados na semana, vocês já acompanham cada negociação em um CRM ou controlam direto pelo WhatsApp?',
      orgQuestion: 'Hoje qual é o maior gargalo comercial aí: gerar novos interessados qualificados ou acompanhar o retorno de quem já chamou?'
    };
  }
  if (/oficina|mecânica|mecanica|estética\s*automotiva|lava\s*jato|polimento|insulfilm|autopeça|autopeca|veículos|seminovos/.test(ctx)) {
    return {
      id: 'automotivo',
      itemPlural: 'serviços automotivos, avaliações e pré-orçamentos',
      painAngle: 'receber pedidos de orçamento no WhatsApp já com modelo do veículo e serviço desejado preenchidos',
      growthAngle: 'aparecer com estrutura profissional para motoristas que pesquisam serviço de confiança na região pelo Google',
      expQuestion: 'Hoje quem pesquisa o serviço de vocês no Google já encontra uma página própria para pedir orçamento rápido no WhatsApp?',
      orgQuestion: 'Na rotina do pátio, vocês conseguem responder rápido os orçamentos que chegam no WhatsApp ou acaba acumulando?'
    };
  }

  return {
    id: 'servicos_gerais',
    itemPlural: 'serviços, diferenciais e atendimento',
    painAngle: 'apresentar os principais serviços em uma página rápida que leva o cliente já decidido para o WhatsApp',
    growthAngle: 'aproveitar melhor as buscas no Google da região transformando visitas em contatos qualificados',
    expQuestion: 'Hoje vocês já contam com uma página própria dedicada para apresentar o trabalho ou concentram tudo pelo WhatsApp e Instagram?',
    orgQuestion: 'Quando um cliente novo entra em contato pela primeira vez, como vocês costumam apresentar os serviços e organizar o retorno?'
  };
}

export function selectBestOutreachStrategy(lead = {}, research = {}, diagnosis = {}, historicalPerf = null, options = {}) {
  const emp = research.empresa || {};
  const vertical = emp.vertical || 'servicos_locais';
  const oppCode = diagnosis.oportunidadePrincipal?.codigo || '';
  const hasGoodRating = Boolean(emp.avaliacoesPublicas && emp.avaliacoesPublicas.nota >= 4.6);

  // Constrói a fila ordenada de estratégias mais aderentes ao perfil real da empresa
  let candidateOrder = ['G', 'A', 'D', 'C', 'F', 'B', 'H', 'E'];

  if (oppCode === 'SUBSTITUIR_AGREGADOR_POR_PAGINA' || oppCode === 'MODERNIZACAO_NAVEGACAO_MOBILE' || oppCode === 'INTEGRACAO_CONVERSAO_WHATSAPP') {
    candidateOrder = ['A', 'C', 'F', 'D', 'H', 'G'];
  } else if (vertical === 'alimentacao_delivery') {
    candidateOrder = hasGoodRating
      ? ['C', 'D', 'E', 'B', 'H', 'G', 'A']
      : ['C', 'E', 'B', 'G', 'H', 'D', 'A'];
  } else if (vertical === 'varejo_comercio') {
    candidateOrder = hasGoodRating
      ? ['C', 'D', 'F', 'B', 'H', 'E', 'G']
      : ['C', 'F', 'B', 'E', 'G', 'H', 'A'];
  } else if (vertical === 'imobiliaria_alto_ticket') {
    candidateOrder = ['E', 'F', 'D', 'G', 'B', 'H'];
  } else if (hasGoodRating && oppCode === 'SEM_SITE_INSTITUCIONAL') {
    candidateOrder = ['D', 'F', 'C', 'B', 'H', 'G', 'A'];
  } else if (vertical === 'servicos_orcamento' || vertical === 'saude_beleza_agenda') {
    candidateOrder = ['F', 'C', 'E', 'D', 'G', 'H', 'B'];
  }

  if (historicalPerf?.bestStrategyForSegment && OUTREACH_STRATEGIES[historicalPerf.bestStrategyForSegment]) {
    candidateOrder = [
      historicalPerf.bestStrategyForSegment,
      ...candidateOrder.filter(k => k !== historicalPerf.bestStrategyForSegment)
    ];
  }

  // Primeiro lead de uma vertical usa a estratégia #1 ideal; os próximos rotacionam entre as estratégias compatíveis para não repetir!
  const cursorKey = `${vertical}:${oppCode || 'base'}`;
  const currentCursor = Number(recentOutreachState.byVerticalCursor[cursorKey] || 0);
  let pickIdx = 0;

  if (options.forceNewVariation) {
    const seed = stableLeadSeed(lead, String(options.variationSeed || Date.now()));
    pickIdx = (currentCursor + 1 + (seed % (candidateOrder.length - 1 || 1))) % candidateOrder.length;
  } else if (currentCursor > 0) {
    pickIdx = currentCursor % candidateOrder.length;
  }

  recentOutreachState.byVerticalCursor[cursorKey] = currentCursor + 1;
  const chosenKey = candidateOrder[pickIdx] || candidateOrder[0];
  return OUTREACH_STRATEGIES[chosenKey] || OUTREACH_STRATEGIES.C;
}

export function buildPersonalizationReasoning(lead = {}, research = {}, diagnosis = {}, strategy = OUTREACH_STRATEGIES.A) {
  const emp = research.empresa || {};
  const opp = diagnosis.oportunidadePrincipal || {};
  const micro = detectMicroNicheProfile(lead, emp);
  const ofertaValor = matchValueOffer(emp.vertical, opp.codigo);
  const firstFact = diagnosis.fatosConfirmados?.[0]?.descricao || `Atuação ativa em ${emp.segmentoAtuacao} em ${emp.localizacao}.`;
  const mainQuestion = micro.expQuestion || diagnosis.hipotesesComerciais?.[0]?.perguntaConsultiva || 'Posso te explicar rapidamente como funcionaria na prática?';

  return {
    porQueAbordar: `${emp.nomeComercial} atua em ${emp.segmentoAtuacao} (${emp.localizacao}) e apresenta aderência direta a "${opp.titulo}".`,
    caracteristicaEspecifica: firstFact,
    oportunidadeIdentificada: opp.titulo || 'Estruturação digital e organização comercial',
    servicoMaisAderente: opp.titulo || 'Página profissional personalizada integrada ao WhatsApp',
    resultadoInteressante: `Facilitar a apresentação de ${micro.itemPlural} da ${emp.nomeComercial} e tornar o contato de novos clientes mais ágil no WhatsApp.`,
    melhorPerguntaInicial: mainQuestion,
    ofertaDeValorIdeal: ofertaValor,
    microNicho: micro.id,
    estrategiaEscolhida: strategy
  };
}

// ============================================================================
// MÓDULO 5 — CONSTRUÇÃO DA MENSAGEM PERSONALIZADA (ÚNICA POR EMPRESA, SEM REPETIÇÃO)
// ============================================================================
export function composeResearchedOutreachMessage(lead = {}, research = {}, diagnosis = {}, reasoning = {}, options = {}) {
  const emp = research.empresa || {};
  const resp = research.responsavel || {};
  const strategy = reasoning.estrategiaEscolhida || OUTREACH_STRATEGIES.A;
  const micro = detectMicroNicheProfile(lead, emp);
  const hour = new Date().getHours();
  const periodo = hour >= 5 && hour < 12 ? 'Bom dia' : (hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite');
  const ownerFirstName = resp.identificadoPublicamente && resp.nome ? resp.nome.split(' ')[0] : '';
  const hasCity = Boolean(emp.localizacao && emp.localizacao !== 'sua região');
  const localEm = hasCity ? ` em ${emp.localizacao}` : '';
  const localDe = hasCity ? ` de ${emp.localizacao}` : ' da região';
  const seg = emp.segmentoAtuacao || 'seu segmento';
  const nome = emp.nomeComercial || 'sua empresa';
  const hasTopRating = Boolean(emp.avaliacoesPublicas && emp.avaliacoesPublicas.nota >= 4.6);

  const openings = ownerFirstName
    ? [
        `${periodo}, ${ownerFirstName}, tudo bem?`,
        `Olá, ${ownerFirstName}! ${periodo}, tudo certo por aí?`,
        `Oi, ${ownerFirstName}, ${periodo.toLowerCase()}!`
      ]
    : [
        `${periodo}, tudo bem?`,
        `Olá, ${periodo.toLowerCase()}! Tudo certo por aí?`,
        `Oi, ${periodo.toLowerCase()}! Tudo bem com vocês?`,
        `Olá! ${periodo}, tudo tranquilo?`
      ];

  const isDeliveryFood = emp.vertical === 'alimentacao_delivery';

  const candidateTemplatesByStrategy = {
    A: () => {
      if (emp.siteAudit?.isAggregator) {
        return [
          `Vi o perfil da ${nome}${localEm} e reparei que hoje o link principal leva para um agregador simples. No segmento de ${seg}, reunir ${micro.itemPlural} em uma página própria da marca costuma converter bem melhor quem chega pelo celular. Vocês já chegaram a avaliar ter uma estrutura exclusiva assim?`,
          `Estava olhando referências de ${seg}${localEm} e passei pelo link da ${nome}. Notei que substituir agregadores genéricos por uma página própria integrada ao WhatsApp deixa a experiência do cliente muito mais direta. Posso te mostrar rapidinho essa ideia?`
        ];
      }
      if (emp.siteAudit?.reachable && !emp.siteAudit?.hasWhatsappCta) {
        return [
          `Visitei o site da ${nome}${localEm} conhecendo empresas de ${seg} e reparei que um atalho mais direto pro WhatsApp logo na entrada facilitaria bastante a conversão pelo celular. Posso compartilhar rapidamente essa observação com quem cuida dessa parte?`,
          `Acessei a página da ${nome}${localEm} hoje e gostei do posicionamento em ${seg}, mas notei uma oportunidade simples para encurtar o caminho até o atendimento no WhatsApp. Faz sentido eu te explicar em poucas linhas?`
        ];
      }
      if (isDeliveryFood) {
        return [
          `Pesquisando ${seg}${localEm}, encontrei a ${nome}. Muito delivery forte perde margem deixando o cliente só em apps de terceiros ou perdendo pedido na demora do WhatsApp manual — imagina o cliente abrindo o cardápio próprio da ${nome} no celular e o pedido já caindo pronto aqui, sem taxa por pedido. Hoje vocês já têm um canal próprio assim?`,
          `Conheci a ${nome} olhando negócios de ${seg}${localDe}. Quando o delivery tem um cardápio próprio rápido e visual, o cliente monta ${micro.itemPlural} em segundos e volta a pedir direto de vocês toda semana, aumentando muito os pedidos sem dividir lucro com aplicativo. Faz sentido ver como ficaria pra ${nome}?`
        ];
      }
      return [
        `Pesquisando ${seg}${localEm} no Google, encontrei o perfil da ${nome} e fiquei curioso sobre a operação digital de vocês: além do WhatsApp, vocês já centralizam ${micro.itemPlural} em algum canal próprio da empresa?`,
        `Conheci a ${nome} olhando empresas de ${seg}${localDe} e identifiquei uma possibilidade interessante para facilitar o caminho de quem encontra vocês nas buscas locais até o atendimento no WhatsApp. Posso te explicar rapidamente o que observei?`,
        `Passei pelo perfil público da ${nome} buscando ${seg}${localEm} e notei um detalhe que pode ajudar novos clientes a conhecerem ${micro.itemPlural} logo no primeiro contato pelo celular. Faz sentido trocar uma ideia rápida por aqui?`
      ];
    },

    B: () => isDeliveryFood
      ? [
          `Estava olhando operações de ${seg}${localEm} e conheci a ${nome}. Sabe quando o delivery tem produto bom, mas acaba perdendo pedidos no horário de pico ou pagando comissão alta pra app de terceiros? Tem um modelo de cardápio próprio no WhatsApp que faz o cliente pedir em 30 segundos direto de vocês — posso te mostrar como funcionaria na ${nome}?`,
          `Passei pelo perfil da ${nome} vendo negócios de ${seg}${localDe}. Imagina transformar quem já ama pedir de vocês em cliente recorrente num cardápio próprio com a cara da ${nome}, recebendo muito mais pedidos organizados direto no WhatsApp sem depender só de terceiros. Faz sentido eu te explicar rapidinho?`
        ]
      : [
          `Estava analisando o setor de ${seg}${localEm} e conheci a ${nome}. Percebi um detalhe bem interessante na forma como clientes da região decidem antes de chamar no WhatsApp que pode somar bastante na rotina de vocês. Posso te contar em uma mensagem curta?`,
          `Passei pelo perfil da ${nome} vendo negócios de ${seg}${localDe} e tive uma ideia prática voltada para ${micro.painAngle}. Com quem eu consigo trocar duas palavrinhas rápidas sobre a parte comercial por aí?`,
          `Vi a atuação da ${nome} em ${seg}${localEm} e notei uma oportunidade pouco explorada na região para ${micro.growthAngle}. Posso te explicar rapidamente como pensamos nisso para o perfil de vocês?`
        ],

    C: () => isDeliveryFood
      ? [
          `Conheci a ${nome} pesquisando ${seg}${localEm}. Sei que no horário de pico responder cada cliente no WhatsApp ou depender de cardápio de terceiros trava o crescimento do delivery. Imagina seu cliente abrindo um cardápio próprio da ${nome}, montando ${micro.itemPlural} sem esperar ninguém e gerando muito mais pedidos diretos — hoje vocês já têm um cardápio próprio assim?`,
          `Vi a ${nome} aqui no segmento de ${seg}${localDe}. Quando o delivery coloca o próprio cardápio digital na mão do cliente, ele vê fotos, escolhe ${micro.itemPlural} em segundos e o pedido já chega certinho no WhatsApp, sem fila e sem taxa de aplicativo. Hoje vocês trabalham com cardápio próprio ou só por apps terceiros e conversa manual?`,
          `Encontrei a ${nome}${localEm} pesquisando ${seg}. Na correria do delivery, cada minuto de demora no WhatsApp faz o cliente desistir e pedir no concorrente — com um cardápio próprio da ${nome}, o pedido entra sozinho e vocês aumentam o volume direto sem pagar comissão. Faz sentido ver uma prévia aplicada ao negócio de vocês?`
        ]
      : [
          `Conheci a ${nome} pesquisando ${seg}${localEm}. Estava vendo como ${micro.painAngle} deixa a escolha do cliente muito mais fluida pelo celular e reduz dúvidas repetidas. ${micro.expQuestion}`,
          `Vi o perfil da ${nome} no setor de ${seg}${localDe} e pensei em uma estrutura focada em apresentar ${micro.itemPlural} de forma rápida antes da conversa iniciar no WhatsApp. Hoje vocês já utilizam alguma página ou catálogo próprio nessa linha?`,
          `Passando aqui porque encontrei a ${nome}${localEm} pesquisando ${seg}. Quando o cliente consegue visualizar ${micro.itemPlural} organizados em poucos toques no celular, ele já chama muito mais decidido no WhatsApp. Faz sentido essa ideia pra rotina de vocês hoje?`,
          `Olhando empresas de ${seg}${localEm}, cheguei até a ${nome}. Desenvolvemos formatos digitais onde o próprio cliente consulta ${micro.itemPlural} com clareza e já inicia o atendimento pronto no WhatsApp. Hoje vocês fazem essa apresentação manualmente na conversa?`
        ],

    D: () => {
      const repClause = hasTopRating
        ? `vi que a ${nome} é super bem avaliada pelos clientes no Google`
        : `encontrei o perfil comercial da ${nome} nas buscas locais`;
      if (isDeliveryFood) {
        return [
          `Pesquisando ${seg}${localEm}, ${repClause}. É uma pena quando um delivery tão bem avaliado deixa parte do lucro em apps de terceiros em vez de ter o próprio cardápio digital trazendo muito mais pedidos diretos no WhatsApp. Vocês já pensaram em montar o canal próprio da ${nome}?`,
          `Estava olhando referências de ${seg}${localDe}, ${repClause}. Imagina aproveitar essa fama toda direcionando quem busca vocês no celular direto pro cardápio próprio da ${nome}, com pedido automático no WhatsApp e margem 100% sua. Posso te mostrar uma ideia prática pro delivery de vocês?`
        ];
      }
      return [
        `Pesquisando ${seg}${localEm}, ${repClause} e pensei em uma forma prática de ${micro.growthAngle}. Vocês já têm algum projeto rodando para fortalecer um canal próprio de captação este mês?`,
        `Estava mapeando referências de ${seg}${localDe}, ${repClause} e notei potencial real para transformar ainda mais pesquisas no celular em chamados qualificados no WhatsApp. Posso te mostrar rapidinho o que observei?`,
        `Cheguei até a ${nome}${localEm} olhando ${seg} no Google e vi espaço claro para ampliar a chegada de clientes novos apresentando ${micro.itemPlural} em uma página própria. Hoje o Google ou o Instagram traz mais movimento pra vocês?`
      ];
    },

    E: () => isDeliveryFood
      ? [
          `Vi a ${nome} em ${seg}${localEm}. Sei que quando o movimento do delivery aperta, anotar pedido no WhatsApp um por um gera atraso e faz perder vendas. Com um cardápio próprio da ${nome}, o cliente escolhe ${micro.itemPlural} sozinho e o pedido cai pronto na cozinha, multiplicando a capacidade de entrega. Hoje vocês organizam tudo manualmente por aqui?`,
          `Conheci a ${nome}${localDe} no setor de ${seg}. Quem já cansou de perder pedido na demora do atendimento ou pagar taxas altas em plataformas terceiras está migrando para um cardápio próprio direto no WhatsApp. Na rotina de vocês, hoje os pedidos chegam mais por app terceiro ou direto nas mensagens?`
        ]
      : [
          `Vi a presença da ${nome} em ${seg}${localEm}. Criamos estruturas que ajudam empresas do setor a ${micro.painAngle}, evitando perder retorno na correria do dia a dia. ${micro.orgQuestion}`,
          `Conheci a ${nome}${localDe} no segmento de ${seg}. Sabemos que organizar cada conversa, pedido ou orçamento sem deixar cliente esperando faz muita diferença no fechamento. Hoje vocês usam alguma ferramenta de apoio ou controlam tudo direto no WhatsApp?`,
          `Encontrei a ${nome} pesquisando ${seg}${localEm} e queria entender um ponto rápido: quando acumulam vários chamados novos no WhatsApp, vocês já têm um fluxo estruturado para organizar ${micro.itemPlural} ou vai tudo no atendimento manual?`
        ],

    F: () => [
      `Acompanhei o perfil da ${nome} em ${seg}${localEm}. Apresentar ${micro.itemPlural} em uma página exclusiva da marca costuma destacar muito a empresa frente aos concorrentes locais e passar mais segurança. Hoje vocês já contam com uma página dedicada assim?`,
      `Vi o trabalho da ${nome} no nicho de ${seg}${localDe}. Muitas vezes o cliente pesquisa duas ou três opções no celular e fecha com quem apresenta ${micro.itemPlural} da forma mais clara e profissional. Posso te explicar rapidamente uma ideia nesse sentido?`,
      `Conheci a ${nome}${localEm} pesquisando ${seg} e notei como valorizar melhor seus diferenciais logo no primeiro clique facilita a decisão de quem chama no WhatsApp. Faz sentido conversarmos rapidinho sobre isso?`
    ],

    G: () => isDeliveryFood
      ? [
          `Estava pesquisando ${seg}${localEm} e conheci a ${nome}. Para eu ver se uma solução de cardápio próprio faz sentido pra aumentar os pedidos diretos do delivery de vocês: hoje a maior parte das vendas sai por aplicativo terceiro ou direto pelo WhatsApp?`,
          `Cheguei ao contato da ${nome} olhando operações de ${seg}${localDe}. Hoje se um cliente quiser pedir direto da ${nome} sem depender de aplicativo, vocês já têm um cardápio próprio interativo ou ele precisa mandar mensagem esperando resposta?`
        ]
      : [
          `Estava pesquisando empresas de ${seg}${localEm} e conheci a ${nome}. Queria te fazer uma pergunta rápida de diagnóstico comercial: ${micro.expQuestion}`,
          `Cheguei ao contato da ${nome} olhando o mercado de ${seg}${localDe}. Para eu ver se consigo contribuir com algo útil para vocês: ${micro.orgQuestion}`,
          `Vi o perfil da ${nome} em ${seg}${localEm} e fiquei curioso sobre a operação digital de vocês hoje — a maior parte dos clientes novos chega por indicação, redes sociais ou buscando no Google?`
        ],

    H: () => isDeliveryFood
      ? [
          `Conheci a ${nome} pesquisando ${seg}${localEm}. Imagina visualizar o delivery da ${nome} com um cardápio próprio profissional, gerando muito mais pedidos diretos no WhatsApp sem pagar taxa por venda. Posso te mandar um modelo pronto de ${seg} pra você ver como funciona na prática?`,
          `Passei pelo perfil da ${nome} no setor de ${seg}${localDe}. Em vez de só falar de teoria, tenho um modelo pronto de cardápio digital recebendo pedidos direto no WhatsApp pra você sentir o impacto no delivery. Posso te enviar pra dar uma olhada?`
        ]
      : [
          `Conheci a ${nome} pesquisando ${seg}${localEm} e identifiquei uma oportunidade bem aderente para apresentar ${micro.itemPlural} no digital. Posso te mostrar um modelo pronto do setor na prática para você ver como funciona?`,
          `Passei pelo perfil da ${nome} no setor de ${seg}${localDe} e tive uma ideia visual bem bacana voltada para ${micro.painAngle}. Posso te enviar um exemplo pronto do setor pra você avaliar no seu tempo?`,
          `Vi a atuação da ${nome}${localEm} em ${seg}. Em vez de tomar seu tempo explicando teoria, posso te mandar um modelo real aplicado ao segmento para você ver na prática como gera contatos no WhatsApp. Posso enviar?`
        ]
  };

  const genFn = candidateTemplatesByStrategy[strategy.id] || candidateTemplatesByStrategy.G;
  const bodies = genFn();
  const baseSeed = stableLeadSeed(lead, String(options.variationSeed || ''));

  let selectedMsg = '';
  for (let attempt = 0; attempt < openings.length * bodies.length; attempt++) {
    const oIdx = (baseSeed + attempt) % openings.length;
    const bIdx = (Math.floor(baseSeed / 7) + attempt) % bodies.length;
    const sig = `${strategy.id}:${micro.id}:b${bIdx}:o${oIdx}`;
    const candidate = `${openings[oIdx]} ${bodies[bIdx]}`;

    // Evita repetir a mesma estrutura corporal usada recentemente em outras empresas do lote
    const bodySig = `${strategy.id}:${micro.id}:b${bIdx}`;
    if (!recentOutreachState.usedSignatures.slice(-18).includes(bodySig) && !recentOutreachState.usedMessages.slice(-30).includes(candidate)) {
      selectedMsg = candidate;
      recentOutreachState.usedSignatures.push(bodySig);
      recentOutreachState.usedMessages.push(candidate);
      break;
    }
    if (!selectedMsg) selectedMsg = candidate;
  }

  if (recentOutreachState.usedSignatures.length > 80) recentOutreachState.usedSignatures.splice(0, 40);
  if (recentOutreachState.usedMessages.length > 80) recentOutreachState.usedMessages.splice(0, 40);

  return selectedMsg;
}

// ============================================================================
// MÓDULO 9 — INDICADOR DE QUALIDADE DA PERSONALIZAÇÃO (0–100 + TRAVA DE ENVIO)
// ============================================================================
export function evaluateOutreachQuality({ lead = {}, research = {}, diagnosis = {}, reasoning = {}, message = '' }) {
  const emp = research.empresa || {};
  const msg = String(message || '').trim();
  const lowerMsg = msg.toLowerCase();
  const issues = [];

  // 1. Pesquisa da empresa (0–20 pts)
  let pesquisaPts = 0;
  if (emp.nomeComercial && emp.nomeComercial !== 'sua empresa') pesquisaPts += 7;
  else issues.push('Nome comercial da empresa ausente ou genérico');

  if (emp.segmentoAtuacao && emp.segmentoAtuacao !== 'serviços') pesquisaPts += 5;
  else issues.push('Segmento específico da empresa não informado');

  if (emp.localizacao && emp.localizacao !== 'sua região') pesquisaPts += 4;
  else issues.push('Cidade/localização da empresa não verificada');

  if (Array.isArray(research.fontesConsultadas) && research.fontesConsultadas.length > 0) pesquisaPts += 4;
  else issues.push('Nenhuma fonte pública registrada na pesquisa');

  // 2. Identificação de oportunidade real sem inventar problemas (0–20 pts)
  let oportunidadePts = 0;
  const hasSpecificContext = Boolean(
    (emp.segmentoAtuacao && emp.segmentoAtuacao !== 'serviços') ||
    (emp.localizacao && emp.localizacao !== 'sua região') ||
    emp.siteAudit ||
    emp.avaliacoesPublicas
  );
  if (diagnosis.fatosConfirmados?.length > 0) {
    oportunidadePts += hasSpecificContext ? 12 : 6;
  } else {
    issues.push('Nenhum fato público confirmado registrado');
  }

  if (diagnosis.oportunidadePrincipal?.titulo) oportunidadePts += 8;

  // 3. Personalização verdadeira da mensagem (0–20 pts)
  let personalizacaoPts = 0;
  if (emp.nomeComercial && emp.nomeComercial !== 'sua empresa' && lowerMsg.includes(emp.nomeComercial.toLowerCase().slice(0, 10))) {
    personalizacaoPts += 10;
  } else {
    issues.push('A mensagem não menciona o nome comercial real da empresa');
  }

  const hasSpecificSegmentInMsg = Boolean(
    emp.segmentoAtuacao &&
    emp.segmentoAtuacao !== 'serviços' &&
    lowerMsg.includes(emp.segmentoAtuacao.split(' ')[0].toLowerCase())
  );
  const hasSpecificPlaceOrVerticalHook = Boolean(
    (emp.localizacao && emp.localizacao !== 'sua região' && lowerMsg.includes(emp.localizacao.toLowerCase())) ||
    (emp.vertical && emp.vertical !== 'servicos_locais' && /catálogo|cardápio|crm|diferenciais|pedidos|adicionais|horários|agenda|orçamento|modalidades|planos|imóveis|procedimentos|vitrine|reservas|whatsapp/i.test(lowerMsg)) ||
    emp.siteAudit?.reachable
  );
  if (hasSpecificSegmentInMsg) personalizacaoPts += 5;
  if (hasSpecificPlaceOrVerticalHook) personalizacaoPts += 5;
  if (!hasSpecificSegmentInMsg && !hasSpecificPlaceOrVerticalHook) {
    issues.push('Falta contexto específico real do segmento, cidade ou estrutura digital na mensagem');
  }

  // 4. Aderência da solução e Oferta de Valor (0–20 pts)
  let aderenciaPts = 0;
  if (reasoning.servicoMaisAderente && reasoning.ofertaDeValorIdeal?.titulo) {
    aderenciaPts += hasSpecificContext ? 14 : 6;
  }
  // Verifica se não cometeu erro de vocabulário (ex: falar de agendar consulta para loja/tabacaria)
  if (emp.vertical === 'varejo_comercio' && lowerMsg.includes('agendar consulta')) {
    issues.push('Vocabulário incompatível com varejo ("agendar consulta")');
  } else {
    aderenciaPts += 6;
  }

  // 5. Clareza, naturalidade e ausência de spam/links/promessas (0–20 pts)
  let clarezaPts = 20;
  const wordCount = msg.split(/\s+/).filter(Boolean).length;
  const questionMarks = (msg.match(/\?/g) || []).length;

  if (wordCount < 18) {
    clarezaPts -= 8;
    issues.push('Mensagem muito curta ou sem contexto suficiente');
  } else if (wordCount > 85) {
    clarezaPts -= 8;
    issues.push('Mensagem longa demais para primeiro contato no WhatsApp (> 85 palavras)');
  }

  if (questionMarks === 0) {
    clarezaPts -= 6;
    issues.push('A mensagem não termina com uma pergunta simples para incentivar resposta');
  } else if (questionMarks > 2) {
    clarezaPts -= 5;
    issues.push('Múltiplas perguntas na mesma mensagem');
  }

  if (/https?:\/\//i.test(msg)) {
    clarezaPts -= 12;
    issues.push('Proibido enviar links na primeira mensagem de prospecção');
  }

  for (const forbidden of SPAM_OR_FORBIDDEN_PHRASES) {
    if (lowerMsg.includes(forbidden)) {
      clarezaPts -= 15;
      issues.push(`Contém linguagem comercial proibida ou promessa indevida ("${forbidden}")`);
    }
  }
  clarezaPts = Math.max(0, clarezaPts);

  const totalScore = Math.min(100, pesquisaPts + oportunidadePts + personalizacaoPts + aderenciaPts + clarezaPts);
  const hasRestrictions = Boolean(lead.doNotContact || lead.numeroIncorreto || lead.status === 'PERDIDO');

  let classification = 'BLOQUEADA_REVISAR';
  let autoReleaseAllowed = false;
  if (hasRestrictions) {
    classification = 'RESTRICAO_CONTATO';
    autoReleaseAllowed = false;
    issues.push('Contato possui restrição ativa (opt-out, número incorreto ou lead encerrado)');
  } else if (totalScore >= 80 && research.fontesConsultadas?.length > 0) {
    classification = 'APTA_PARA_ENVIO';
    autoReleaseAllowed = true;
  } else if (totalScore >= 60) {
    classification = 'REVISAO_HUMANA';
    autoReleaseAllowed = false;
  } else {
    classification = 'BLOQUEADA_REVISAR';
    autoReleaseAllowed = false;
  }

  return {
    score: totalScore,
    classification,
    autoReleaseAllowed,
    breakdown: {
      pesquisaEmpresa: pesquisaPts,
      identificacaoOportunidade: oportunidadePts,
      personalizacaoMensagem: personalizacaoPts,
      aderenciaSolucao: aderenciaPts,
      clarezaNaturalidade: clarezaPts
    },
    issues
  };
}

// ============================================================================
// MÓDULO 7 — CADÊNCIA INTELIGENTE D1, D3, D6, D10, D15 E D21 (NÃO REPETITIVA)
// ============================================================================
export function buildProspectCadencePlan({ lead = {}, research = {}, diagnosis = {}, reasoning = {}, day1Message = '', customSchedule = null }) {
  const emp = research.empresa || {};
  const empresa = emp.nomeComercial || cleanLeadCompanyName(lead.nome);
  const segmento = emp.segmentoAtuacao || cleanLeadSegment(lead.nicho);
  const oferta = reasoning.ofertaDeValorIdeal || matchValueOffer(emp.vertical, diagnosis.oportunidadePrincipal?.codigo);
  const schedule = Array.isArray(customSchedule) && customSchedule.length > 0 ? customSchedule : DEFAULT_CADENCE_SCHEDULE;

  const practicalIdeaByVertical = {
    alimentacao_delivery: `centralizar o cardápio da ${empresa} em um link rápido onde o pedido já chega organizado no seu WhatsApp, facilitando a recompra dos clientes fiéis`,
    varejo_comercio: `organizar os principais itens da ${empresa} em um catálogo digital rápido, para o cliente já escolher o que quer antes de chamar no WhatsApp`,
    imobiliaria_alto_ticket: `estruturar um funil simples de acompanhamento para que nenhum contato interessado fique esquecido entre um atendimento e outro`,
    saude_beleza_agenda: `deixar os principais procedimentos e dúvidas frequentes organizados em uma página própria, agilizando os agendamentos no WhatsApp`,
    servicos_orcamento: `apresentar os serviços e diferenciais da ${empresa} em uma página rápida focada em quem pesquisa ${segmento} no Google`,
    servicos_locais: `facilitar a apresentação profissional da ${empresa} para quem procura ${segmento} na região e prefere chamar direto no WhatsApp`
  };
  const practicalIdea = practicalIdeaByVertical[emp.vertical] || practicalIdeaByVertical.servicos_locais;

  const messagesByKey = {
    D1: day1Message,
    D3: `Olá! Passando rapidamente para acrescentar um ponto ao que comentei antes sobre a ${empresa}: muitos clientes hoje decidem em poucos segundos pelo celular quando encontram as informações organizadas logo no primeiro clique. Hoje como vocês costumam apresentar o trabalho para quem chega pela internet?`,
    D6: `Oi, tudo bem? Separei uma ideia bem prática pensando na realidade da ${empresa}: ${practicalIdea}. Faz sentido avaliar algo nessa linha por aí?`,
    D10: `Olá! Para ficar algo bem concreto e sem tomar seu tempo, tenho um modelo pronto do segmento de ${segmento} que mostra exatamente como essa estrutura funciona no celular. Quer que eu te mande o link pra dar uma olhada?`,
    D15: `Oi! Passando só para deixar fácil caso tenha curiosidade: consigo te mandar aqui mesmo pelo WhatsApp um exemplo real do setor para você ver no seu ritmo como os clientes chegam decididos. Posso enviar?`,
    D21: `Olá! Não quero ficar insistindo no seu contato. Minha intenção era apresentar uma oportunidade que identifiquei para a ${empresa}. Caso faça sentido conhecer melhor em outro momento, fico à disposição por aqui. Muito obrigado e ótimos negócios!`
  };

  return schedule.map(item => ({
    ...item,
    message: messagesByKey[item.key] || messagesByKey.D21,
    sent: false,
    sentAt: null
  }));
}

/**
 * Avalia se um lead em cadência deve receber o próximo toque (D3, D6, D10, D15, D21)
 * respeitando rigorosamente horário comercial, ausência de resposta, bloqueios e não repetição.
 */
export function evaluateNextCadenceStep(lead = {}, nowMs = Date.now()) {
  if (!lead || !lead.cadencia || !Array.isArray(lead.cadencia.etapas)) {
    return { due: false, reason: 'no_cadence' };
  }
  const cad = lead.cadencia;
  if (!cad.ativa || cad.status === 'INTERROMPIDA_POR_RESPOSTA' || cad.status === 'ENCERRADA_SEM_RESPOSTA' || cad.status === 'CANCELADA') {
    return { due: false, reason: 'cadence_inactive' };
  }

  // MÓDULO 8 & REGRAS DA CADÊNCIA: Se o cliente respondeu, recusou, pediu descadastro ou é número errado -> INTERROMPE IMEDIATAMENTE!
  const hasClientReply = Boolean(lead.ultimaMensagemCliente) || (Array.isArray(lead.conversationHistory) && lead.conversationHistory.some(m => m.role === 'user'));
  if (hasClientReply) {
    cad.ativa = false;
    cad.status = 'INTERROMPIDA_POR_RESPOSTA';
    return { due: false, reason: 'client_replied_switched_to_contextual' };
  }
  if (lead.doNotContact || lead.numeroIncorreto || lead.pausarBot || lead.status === 'PERDIDO' || lead.etapaFunil === 'SEM_INTERESSE') {
    cad.ativa = false;
    cad.status = 'CANCELADA';
    return { due: false, reason: 'restricted_or_refused' };
  }

  // Respeitar horário comercial (Seg a Sáb, 08:30 às 19:00)
  const dt = new Date(nowMs);
  const day = dt.getDay();
  const mins = dt.getHours() * 60 + dt.getMinutes();
  if (day === 0 || mins < (8 * 60 + 30) || mins > (19 * 60)) {
    return { due: false, reason: 'outside_business_hours' };
  }

  const nextStep = cad.etapas.find(s => !s.sent);
  if (!nextStep) {
    cad.ativa = false;
    cad.status = 'ENCERRADA_SEM_RESPOSTA';
    return { due: false, reason: 'all_steps_completed' };
  }

  if (nextStep.step === 1) {
    // Etapa 1 depende da trava de Qualidade da Personalização (Módulo 9)
    const approved = Boolean(lead.qualidadeAbordagem?.autoReleaseAllowed || lead.abordagemAprovadaHumano);
    if (!approved) return { due: false, reason: 'quality_gate_pending_review' };
    return { due: true, stepObj: nextStep };
  }

  const prevStep = cad.etapas.find(s => s.step === nextStep.step - 1);
  if (!prevStep?.sentAt) return { due: false, reason: 'previous_step_not_sent' };

  const elapsedHours = (nowMs - new Date(prevStep.sentAt).getTime()) / (1000 * 60 * 60);
  if (elapsedHours < (nextStep.minHoursSincePrev || 48)) {
    return { due: false, reason: 'waiting_cadence_interval' };
  }

  return { due: true, stepObj: nextStep };
}

// ============================================================================
// COPYWRITER B2B — FORMATO DA ENTREGA EM 6 PARTES (SEÇÃO 7)
// ============================================================================
export function generateCopywriterOutreachPack({ lead = {}, research = {}, diagnosis = {}, reasoning = {}, strategy = OUTREACH_STRATEGIES.C, options = {} }) {
  const emp = research.empresa || {};
  const micro = detectMicroNicheProfile(lead, emp);
  const allStrategyOrder = ['C', 'D', 'B', 'E', 'F', 'G', 'H', 'A'];
  const fiveDistinctIds = [
    strategy.id,
    ...allStrategyOrder.filter(id => id !== strategy.id)
  ].slice(0, 5);

  const cincoAbordagens = fiveDistinctIds.map((stratId, idx) => {
    const stObj = OUTREACH_STRATEGIES[stratId] || OUTREACH_STRATEGIES.C;
    const customReasoning = { ...reasoning, estrategiaEscolhida: stObj };
    const msg = composeResearchedOutreachMessage(lead, research, diagnosis, customReasoning, {
      variationSeed: `cw5:${stratId}:${idx}:${options.variationSeed || ''}`
    });
    const qual = evaluateOutreachQuality({ lead, research, diagnosis, reasoning: customReasoning, message: msg });
    return {
      indice: idx + 1,
      estrategiaId: stObj.id,
      estrategiaCodigo: stObj.code,
      estrategiaNome: stObj.name,
      ideiaCentral: stObj.focus,
      mensagem: msg,
      qualidadeScore: qual.score
    };
  });

  // Seleciona a Melhor Abordagem; se o usuário clicou em "Regerar" (forceNewVariation), avança entre as 5 abordagens distintas!
  let selectedIdx = 0;
  if (options.forceNewVariation) {
    const nextCursor = (Number(lead._copywriterApproachCursor || 0) + 1) % cincoAbordagens.length;
    lead._copywriterApproachCursor = nextCursor;
    selectedIdx = nextCursor;
  } else {
    lead._copywriterApproachCursor = 0;
  }
  const melhorAbordagem = cincoAbordagens[selectedIdx] || cincoAbordagens[0];

  const ratingInfo = emp.avaliacoesPublicas?.nota
    ? `, bem avaliada publicamente (${emp.avaliacoesPublicas.nota} estrelas)`
    : '';
  const siteInfo = emp.siteAudit?.reachable
    ? `Possui página publicada (${emp.siteAudit.url}).`
    : emp.siteAudit?.isAggregator
      ? `Utiliza agregador de links (${emp.siteAudit.url}) como canal público.`
      : 'Sem site institucional público identificado na ficha consultada (sem presumir ausência de estrutura interna).';

  const resumoPesquisa = `${emp.nomeComercial} atua no segmento de ${emp.segmentoAtuacao} (${emp.localizacao})${ratingInfo}. ${siteInfo}`;
  const oportunidadeIdentificada = `Explorar como ${micro.painAngle} e ${micro.growthAngle}.`;
  const estrategiaEscolhida = {
    id: melhorAbordagem.estrategiaId,
    codigo: melhorAbordagem.estrategiaCodigo,
    nome: melhorAbordagem.estrategiaNome,
    porQue: `Para ${emp.segmentoAtuacao} em ${emp.localizacao}, o ângulo "${melhorAbordagem.estrategiaNome}" (${melhorAbordagem.ideiaCentral}) gera conexão imediata sem parecer venda forçada, convidando o empresário a falar da própria operação.`
  };

  const nextQuestionsByMicro = {
    acai_sorveteria: `Perfeito! Hoje quando o movimento aperta aí na ${emp.nomeComercial}, os clientes costumam pedir mais por aplicativo ou direto pelo WhatsApp de vocês?`,
    hamburgueria_lanche: `Show! Hoje a maior parte dos pedidos da ${emp.nomeComercial} entra por plataformas de entrega ou vocês já fortalecem pedidos diretos aqui no WhatsApp?`,
    pizzaria_massas: `Ótimo! Nos dias de maior movimento na ${emp.nomeComercial}, os clientes montam os sabores por algum link próprio ou vocês anotam direto na conversa?`,
    bar_pub_gastronomia: `Que legal! Hoje quem procura a ${emp.nomeComercial} para conhecer a casa ou reservar mesa costuma chegar mais pelo Instagram ou pelo Google?`,
    academia_fitness: micro.nextQuestion,
    imobiliaria_corretor: `Ótimo! Hoje como a equipe da ${emp.nomeComercial} organiza o acompanhamento dos interessados para nenhum contato esfriar durante a semana?`,
    clinica_saude: `Perfeito! Hoje na recepção da ${emp.nomeComercial}, o agendamento e a triagem de novos pacientes são feitos manualmente pelo WhatsApp ou vocês usam algum sistema integrado?`,
    barbearia: `Massa! Hoje os clientes da ${emp.nomeComercial} agendam horário conversando manualmente por aqui ou vocês já usam algum link rápido de agenda?`,
    tabacaria_adega: `Show! Hoje quando um cliente novo chama a ${emp.nomeComercial} querendo ver opções e valores, vocês já enviam um catálogo digital ou respondem item por item aqui na conversa?`
  };

  const proximaPergunta = nextQuestionsByMicro[micro.id] ||
    `Ótimo! Para eu entender rapidinho o cenário da ${emp.nomeComercial}: hoje a maioria dos clientes novos encontra vocês pelo Instagram, Google ou indicação?`;

  return {
    resumoPesquisa,
    oportunidadeIdentificada,
    estrategiaEscolhida,
    cincoAbordagens,
    melhorAbordagem,
    proximaPergunta
  };
}

// ============================================================================
// ORQUESTRADOR COMPLETO DE PREPARAÇÃO DO LEAD (MÓDULOS 1 a 10 + COPYWRITER B2B)
// ============================================================================
export async function prepareResearchedLeadOutreach(lead = {}, options = {}) {
  const {
    allLeads = [],
    historicalPerf = null,
    skipNetwork = false,
    preferredStrategyId = null,
    forceNewVariation = false,
    variationSeed = ''
  } = options;

  // Módulo 1: Pesquisa Prévia Obrigatória
  const research = await conductProspectResearch(lead, { allLeads, skipNetwork });

  // Módulo 2: Diagnóstico de Oportunidades (Fatos x Hipóteses x Desconhecidos)
  const diagnosis = diagnoseCommercialOpportunities(lead, research);

  // Módulo 4: Seleção da melhor Estratégia (A–H) com rotação anti-repetição entre empresas do mesmo lote
  const baseStrategy = (preferredStrategyId && OUTREACH_STRATEGIES[preferredStrategyId])
    ? OUTREACH_STRATEGIES[preferredStrategyId]
    : selectBestOutreachStrategy(lead, research, diagnosis, historicalPerf, { forceNewVariation, variationSeed });

  // Módulo 3 & 6: Raciocínio de Personalização + Oferta de Valor
  const baseReasoning = buildPersonalizationReasoning(lead, research, diagnosis, baseStrategy);

  // Copywriter B2B (Seção 7): Gera Resumo, Oportunidade, Estratégia + Por Quê, 5 Abordagens Distintas, Melhor Abordagem e Próxima Pergunta!
  const copywriterPack = generateCopywriterOutreachPack({
    lead,
    research,
    diagnosis,
    reasoning: baseReasoning,
    strategy: baseStrategy,
    options: { forceNewVariation, variationSeed }
  });

  const strategy = OUTREACH_STRATEGIES[copywriterPack.melhorAbordagem.estrategiaId] || baseStrategy;
  const reasoning = { ...baseReasoning, estrategiaEscolhida: strategy };
  const message = copywriterPack.melhorAbordagem.mensagem;

  // Módulo 9: Indicador de Qualidade da Personalização (0–100) + Trava de liberação
  const quality = evaluateOutreachQuality({ lead, research, diagnosis, reasoning, message });

  // Módulo 7: Plano completo de Cadência D1–D21
  const cadenceSteps = buildProspectCadencePlan({ lead, research, diagnosis, reasoning, day1Message: message });

  // Módulo 10: Sincronização completa do Dossiê de Pesquisa e Prospecção no CRM do Lead
  lead.pesquisaPrevia = research;
  lead.diagnosticoOportunidades = diagnosis;
  lead.raciocinioPersonalizacao = reasoning;
  lead.pacoteCopywriter = copywriterPack;
  lead.proximaPerguntaSugerida = copywriterPack.proximaPergunta;
  lead.estrategiaAbordagem = {
    id: strategy.id,
    codigo: strategy.code,
    nome: strategy.name,
    foco: strategy.focus,
    porQue: copywriterPack.estrategiaEscolhida.porQue
  };
  lead.ofertaValor = reasoning.ofertaDeValorIdeal;
  lead.qualidadeAbordagem = quality;
  lead.personalizedMessage = message;
  lead.pesquisadoEm = research.pesquisadoEm;
  lead.fontesPesquisa = research.fontesConsultadas;
  lead.oportunidadeIdentificada = diagnosis.oportunidadePrincipal?.titulo || '';
  lead.hipotesePrincipal = diagnosis.hipotesesComerciais?.[0]?.hipotese || '';
  if (research.responsavel?.identificadoPublicamente && !lead.responsavelDecisao) {
    lead.responsavelDecisao = research.responsavel.nome;
    lead.cargoResponsavel = research.responsavel.cargo;
  }
  if (!lead.cadencia || !lead.cadencia.etapas?.some(s => s.sent)) {
    lead.cadencia = {
      ativa: false,
      status: quality.autoReleaseAllowed ? 'PRONTA_PARA_INICIAR' : 'AGUARDANDO_REVISAO',
      etapaAtual: 0,
      etapas: cadenceSteps
    };
  }
  lead.tentativasContato = Number(lead.tentativasContato || 0);

  return {
    lead,
    research,
    diagnosis,
    strategy,
    reasoning,
    message,
    quality,
    cadence: lead.cadencia
  };
}

// ============================================================================
// CLONE DE IDENTIDADE — GERA MÚLTIPLAS ABORDAGENS ÚNICAS A PARTIR DE 1 MENSAGEM BASE DO USUÁRIO
// ============================================================================
const IDENTITY_PHRASE_GROUPS = [
  { regex: /\b(ol[aá]|oi|opa|bom dia|boa tarde|boa noite)(?:,?\s*tudo\s+(?:bem|certo|tranquilo)\??)?[!.]?/i, pool: ['Oi, tudo bem?', 'Olá, tudo certo por aí?', 'Opa, tudo tranquilo?', 'Olá! Tudo bem com vocês?', 'Oi! Como estão as coisas por aí?'] },
  { regex: /\b(vi que|notei que|reparei que|percebi que)\b/gi, pool: ['vi que', 'notei que', 'reparei que', 'percebi que', 'observei que'] },
  { regex: /\b(imagina|imagine|pensa s[oó]|visualiza)\b/gi, pool: ['imagina', 'pensa só', 'visualiza', 'imagina só', 'já imaginou'] },
  { regex: /\b(muito mais pedidos|bem mais pedidos|mais pedidos)\b/gi, pool: ['muito mais pedidos', 'bem mais pedidos', 'um volume muito maior de pedidos', 'mais pedidos diretos', 'muito mais vendas'] },
  { regex: /\b(card[aá]pio pr[oó]prio|card[aá]pio digital pr[oó]prio)\b/gi, pool: ['cardápio próprio', 'cardápio digital próprio', 'cardápio online exclusivo', 'cardápio exclusivo da casa', 'cardápio próprio no WhatsApp'] },
  { regex: /\b(sem taxa|sem pagar taxa|sem pagar comiss[aã]o|sem comiss[aã]o)\b/gi, pool: ['sem pagar taxa por pedido', 'sem comissão de aplicativo', 'com lucro 100% seu', 'sem dividir margem com app terceiro', 'sem taxa de terceiros'] },
  { regex: /\b(posso te mostrar|posso mostrar|quer ver|posso preparar|posso te mandar)\b/gi, pool: ['posso te mostrar', 'posso preparar', 'posso montar', 'posso te enviar', 'posso apresentar'] },
  { regex: /\b(sem compromisso)\b/gi, pool: ['sem compromisso', 'sem nenhum compromisso', 'sem custo nem compromisso', 'só pra você ver na prática'] },
  { regex: /\b(hoje voc[eê]s|atualmente voc[eê]s)\b/gi, pool: ['hoje vocês', 'atualmente vocês', 'por aí vocês', 'hoje no dia a dia vocês'] },
  { regex: /\b(no whatsapp|pelo whatsapp|pro whatsapp)\b/gi, pool: ['direto no WhatsApp', 'no seu WhatsApp', 'pelo WhatsApp', 'pronto aqui no WhatsApp'] },
  { regex: /\b(aplicativos? de terceiros?|apps? de terceiros?|ifood)\b/gi, pool: ['aplicativos de terceiros', 'apps de entrega', 'plataformas terceiras', 'aplicativos com taxa alta'] }
];

const IDENTITY_PREFIX_BRIDGES = [
  '',
  'Passando aqui rapidinho — ',
  'Estava olhando o perfil da {empresa} agora há pouco. ',
  'Conheci a {empresa}{localEm} pesquisando {nicho}. ',
  'Vi o trabalho da {empresa}{localEm} hoje. '
];

const IDENTITY_CLOSING_NUDGES = [
  '',
  ' Faz sentido pra rotina da {empresa}?',
  ' Posso montar uma prévia rápida pra você ver?',
  ' O que acha de ver isso aplicado na {empresa}?',
  ' Posso te explicar rapidinho como fica?'
];

export function generateIdentityVariationFromBase(baseMessage = '', lead = {}, options = {}) {
  const rawBase = String(baseMessage || '').trim();
  if (!rawBase) return '';

  const intel = analyzeLeadIntelligence(lead);
  const empresa = intel.empresa || 'sua empresa';
  const cidade = intel.cidade || 'sua região';
  const nicho = intel.segmento || 'seu segmento';
  const localEm = cidade !== 'sua região' ? ` em ${cidade}` : '';

  const seedNum = options.variationIndex !== undefined
    ? Number(options.variationIndex)
    : stableLeadSeed(lead, String(options.variationSeed || ''));

  const hour = new Date().getHours();
  const periodo = hour >= 5 && hour < 12 ? 'Bom dia' : (hour >= 12 && hour < 18 ? 'Boa tarde' : 'Boa noite');

  // 1. Substitui variáveis explícitas caso o usuário tenha colocado ({empresa}, [EMPRESA], etc.)
  let text = rawBase
    .replace(/\{empresa\}|\[empresa\]/gi, empresa)
    .replace(/\{cidade\}|\[cidade\]/gi, cidade)
    .replace(/\{nicho\}|\[nicho\]|\{segmento\}|\[segmento\]/gi, nicho)
    .replace(/\{saudacao\}|\[saudacao\]/gi, periodo);

  // 2. Aplica variações naturais mantendo 100% a identidade e a ideia central do texto do usuário
  let appliedRewrites = 0;
  IDENTITY_PHRASE_GROUPS.forEach((group, gIdx) => {
    if (group.regex.test(text)) {
      group.regex.lastIndex = 0;
      const pick = group.pool[(seedNum + gIdx) % group.pool.length];
      let replacedFirst = false;
      text = text.replace(group.regex, (match) => {
        if (gIdx === 0) {
          if (replacedFirst) return match;
          replacedFirst = true;
          return pick.replace(/^(Oi|Olá|Opa)/, (s) => (seedNum % 2 === 0 ? `${periodo}` : s));
        }
        appliedRewrites++;
        // Preserva maiúscula inicial se o trecho original começava com maiúscula
        if (match[0] && match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()) {
          return pick.charAt(0).toUpperCase() + pick.slice(1);
        }
        return pick;
      });
    }
  });

  // 3. Se o texto do usuário não mencionava o nome da empresa, injeta conexão real com a empresa na abertura
  const mentionsCompany = empresa !== 'sua empresa' && text.toLowerCase().includes(empresa.toLowerCase().slice(0, 8));
  if (!mentionsCompany && empresa !== 'sua empresa') {
    const bridgeTpl = IDENTITY_PREFIX_BRIDGES[(seedNum % (IDENTITY_PREFIX_BRIDGES.length - 1)) + 1];
    const bridge = bridgeTpl
      .replace(/\{empresa\}/g, empresa)
      .replace(/\{nicho\}/g, nicho)
      .replace(/\{localEm\}/g, localEm);
    // Insere logo após a primeira saudação se houver, ou no começo
    if (/^(Bom dia|Boa tarde|Boa noite|Oi|Olá|Opa)[^.!?]*[.!?]\s*/i.test(text)) {
      text = text.replace(/^((?:Bom dia|Boa tarde|Boa noite|Oi|Olá|Opa)[^.!?]*[.!?]\s*)/i, `$1${bridge}`);
    } else {
      text = `${periodo}, tudo bem? ${bridge}${text}`;
    }
  } else if (appliedRewrites === 0 && seedNum > 0) {
    // Se a mensagem base era muito curta/customizada sem frases do dicionário, varia a abertura naturalmente
    const altOpenings = [`${periodo}, tudo bem?`, `Oi, ${periodo.toLowerCase()}!`, `Olá, tudo certo por aí?`, `Opa, ${periodo.toLowerCase()}!`];
    const alt = altOpenings[seedNum % altOpenings.length];
    if (/^(Bom dia|Boa tarde|Boa noite|Oi|Olá|Opa)[^.!?]*[.!?]/i.test(text)) {
      text = text.replace(/^(Bom dia|Boa tarde|Boa noite|Oi|Olá|Opa)[^.!?]*[.!?]/i, alt);
    } else {
      text = `${alt} ${text}`;
    }
  }

  // 4. Garante uma pergunta final natural caso a mensagem base não tenha interrogação
  if (!text.includes('?')) {
    const nudge = IDENTITY_CLOSING_NUDGES[(seedNum % (IDENTITY_CLOSING_NUDGES.length - 1)) + 1]
      .replace(/\{empresa\}/g, empresa);
    text = `${text.replace(/[.!]*$/, '.')}${nudge}`;
  }

  return text.replace(/\s{2,}/g, ' ').trim();
}

export function previewIdentityVariations(baseMessage = '', sampleLead = {}, count = 5) {
  const leadRef = {
    nome: sampleLead?.nome || 'Sabor da Brasa Delivery',
    nicho: sampleLead?.nicho || 'hamburgueria e delivery',
    cidade: sampleLead?.cidade || 'Belo Horizonte',
    ...sampleLead
  };
  const results = [];
  for (let i = 0; i < count; i++) {
    results.push({
      indice: i + 1,
      mensagem: generateIdentityVariationFromBase(baseMessage, leadRef, { variationIndex: i, variationSeed: `prev-${i}` })
    });
  }
  return results;
}

// ============================================================================
// MÓDULO 11 — APRENDIZADO E OTIMIZAÇÃO POR ESTRATÉGIA, SEGMENTO E CADÊNCIA
// ============================================================================
export function computeOutreachLearningAnalytics(leads = []) {
  const byStrategy = {};
  const bySegment = {};
  const byPersonalizationTier = {
    alta_80_100: { label: 'Alta Personalização (80–100)', sent: 0, replied: 0, qualified: 0, previews: 0, meetings: 0 },
    media_60_79: { label: 'Revisão Humana (60–79)', sent: 0, replied: 0, qualified: 0, previews: 0, meetings: 0 },
    padrao_legado: { label: 'Abordagem Legada (sem score prévio)', sent: 0, replied: 0, qualified: 0, previews: 0, meetings: 0 }
  };
  const byCadenceStep = {
    D1: { key: 'D1', label: 'Dia 1', sent: 0, convertedToReply: 0 },
    D3: { key: 'D3', label: 'Dia 3', sent: 0, convertedToReply: 0 },
    D6: { key: 'D6', label: 'Dia 6', sent: 0, convertedToReply: 0 },
    D10: { key: 'D10', label: 'Dia 10', sent: 0, convertedToReply: 0 },
    D15: { key: 'D15', label: 'Dia 15', sent: 0, convertedToReply: 0 },
    D21: { key: 'D21', label: 'Dia 21', sent: 0, convertedToReply: 0 }
  };

  let totalResearched = 0;
  let totalApproved80Plus = 0;
  let totalPendingReview = 0;
  let negativeResponses = 0;
  let blocksAndOptOuts = 0;

  for (const st of Object.values(OUTREACH_STRATEGIES)) {
    byStrategy[st.id] = {
      id: st.id,
      name: st.name,
      sent: 0,
      replied: 0,
      qualified: 0,
      previews: 0,
      meetings: 0,
      negative: 0,
      blocked: 0,
      responseRate: 0
    };
  }

  for (const l of leads) {
    if (l.pesquisaPrevia) totalResearched++;
    const qScore = l.qualidadeAbordagem?.score;
    if (typeof qScore === 'number') {
      if (qScore >= 80) totalApproved80Plus++;
      else if (!l.abordagemAprovadaHumano && !l.messageSent) totalPendingReview++;
    }

    const wasContacted = Boolean(l.messageSent || l.contactedAt || (l.tentativasContato || 0) > 0);
    const hasReplied = Boolean(l.ultimaMensagemCliente) || (Array.isArray(l.conversationHistory) && l.conversationHistory.some(m => m.role === 'user'));
    const isQualified = (l.pontuacao || 0) >= 50 && l.status !== 'PERDIDO' && !l.numeroIncorreto;
    const isNegative = l.etapaFunil === 'SEM_INTERESSE' || l.status === 'PERDIDO';
    const isBlocked = Boolean(l.doNotContact);

    if (isNegative) negativeResponses++;
    if (isBlocked) blocksAndOptOuts++;

    if (!wasContacted) continue;

    // 1. Estratégia
    const stratId = l.estrategiaAbordagem?.id;
    if (stratId && byStrategy[stratId]) {
      const bucket = byStrategy[stratId];
      bucket.sent++;
      if (hasReplied) bucket.replied++;
      if (isQualified) bucket.qualified++;
      if (l.previaSolicitada) bucket.previews++;
      if (l.reuniaoAgendada) bucket.meetings++;
      if (isNegative) bucket.negative++;
      if (isBlocked) bucket.blocked++;
    }

    // 2. Segmento
    const seg = cleanLeadSegment(l.nicho || 'outros');
    if (!bySegment[seg]) {
      bySegment[seg] = { segment: seg, sent: 0, replied: 0, qualified: 0, meetings: 0, responseRate: 0 };
    }
    bySegment[seg].sent++;
    if (hasReplied) bySegment[seg].replied++;
    if (isQualified) bySegment[seg].qualified++;
    if (l.reuniaoAgendada) bySegment[seg].meetings++;

    // 3. Faixa de personalização
    const tierKey = typeof qScore === 'number'
      ? (qScore >= 80 ? 'alta_80_100' : 'media_60_79')
      : 'padrao_legado';
    byPersonalizationTier[tierKey].sent++;
    if (hasReplied) byPersonalizationTier[tierKey].replied++;
    if (isQualified) byPersonalizationTier[tierKey].qualified++;
    if (l.previaSolicitada) byPersonalizationTier[tierKey].previews++;
    if (l.reuniaoAgendada) byPersonalizationTier[tierKey].meetings++;

    // 4. Etapa da cadência
    if (Array.isArray(l.cadencia?.etapas)) {
      for (const stp of l.cadencia.etapas) {
        if (stp.sent && byCadenceStep[stp.key]) {
          byCadenceStep[stp.key].sent++;
        }
      }
      if (hasReplied && l.cadencia?.respondeuNaEtapa && byCadenceStep[l.cadencia.respondeuNaEtapa]) {
        byCadenceStep[l.cadencia.respondeuNaEtapa].convertedToReply++;
      }
    } else {
      byCadenceStep.D1.sent++;
      if (hasReplied) byCadenceStep.D1.convertedToReply++;
    }
  }

  const strategiesSummary = Object.values(byStrategy).map(s => ({
    ...s,
    responseRate: s.sent > 0 ? Number(((s.replied / s.sent) * 100).toFixed(1)) : 0
  })).sort((a, b) => b.responseRate - a.responseRate || b.sent - a.sent);

  const segmentsSummary = Object.values(bySegment).map(s => ({
    ...s,
    responseRate: s.sent > 0 ? Number(((s.replied / s.sent) * 100).toFixed(1)) : 0
  })).sort((a, b) => b.sent - a.sent).slice(0, 12);

  const personalizationSummary = Object.values(byPersonalizationTier).map(t => ({
    ...t,
    responseRate: t.sent > 0 ? Number(((t.replied / t.sent) * 100).toFixed(1)) : 0
  }));

  // Identifica estratégia campeã (mínimo 3 envios e sem bloqueios excessivos) para otimização automática
  const qualifiedWinner = strategiesSummary.find(s => s.sent >= 3 && s.blocked === 0 && s.responseRate > 0);

  return {
    overview: {
      totalResearched,
      totalApproved80Plus,
      totalPendingReview,
      negativeResponses,
      blocksAndOptOuts,
      recommendedTopStrategy: qualifiedWinner ? qualifiedWinner.id : null
    },
    byStrategy: strategiesSummary,
    bySegment: segmentsSummary,
    byPersonalizationTier: personalizationSummary,
    byCadenceStep: Object.values(byCadenceStep)
  };
}
