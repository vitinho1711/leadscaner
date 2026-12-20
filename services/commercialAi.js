/**
 * services/commercialAi.js
 * Inteligência Comercial Unificada — Reaproveita o motor existente (createAiCompletion + ALPHA VORTEX)
 * sem duplicar clientes de IA nem inventar dados ausentes.
 */

export function evaluateDigitalPresence(profile = {}) {
  const hasWebsite = Boolean(profile.site && profile.site !== 'não informado' && !profile.isSocialOnlySite);
  const hasWhatsapp = Boolean(profile.whatsapp && profile.whatsapp !== 'não informado' && String(profile.whatsapp).replace(/\D/g, '').length >= 8);
  const hasPhone = Boolean(profile.telefone && profile.telefone !== 'não informado' && String(profile.telefone).replace(/\D/g, '').length >= 8);
  const hasBio = Boolean(profile.bio && profile.bio.trim().length >= 15);
  const hasLinkTree = Boolean(profile.isLinkAggregator);
  const followers = Number(profile.followersCount) || 0;

  let score = 35;
  const reasons = [];
  const gaps = [];
  const recommendedServices = [];

  if (!hasWebsite) {
    score += 30;
    reasons.push('Não possui site próprio identificado');
    gaps.push('Ausência de site institucional próprio indexado no Google');
    recommendedServices.push('Site Profissional Responsivo + SEO Local');
  } else {
    score += 8;
    reasons.push('Possui site próprio (oportunidade de redesign ou conversão)');
  }

  if (hasLinkTree) {
    score += 12;
    reasons.push('Usa agregador genérico de links na bio');
    gaps.push('Depende de agregador de links em vez de página própria de conversão');
    if (!recommendedServices.includes('Site Profissional Responsivo + SEO Local')) {
      recommendedServices.push('Landing Page Própria de Alta Conversão');
    }
  }

  if (hasWhatsapp || hasPhone) {
    score += 12;
    reasons.push('Possui canal comercial público disponível para contato');
    recommendedServices.push('Automação Comercial & Atendimento IA no WhatsApp');
  } else {
    gaps.push('Sem link direto ou telefone público evidente para agendamento');
    recommendedServices.push('Sistema de Agendamento Online com Botão WhatsApp');
  }

  if (!hasBio) {
    score += 6;
    gaps.push('Biografia pública curta ou sem proposta de valor clara');
  }

  if (followers >= 1000) {
    score += 10;
    reasons.push(`Audiência ativa no Instagram (${followers.toLocaleString('pt-BR')} seguidores)`);
  }

  if (recommendedServices.length === 0) {
    recommendedServices.push('Sistema de Gestão & CRM Comercial');
  }

  const finalScore = Math.min(100, Math.max(15, score));
  const presenceLevel = !hasWebsite && !hasWhatsapp
    ? 'Presença digital inicial (alta oportunidade)'
    : !hasWebsite
      ? 'Ativo no Instagram, sem site próprio'
      : 'Presença intermediária (oportunidade de automação/redesign)';

  return {
    opportunityScore: finalScore,
    presenceLevel,
    reasons,
    gaps,
    recommendedServices: Array.from(new Set(recommendedServices))
  };
}

export function buildFallbackColdCallKit(lead = {}, salesperson = 'Vitor') {
  const empresa = (lead.nome || 'sua empresa').trim();
  const nicho = (lead.nicho || 'serviços').trim().toLowerCase();
  const cidade = (lead.cidade && lead.cidade !== 'não informado') ? lead.cidade.split(',')[0].trim() : 'sua região';
  const hasSite = Boolean(lead.hasSite && lead.site && lead.site !== 'não informado');
  const originLabel = lead.origem === 'instagram' ? 'no Instagram' : 'no Google';
  const sellerName = (salesperson || 'Vitor').split(' ')[0];

  const openingScript = `Olá, tudo bem? Aqui é o ${sellerName} da ALPHA VORTEX. Encontrei a ${empresa} ${originLabel} aqui em ${cidade} e queria falar rapidinho com quem cuida da gestão e da captação de clientes. Você é a pessoa responsável por essa parte ou consegue me transferir para a gerência?`;

  const gatekeeperScript = `Oi! Tudo certo? Aqui é o ${sellerName} da ALPHA VORTEX. Nós desenvolvemos estruturas digitais e automações de atendimento para empresas de ${nicho}. Quem costuma avaliar melhorias nessa área aí na ${empresa}: o proprietário ou a gerência? Poderia me encaminhar ou me dizer o melhor horário para falar com ele(a)?`;

  const pitchWithFreePreview = hasSite
    ? `Perfeito! Como a ${empresa} já tem presença ativa em ${nicho}, nós montamos uma prévia gratuita de uma estrutura focada em transformar quem pesquisa no celular direto em clientes chamando no WhatsApp, reduzindo o atendimento manual. Em uma conversa rápida de 10 minutos, consigo te mostrar essa prévia na tela sem compromisso.`
    : `Perfeito! Notei que a ${empresa} já tem um trabalho legal em ${nicho}, mas ainda não conta com um site próprio voltado para converter quem busca no Google e no Instagram. Nós podemos montar uma prévia gratuita sob medida para a ${empresa} e te apresentar em 10 minutinhos, sem compromisso.`;

  const diagnosticQuestions = [
    `Hoje a maioria dos novos clientes chega até a ${empresa} por indicação, Instagram ou pesquisando no Google?`,
    `Quando um cliente chama pedindo orçamento ou horário, a equipe organiza tudo manualmente no WhatsApp ou já usa algum sistema?`,
    `O que hoje mais toma tempo da equipe no atendimento inicial de novos contatos?`,
    `Se vocês tivessem uma página rápida com prévia pronta conectada ao WhatsApp, o que seria mais útil destacar primeiro?`
  ];

  const objections = [
    {
      objection: 'Estou sem tempo agora',
      response: 'Sem problema algum! Não quero atrapalhar sua rotina. Prefere que eu te retorne amanhã de manhã ou à tarde por 3 minutinhos, ou prefere que eu deixe uma mensagem curta no WhatsApp para alinharmos o melhor horário?'
    },
    {
      objection: 'Já temos site / já temos sistema',
      response: 'Ótimo saber que vocês já têm essa base estruturada! Hoje o site/sistema atual traz clientes novos direto no WhatsApp com facilidade ou existe algum ponto no atendimento que ainda fica manual?'
    },
    {
      objection: 'Está caro / não tenho orçamento agora',
      response: 'Entendo perfeitamente. Só para eu alinhar melhor: o que pesou mais foi o valor inicial ou ainda não ficou claro como isso ajudaria na rotina? Os projetos começam em R$ 800 conforme o escopo, e posso te mostrar primeiro uma prévia gratuita sem compromisso.'
    },
    {
      objection: 'Manda pelo WhatsApp que eu olho',
      response: 'Combinado, envio sim! Só para eu mandar algo bem objetivo e útil para a realidade da ${empresa}: hoje o foco maior de vocês seria captar clientes novos ou organizar melhor os atendimentos no WhatsApp?'
    },
    {
      objection: 'Não tenho interesse',
      response: 'Tudo bem, agradeço muito pela atenção! Não vou insistir e já vou registrar aqui para não incomodar novamente. Desejo muito sucesso para a ${empresa}!'
    }
  ];

  const meetingCloseScript = `Faz sentido marcarmos uma conversa rápida de 10 a 15 minutos só para eu te mostrar na tela a prévia personalizada para a ${empresa} e você avaliar com calma? Qual horário costuma ficar melhor para você entre amanhã de manhã ou à tarde?`;

  return {
    source: 'alpha_vortex_fallback',
    openingScript,
    gatekeeperScript,
    pitchWithFreePreview,
    diagnosticQuestions,
    objections,
    meetingCloseScript,
    recommendedOffer: hasSite ? 'Redesign de Alta Conversão + Automação WhatsApp' : 'Site Profissional com Prévia Gratuita + Botão WhatsApp'
  };
}

export async function generateColdCallKitWithAi(userId, lead, salesperson, deps) {
  const { createAiCompletion, buildAlphaStudioPrompt, getUserConfig, logger } = deps;
  const fallback = buildFallbackColdCallKit(lead, salesperson);

  if (typeof createAiCompletion !== 'function') {
    return fallback;
  }

  try {
    const config = typeof getUserConfig === 'function' ? getUserConfig(userId) : {};
    const alphaContext = typeof buildAlphaStudioPrompt === 'function'
      ? buildAlphaStudioPrompt(lead, { username: salesperson || 'Vitor', config }, '', config.aiTrainingPrompt || '')
      : '';

    const systemPrompt = `${alphaContext}\n\n---\nTAREFA ESPECÍFICA — CENTRAL DE COLD CALL ALPHA VORTEX:\nGere um kit prático de ligação telefônica (Cold Call consultiva) em JSON estrito para a empresa abaixo.\nREGRAS:\n- Não invente dados ausentes da empresa.\n- Seja direto, natural, linguagem brasileira, consultivo e respeitoso.\n- Inclua oferta de prévia gratuita de site quando fizer sentido e foco em agendamento de reunião rápida (10-15 min).\n- Retorne APENAS JSON válido com as chaves:\n  openingScript (string),\n  gatekeeperScript (string),\n  pitchWithFreePreview (string),\n  diagnosticQuestions (array de 4 strings),\n  objections (array de 5 objetos { "objection": string, "response": string }),\n  meetingCloseScript (string),\n  recommendedOffer (string).`;

    const userPrompt = `DADOS REAIS DO LEAD:
- Empresa: ${lead.nome || 'Não informado'}
- Segmento/Nicho: ${lead.nicho || 'Serviços'}
- Cidade: ${lead.cidade || 'Não informado'}
- Origem: ${lead.origem || 'google_maps'}
- Possui Site: ${lead.hasSite && lead.site && lead.site !== 'não informado' ? `Sim (${lead.site})` : 'Não identificado'}
- Instagram: ${lead.instagram || lead.instagramHandle || 'Não informado'}
- Biografia pública: ${lead.instagramBio || 'Não informada'}
- Score de Oportunidade: ${lead.score || 0}
- Vendedor: ${salesperson || 'Vitor'}`;

    const completion = await createAiCompletion(userId, {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.5,
      max_tokens: 1200
    });

    const raw = completion?.choices?.[0]?.message?.content || '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return fallback;

    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.openingScript || !Array.isArray(parsed.diagnosticQuestions)) {
      return fallback;
    }

    return {
      source: 'alpha_vortex_ai',
      openingScript: String(parsed.openingScript || fallback.openingScript),
      gatekeeperScript: String(parsed.gatekeeperScript || fallback.gatekeeperScript),
      pitchWithFreePreview: String(parsed.pitchWithFreePreview || fallback.pitchWithFreePreview),
      diagnosticQuestions: parsed.diagnosticQuestions.slice(0, 6).map(String),
      objections: Array.isArray(parsed.objections) && parsed.objections.length > 0
        ? parsed.objections.slice(0, 6).map(o => ({
            objection: String(o.objection || ''),
            response: String(o.response || '')
          })).filter(o => o.objection && o.response)
        : fallback.objections,
      meetingCloseScript: String(parsed.meetingCloseScript || fallback.meetingCloseScript),
      recommendedOffer: String(parsed.recommendedOffer || fallback.recommendedOffer)
    };
  } catch (err) {
    if (logger) logger.warn('CommercialAI', `Fallback de Cold Call ativado para ${lead.nome}: ${err.message}`);
    return fallback;
  }
}

export async function generateInstagramCommercialAnalysis(userId, profile, deps) {
  const { createAiCompletion, logger } = deps;
  const baseEval = evaluateDigitalPresence(profile);
  const empresa = profile.nome || `@${profile.username}`;
  const nicho = profile.nicho || 'serviços';
  const cidade = profile.cidade || 'sua região';

  const fallbackOutreach = profile.hasSite
    ? `Olá! Tudo bem? Encontrei o perfil da ${empresa} no Instagram em ${cidade} e vi o trabalho de vocês em ${nicho}. Desenvolvemos estruturas digitais focadas em facilitar o atendimento no WhatsApp e gerar mais agendamentos. Posso te explicar rapidinho como funcionaria essa ideia?`
    : `Olá! Tudo bem? Vi o perfil da ${empresa} no Instagram em ${cidade} e notei que vocês ainda concentram o contato por lá sem um site próprio no Google. Nós montamos uma prévia gratuita de uma página profissional conectada ao WhatsApp para captar mais clientes da região. Posso te explicar rapidinho como funciona?`;

  if (typeof createAiCompletion !== 'function') {
    return {
      ...baseEval,
      suggestedOutreach: fallbackOutreach,
      aiPowered: false
    };
  }

  try {
    const completion = await createAiCompletion(userId, {
      messages: [
        {
          role: 'system',
          content: 'Você é o especialista comercial da ALPHA VORTEX. Analise o perfil comercial público do Instagram fornecido SEM inventar nenhum dado ausente. Retorne APENAS JSON válido com: recommendedServices (array de até 3 serviços), summary (string curta de 1 frase), suggestedOutreach (mensagem curta de 2-3 frases em português no formato Contexto->Conexão->Curiosidade->CTA, sem preço e sem link).'
        },
        {
          role: 'user',
          content: JSON.stringify({
            nome: empresa,
            usuario: profile.username,
            nicho,
            cidade,
            biografia: profile.bio || 'Não informada',
            site: profile.site || 'Não informado',
            whatsapp: profile.whatsapp || 'Não informado',
            presencaAtual: baseEval.presenceLevel
          })
        }
      ],
      temperature: 0.5,
      max_tokens: 450
    });

    const raw = completion?.choices?.[0]?.message?.content || '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { ...baseEval, suggestedOutreach: fallbackOutreach, aiPowered: false };
    }
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      ...baseEval,
      recommendedServices: Array.isArray(parsed.recommendedServices) && parsed.recommendedServices.length
        ? parsed.recommendedServices.map(String)
        : baseEval.recommendedServices,
      summary: parsed.summary ? String(parsed.summary) : baseEval.presenceLevel,
      suggestedOutreach: parsed.suggestedOutreach ? String(parsed.suggestedOutreach) : fallbackOutreach,
      aiPowered: true
    };
  } catch (err) {
    if (logger) logger.warn('CommercialAI', `Fallback de análise Instagram ativado para @${profile.username}: ${err.message}`);
    return {
      ...baseEval,
      summary: baseEval.presenceLevel,
      suggestedOutreach: fallbackOutreach,
      aiPowered: false
    };
  }
}
