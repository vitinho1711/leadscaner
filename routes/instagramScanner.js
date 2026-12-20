import express from 'express';
import puppeteer from 'puppeteer';
import { evaluateDigitalPresence, generateInstagramCommercialAnalysis } from '../services/commercialAi.js';

const LINK_AGGREGATORS = [
  'linktr.ee', 'linktree.com', 'beacons.ai', 'bio.site', 'campsite.bio',
  'bit.ly', 'tinyurl.com', 'msha.ke', 'taplink.cc', 'instabio.cc', 'hoobe.co', 'allmylinks.com',
  'linkbio.co', 'bio.link', 'lnk.bio', 'mez.ink', 'milkshake.app', 'carrd.co', 'solo.to'
];

const RESERVED_IG_PATHS = new Set([
  'p', 'reel', 'reels', 'explore', 'stories', 'tv', 'accounts', 'about',
  'developer', 'legal', 'directory', 'web', 'tags', 'locations', 'channel', 'direct'
]);

function normalizeUsername(raw = '') {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim()
    .toLowerCase();
  if (!cleaned || RESERVED_IG_PATHS.has(cleaned)) return '';
  if (!/^[a-z0-9._]{2,30}$/.test(cleaned)) return '';
  return cleaned;
}

function extractPublicContactsFromText(text = '', websiteField = '') {
  const combined = `${text || ''} ${websiteField || ''}`;
  let whatsapp = 'não informado';
  let whatsappSource = null;
  let whatsappConfidence = 'nao_informado';

  let telefone = 'não informado';
  let telefoneSource = null;
  let telefoneConfidence = 'nao_informado';

  let email = 'não informado';
  let emailSource = null;
  let emailConfidence = 'nao_informado';

  let site = 'não informado';
  let siteSource = null;
  let siteConfidence = 'nao_informado';
  let isLinkAggregator = false;
  let isSocialOnlySite = false;

  // 1. Link explícito de WhatsApp público (wa.me / api.whatsapp.com)
  const waLinkMatch = combined.match(/(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=)(\+?\d{10,15})/i);
  if (waLinkMatch && waLinkMatch[1]) {
    let digits = waLinkMatch[1].replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
    if (digits.length >= 10) {
      whatsapp = digits;
      telefone = digits;
      whatsappSource = 'link_publico_wa_me';
      whatsappConfidence = 'alta';
      telefoneSource = 'link_publico_wa_me';
      telefoneConfidence = 'alta';
    }
  }

  // 2. Telefone brasileiro explicitamente escrito na bio/descrição pública (sem inventar)
  if (whatsapp === 'não informado') {
    const phoneMatch = (text || '').match(/(?:\+?55\s?)?(?:\(?([1-9]{2})\)?\s?)(?:(9\s?\d{4})|(\d{4}))[-\s.]?(\d{4})/);
    if (phoneMatch) {
      let digits = phoneMatch[0].replace(/\D/g, '');
      if (digits.startsWith('55') && digits.length >= 12) digits = digits.substring(2);
      if (digits.length === 10 || digits.length === 11) {
        const full = `55${digits}`;
        telefone = full;
        telefoneSource = 'bio_publica_instagram';
        telefoneConfidence = 'media';
        if (digits.length === 11 && digits[2] === '9') {
          whatsapp = full;
          whatsappSource = 'bio_publica_instagram';
          whatsappConfidence = 'media';
        }
      }
    }
  }

  // 3. E-mail comercial público
  const emailMatch = (text || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch && emailMatch[0]) {
    email = emailMatch[0].toLowerCase();
    emailSource = 'bio_publica_instagram';
    emailConfidence = 'alta';
  }

  // 4. Website público (prioriza campo oficial website da Graph API, depois URL pública na bio)
  let rawUrl = (websiteField || '').trim();
  if (!rawUrl) {
    const urlMatch = (text || '').match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
    if (urlMatch) rawUrl = urlMatch[0].replace(/[.,;)]+$/, '');
  }
  if (rawUrl) {
    const lowerUrl = rawUrl.toLowerCase();
    if (lowerUrl.includes('wa.me') || lowerUrl.includes('whatsapp.com')) {
      isSocialOnlySite = true;
    } else if (LINK_AGGREGATORS.some(agg => lowerUrl.includes(agg))) {
      site = rawUrl;
      isLinkAggregator = true;
      isSocialOnlySite = true;
      siteSource = websiteField ? 'campo_website_perfil' : 'bio_publica_instagram';
      siteConfidence = 'alta';
    } else if (!lowerUrl.includes('instagram.com') && !lowerUrl.includes('facebook.com')) {
      site = rawUrl;
      siteSource = websiteField ? 'campo_website_perfil' : 'bio_publica_instagram';
      siteConfidence = websiteField ? 'alta' : 'media';
    }
  }

  return {
    whatsapp,
    telefone,
    email,
    site,
    hasSite: Boolean(site && site !== 'não informado' && !isSocialOnlySite),
    isLinkAggregator,
    isSocialOnlySite,
    confiabilidadeDados: {
      whatsapp: { origem: whatsappSource || 'nao_encontrado', confiabilidade: whatsappConfidence },
      telefone: { origem: telefoneSource || 'nao_encontrado', confiabilidade: telefoneConfidence },
      email: { origem: emailSource || 'nao_encontrado', confiabilidade: emailConfidence },
      site: { origem: siteSource || 'nao_encontrado', confiabilidade: siteConfidence }
    }
  };
}

function buildProfileObject({
  username,
  name,
  bio,
  website,
  followersCount,
  mediaCount,
  profilePictureUrl,
  niche,
  city,
  state,
  discoveryProvider,
  discoveryConfidence,
  verifiedWhatsapp = '',
  verifiedPhone = '',
  verifiedPhoneSource = '',
  verifiedEmail = '',
  verifiedEmailSource = '',
  verifiedSite = '',
  verifiedSiteSource = ''
}) {
  const cleanUser = normalizeUsername(username);
  const contacts = extractPublicContactsFromText(bio, website || verifiedSite);
  const locationLabel = [city, state].filter(Boolean).join(', ') || 'não informado';

  // Mescla contatos públicos verificados (ex: Google Business público ou site oficial da empresa) sem jamais inventar dados
  if (contacts.whatsapp === 'não informado' && verifiedWhatsapp) {
    contacts.whatsapp = verifiedWhatsapp;
    contacts.confiabilidadeDados.whatsapp = {
      origem: verifiedPhoneSource || 'diretorio_comercial_publico',
      confiabilidade: 'alta'
    };
  }
  if (contacts.telefone === 'não informado' && (verifiedPhone || verifiedWhatsapp)) {
    contacts.telefone = verifiedPhone || verifiedWhatsapp;
    contacts.confiabilidadeDados.telefone = {
      origem: verifiedPhoneSource || 'diretorio_comercial_publico',
      confiabilidade: 'alta'
    };
  }
  if (contacts.email === 'não informado' && verifiedEmail) {
    contacts.email = verifiedEmail;
    contacts.confiabilidadeDados.email = {
      origem: verifiedEmailSource || 'site_oficial_empresa',
      confiabilidade: 'alta'
    };
  }
  if (contacts.site === 'não informado' && verifiedSite) {
    const lowerVerSite = verifiedSite.toLowerCase();
    const isAgg = LINK_AGGREGATORS.some(agg => lowerVerSite.includes(agg));
    const isSocial = isAgg || lowerVerSite.includes('instagram.com') || lowerVerSite.includes('facebook.com') || lowerVerSite.includes('wa.me') || lowerVerSite.includes('whatsapp.com');
    if (!lowerVerSite.includes('instagram.com') && !lowerVerSite.includes('facebook.com')) {
      contacts.site = verifiedSite;
      contacts.isLinkAggregator = isAgg;
      contacts.isSocialOnlySite = isSocial;
      contacts.hasSite = !isSocial;
      contacts.confiabilidadeDados.site = {
        origem: verifiedSiteSource || 'diretorio_comercial_publico',
        confiabilidade: 'alta'
      };
    }
  }

  const baseProfile = {
    id: `ig_${cleanUser}`,
    username: cleanUser,
    instagramHandle: `@${cleanUser}`,
    profileUrl: `https://www.instagram.com/${cleanUser}/`,
    nome: (name || cleanUser).replace(/\s*\(@[^)]+\).*/g, '').replace(/\s*[•|·-]\s*Instagram.*$/i, '').trim() || `@${cleanUser}`,
    nicho: niche || 'serviços',
    cidade: locationLabel,
    estado: state || '',
    bio: (bio || '').trim(),
    followersCount: Number(followersCount) || 0,
    mediaCount: Number(mediaCount) || 0,
    profilePictureUrl: profilePictureUrl || null,
    ...contacts,
    origem: 'instagram',
    canalProspeccao: 'instagram',
    fonteDescoberta: discoveryProvider,
    confiabilidadePerfil: discoveryConfidence
  };

  const evaluation = evaluateDigitalPresence(baseProfile);
  return {
    ...baseProfile,
    score: evaluation.opportunityScore,
    presencaDigital: evaluation.presenceLevel,
    motivosOportunidade: evaluation.reasons,
    lacunasDigitais: evaluation.gaps,
    servicosRecomendados: evaluation.recommendedServices
  };
}

async function fetchMetaBusinessDiscovery(username, graphToken, igBusinessId) {
  if (!graphToken || !igBusinessId) return null;
  const cleanUser = normalizeUsername(username);
  if (!cleanUser) return null;
  const fields = `business_discovery.username(${cleanUser}){name,username,biography,website,followers_count,media_count,profile_picture_url}`;
  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(igBusinessId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(graphToken)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) return null;
  const data = await res.json();
  return data?.business_discovery || null;
}

async function searchViaSerper(query, limit, apiKey) {
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, gl: 'br', hl: 'pt-br', num: Math.min(limit * 2, 40) }),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`Serper API retornou status ${res.status}`);
  const data = await res.json();
  return (data.organic || []).map(item => ({
    link: item.link || '',
    title: item.title || '',
    snippet: item.snippet || ''
  }));
}

async function searchViaGoogleCse(query, limit, apiKey, cx) {
  const results = [];
  const pages = Math.min(3, Math.ceil(limit / 10));
  for (let p = 0; p < pages; p++) {
    const start = p * 10 + 1;
    const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(apiKey)}&cx=${encodeURIComponent(cx)}&q=${encodeURIComponent(query)}&num=10&start=${start}&gl=br&hl=pt-BR`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`Google Custom Search API retornou status ${res.status}`);
    const data = await res.json();
    const items = data.items || [];
    for (const item of items) {
      results.push({ link: item.link || '', title: item.title || '', snippet: item.snippet || '' });
    }
    if (items.length < 10) break;
  }
  return results;
}

async function searchViaSerpApi(query, limit, apiKey) {
  const url = `https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(query)}&gl=br&hl=pt&num=${Math.min(limit * 2, 40)}&api_key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`SerpAPI retornou status ${res.status}`);
  const data = await res.json();
  return (data.organic_results || []).map(item => ({
    link: item.link || '',
    title: item.title || '',
    snippet: item.snippet || ''
  }));
}

const NON_BUSINESS_IG_HANDLES = new Set([
  'instagram', 'facebook', 'meta', 'whatsapp', 'threads', 'google', 'youtube',
  'tiktok', 'linkedin', 'pinterest', 'twitter', 'x', 'wix', 'wordpress',
  'shopify', 'elementor', 'canva', 'linktr.ee', 'linktree', 'ifoodbrasil'
]);

function extractIgHandlesFromHtml(html = '') {
  const found = [];
  const seen = new Set();
  const regex = /https?:\/\/(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{2,30})(?:[/?#"'\s<>]|$)/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const u = normalizeUsername(m[1]);
    if (u && !NON_BUSINESS_IG_HANDLES.has(u) && !seen.has(u)) {
      seen.add(u);
      found.push(u);
    }
  }
  return found;
}

function sanitizePublicSiteUrl(raw = '') {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.hostname.includes('google.') && (u.pathname.startsWith('/aclk') || u.pathname.startsWith('/url'))) {
      const inner = u.searchParams.get('adurl') || u.searchParams.get('q') || u.searchParams.get('url');
      if (inner && /^https?:\/\//i.test(inner)) return sanitizePublicSiteUrl(inner);
      return '';
    }
    ['gclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid'].forEach(p => u.searchParams.delete(p));
    return u.toString();
  } catch {
    return raw;
  }
}

async function inspectPublicWebPageForSocials(pageUrl) {
  try {
    const res = await fetch(pageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html')) return null;
    const finalResolvedUrl = sanitizePublicSiteUrl(res.url || pageUrl);
    const html = (await res.text()).slice(0, 250000);

    const igHandles = extractIgHandlesFromHtml(html);
    if (igHandles.length === 0) return null;

    let waPhone = '';
    const waMatch = html.match(/(?:wa\.me\/|api\.whatsapp\.com\/send\?[^"'\s>]*phone=)(\+?\d{10,15})/i);
    if (waMatch && waMatch[1]) {
      let digits = waMatch[1].replace(/\D/g, '');
      if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
      if (digits.length >= 12) waPhone = digits;
    }

    let email = '';
    const mailtoMatch = html.match(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
    if (mailtoMatch && mailtoMatch[1]) {
      email = mailtoMatch[1].toLowerCase();
    }

    const metaDescMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{10,260})["']/i)
      || html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{10,260})["']/i);
    const snippet = metaDescMatch ? metaDescMatch[1].replace(/\s+/g, ' ').trim() : '';

    return {
      username: igHandles[0],
      waPhone,
      email,
      snippet,
      finalUrl: finalResolvedUrl
    };
  } catch {
    return null;
  }
}

async function fetchPublicInstagramOpenGraph(username) {
  try {
    const oRes = await fetch(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LeadScannerPublicAudit/1.0)',
        'Accept': 'text/html'
      },
      signal: AbortSignal.timeout(4500)
    });
    if (!oRes.ok) return null;
    const html = (await oRes.text()).slice(0, 120000);
    const ogTitle = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
    const ogDesc = html.match(/<meta[^>]+(?:property="og:description"|name="description")[^>]+content="([^"]+)"/i);
    let followersCount = 0;
    let mediaCount = 0;
    const descText = ogDesc ? ogDesc[1] : '';
    const statsMatch = descText.match(/([\d.,]+[KkMm]?)\s*(?:Followers|seguidores)/i);
    if (statsMatch) {
      const raw = statsMatch[1].toUpperCase().replace(/\./g, '').replace(',', '.');
      if (raw.endsWith('K')) followersCount = Math.round(parseFloat(raw) * 1000);
      else if (raw.endsWith('M')) followersCount = Math.round(parseFloat(raw) * 1000000);
      else followersCount = parseInt(raw, 10) || 0;
    }
    const postsMatch = descText.match(/([\d.,]+)\s*(?:Posts|publicações)/i);
    if (postsMatch) {
      mediaCount = parseInt(postsMatch[1].replace(/\D/g, ''), 10) || 0;
    }
    return {
      title: ogTitle ? ogTitle[1] : '',
      bio: descText,
      followersCount,
      mediaCount
    };
  } catch {
    return null;
  }
}

async function searchViaBingPublicWeb(niche, city, state, limit) {
  const results = [];
  const seen = new Set();
  const queries = [
    `"instagram.com/" ${niche} "${city}" ${state}`.trim(),
    `site:instagram.com ${niche} ${city}`.trim()
  ];
  const stripTags = s => (s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const q of queries) {
    if (results.length >= limit) break;
    try {
      const url = `https://www.bing.com/search?q=${encodeURIComponent(q)}&count=30&setlang=pt-BR&cc=BR`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept-Language': 'pt-BR,pt;q=0.9'
        },
        signal: AbortSignal.timeout(8000)
      });
      if (!res.ok) continue;
      const html = await res.text();
      const blocks = [...html.matchAll(/<li class="b_algo"([\s\S]*?)<\/li>/gi)];
      for (const b of blocks) {
        const blockHtml = b[1] || '';
        let igLink = '';
        // 1. Verifica link base64 u=a1... do Bing
        const uMatch = blockHtml.match(/[?&]u=a1([A-Za-z0-9_-]+)/);
        if (uMatch) {
          try {
            const b64 = uMatch[1].replace(/-/g, '+').replace(/_/g, '/');
            const decoded = Buffer.from(b64, 'base64').toString('utf8');
            if (/instagram\.com\//i.test(decoded)) igLink = decoded;
          } catch {}
        }
        // 2. Verifica href direto para instagram.com
        if (!igLink) {
          const hrefMatch = blockHtml.match(/href="(https?:\/\/(?:www\.)?instagram\.com\/[^"?#]+)"/i);
          if (hrefMatch) igLink = hrefMatch[1];
        }
        // 3. Verifica breadcrumb <cite>https://www.instagram.com › usuario</cite>
        if (!igLink) {
          const citeMatch = blockHtml.match(/instagram\.com\s*(?:›|\/)\s*([a-zA-Z0-9._]{2,30})/i);
          if (citeMatch) igLink = `https://www.instagram.com/${citeMatch[1]}/`;
        }
        if (!igLink) continue;
        const username = normalizeUsername(igLink);
        if (!username || NON_BUSINESS_IG_HANDLES.has(username) || seen.has(username)) continue;
        seen.add(username);

        const h2Match = blockHtml.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
        const pMatch = blockHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
        results.push({
          username,
          name: stripTags(h2Match ? h2Match[1] : username),
          bio: stripTags(pMatch ? pMatch[1] : ''),
          website: '',
          discoveryProvider: 'indice_web_publico',
          discoveryConfidence: 'media'
        });
      }
    } catch {}
  }
  return results;
}

async function discoverViaPublicBusinessDirectory(niche, city, state, limit, logger) {
  const isRender = process.env.RENDER === 'true' || !!process.env.RENDER_SERVICE_ID;
  if (isRender) return [];

  let browser = null;
  const discovered = [];
  const seenHandles = new Set();

  try {
    const locationStr = [city, state].filter(Boolean).join(', ');
    const searchQuery = `${niche} em ${locationStr}`;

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
      timeout: 22000
    });
    await new Promise(r => setTimeout(r, 2000));

    try {
      const btn = await page.$('button[aria-label*="Aceitar"], form button');
      if (btn) await btn.click();
    } catch {}

    const targetCards = Math.min(Math.max(limit * 3, 24), 75);
    const maxRounds = Math.min(18, Math.ceil(targetCards / 4));
    let lastCount = 0;
    let stale = 0;

    for (let round = 0; round < maxRounds; round++) {
      const stateScroll = await page.evaluate(() => {
        const count = document.querySelectorAll('a[href*="/maps/place/"]').length;
        const bodyText = (document.body.innerText || '').toLowerCase();
        const reachedEnd = bodyText.includes('você chegou ao final da lista') || bodyText.includes("you've reached the end of the list");
        return { count, reachedEnd };
      });
      if (stateScroll.count >= targetCards || stateScroll.reachedEnd) break;
      if (stateScroll.count === lastCount) {
        stale++;
        if (stale >= 3) break;
      } else {
        stale = 0;
        lastCount = stateScroll.count;
      }
      await page.evaluate(() => {
        const feed = document.querySelector('div[role="feed"]') || document.querySelector('.m6QErb');
        if (feed) feed.scrollTop = feed.scrollHeight;
      });
      await new Promise(r => setTimeout(r, 850));
    }

    const rawPlaces = await page.evaluate(() => {
      const items = [];
      const seen = new Set();
      const links = Array.from(document.querySelectorAll('a[href*="/maps/place/"]'));
      for (const link of links) {
        const name = (link.getAttribute('aria-label') || link.textContent || '').trim();
        if (!name || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());

        const card = link.closest('div[jsaction]') || link.parentElement?.parentElement || link.parentElement;
        const text = card ? card.innerText : '';
        const siteLink = card ? card.querySelector('a[data-value="Website"], a[aria-label*="Website" i], a[aria-label*="Acessar o site" i], a[aria-label*="Abrir site" i]') : null;
        const rawSite = siteLink ? siteLink.href : '';

        let phone = '';
        const phoneMatch = text.match(/(?:\+?55\s?)?(?:\(?([1-9]{2})\)?\s?)(?:(9\s?\d{4})|(\d{4}))[-\s]?(\d{4})/);
        if (phoneMatch) {
          let digits = phoneMatch[0].replace(/\D/g, '');
          if (digits.startsWith('55') && digits.length >= 12) digits = digits.substring(2);
          if (digits.length === 10 || digits.length === 11) phone = `55${digits}`;
        }

        items.push({
          name,
          rawSite,
          phone,
          placeHref: link.href
        });
      }
      return items;
    });

    // Para cards sem rawSite visível na listagem, inspeciona detalhes em paralelo (até limit * 2 cards)
    const needDetail = rawPlaces.filter(p => !p.rawSite && p.placeHref).slice(0, Math.min(rawPlaces.length, limit * 2));
    if (needDetail.length > 0) {
      let cursor = 0;
      const concurrency = Math.min(4, needDetail.length);
      const detailWorker = async () => {
        const dp = await browser.newPage();
        await dp.setRequestInterception(true);
        dp.on('request', req => {
          if (['image', 'stylesheet', 'font', 'media'].includes(req.resourceType())) req.abort().catch(() => {});
          else req.continue().catch(() => {});
        });
        await dp.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
        while (cursor < needDetail.length) {
          const item = needDetail[cursor++];
          if (!item) break;
          try {
            await dp.goto(item.placeHref, { waitUntil: 'domcontentloaded', timeout: 9000 });
            await dp.waitForSelector('a[data-item-id="authority"], button[data-item-id^="phone:tel:"], h1.DUwDvf', { timeout: 3500 }).catch(() => {});
            const det = await dp.evaluate(() => {
              const siteEl = document.querySelector('a[data-item-id="authority"]');
              const phoneBtn = document.querySelector('button[data-item-id^="phone:tel:"]') || document.querySelector('a[href^="tel:"]');
              return {
                siteHref: siteEl ? siteEl.href : '',
                phoneRaw: phoneBtn ? (phoneBtn.getAttribute('data-item-id') || phoneBtn.getAttribute('href') || phoneBtn.innerText || '') : ''
              };
            });
            if (det.siteHref) item.rawSite = det.siteHref;
            if (!item.phone && det.phoneRaw) {
              let digits = det.phoneRaw.replace(/\D/g, '');
              if (digits.startsWith('55') && digits.length >= 12) digits = digits.substring(2);
              if (digits.startsWith('0') && digits.length >= 11) digits = digits.substring(1);
              if (digits.length === 10 || digits.length === 11) item.phone = `55${digits}`;
            }
          } catch {}
        }
        await dp.close().catch(() => {});
      };
      await Promise.all(Array.from({ length: concurrency }, () => detailWorker()));
    }

    await browser.close().catch(() => {});
    browser = null;

    // Classifica candidatos com link direto para Instagram vs site/Linktree para descobrir o @oficial público
    const websiteCandidates = [];

    for (const place of rawPlaces) {
      if (discovered.length >= limit) break;
      if (!place.rawSite) continue;

      let cleanUrl = place.rawSite;
      // Desembrulha redirecionamento google.com/url?q=... se presente
      try {
        const parsed = new URL(cleanUrl);
        if (parsed.hostname.includes('google.') && parsed.searchParams.get('q')) {
          cleanUrl = parsed.searchParams.get('q');
        }
      } catch {}

      const lower = cleanUrl.toLowerCase();
      if (lower.includes('instagram.com/')) {
        const username = normalizeUsername(cleanUrl);
        if (username && !NON_BUSINESS_IG_HANDLES.has(username) && !seenHandles.has(username)) {
          seenHandles.add(username);
          const isMobile = place.phone && place.phone.length === 13 && place.phone[4] === '9';
          discovered.push({
            username,
            name: place.name,
            bio: `Perfil comercial público vinculado ao estabelecimento ${place.name} (${niche} em ${locationStr}). Não possui site próprio cadastrado — utiliza apenas o Instagram como vitrine principal.`,
            website: '',
            verifiedWhatsapp: isMobile ? place.phone : '',
            verifiedPhone: place.phone || '',
            verifiedPhoneSource: place.phone ? 'google_business_publico' : '',
            verifiedSite: '',
            verifiedSiteSource: '',
            discoveryProvider: 'google_business_instagram_publico',
            discoveryConfidence: 'alta'
          });
        }
      } else if (!lower.includes('facebook.com/') && !lower.includes('wa.me/') && !lower.includes('whatsapp.com/')) {
        websiteCandidates.push({ ...place, cleanUrl });
      }
    }

    // Se ainda faltam perfis para atingir o limite, verifica páginas públicas / Linktrees das empresas em lotes paralelos
    if (discovered.length < limit && websiteCandidates.length > 0) {
      const toInspect = websiteCandidates.slice(0, Math.min(websiteCandidates.length, (limit - discovered.length) * 3));
      const batchSize = 6;
      for (let i = 0; i < toInspect.length && discovered.length < limit; i += batchSize) {
        const chunk = toInspect.slice(i, i + batchSize);
        const inspected = await Promise.all(chunk.map(async (cand) => {
          const social = await inspectPublicWebPageForSocials(cand.cleanUrl);
          return social ? { cand, social } : null;
        }));
        for (const entry of inspected) {
          if (!entry || discovered.length >= limit) continue;
          const { cand, social } = entry;
          if (seenHandles.has(social.username)) continue;
          seenHandles.add(social.username);

          const effectiveSiteUrl = social.finalUrl || sanitizePublicSiteUrl(cand.cleanUrl);
          const isMobile = cand.phone && cand.phone.length === 13 && cand.phone[4] === '9';
          const isAgg = LINK_AGGREGATORS.some(a => effectiveSiteUrl.toLowerCase().includes(a));
          discovered.push({
            username: social.username,
            name: cand.name,
            bio: social.snippet || `Perfil comercial oficial encontrado na página pública de ${cand.name} (${niche} em ${locationStr}).`,
            website: effectiveSiteUrl,
            verifiedWhatsapp: social.waPhone || (isMobile ? cand.phone : ''),
            verifiedPhone: cand.phone || social.waPhone || '',
            verifiedPhoneSource: social.waPhone ? 'link_publico_wa_me' : (cand.phone ? 'google_business_publico' : ''),
            verifiedEmail: social.email || '',
            verifiedEmailSource: social.email ? 'site_oficial_empresa' : '',
            verifiedSite: effectiveSiteUrl,
            verifiedSiteSource: isAgg ? 'agregador_links_publico' : 'site_oficial_empresa',
            discoveryProvider: isAgg ? 'agregador_links_publico' : 'site_comercial_publico',
            discoveryConfidence: 'alta'
          });
        }
      }
    }
  } catch (err) {
    logger?.warn?.('InstagramScanner', `Diretório comercial público falhou: ${err.message}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }

  return discovered;
}

export function createInstagramScannerRouter(deps) {
  const router = express.Router();
  const {
    checkTrialActive,
    getUserConfig,
    getDbLeads,
    saveLeads,
    saveUsers,
    addHistoryRecord,
    createAiCompletion,
    logger
  } = deps;

  // 1. Status dos provedores autorizados configurados para o usuário
  router.get('/providers', checkTrialActive, (req, res) => {
    try {
      const config = getUserConfig(req.user.id);
      const hasMetaGraph = Boolean((config.instagramGraphToken || process.env.INSTAGRAM_GRAPH_TOKEN) && (config.instagramBusinessAccountId || process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID));
      const hasSerper = Boolean(config.serperApiKey || process.env.SERPER_API_KEY);
      const hasGoogleCse = Boolean((config.googleCseApiKey || process.env.GOOGLE_CSE_API_KEY) && (config.googleCseCx || process.env.GOOGLE_CSE_CX));
      const hasSerpApi = Boolean(config.serpapiKey || process.env.SERPAPI_KEY);

      res.json({
        success: true,
        providers: {
          metaGraphApi: hasMetaGraph,
          serperApi: hasSerper,
          googleCustomSearch: hasGoogleCse,
          serpApi: hasSerpApi,
          publicSearchFallback: true
        },
        activeDiscoveryProvider: hasSerper
          ? 'Serper.dev (Google Search API)'
          : hasGoogleCse
            ? 'Google Custom Search JSON API'
            : hasSerpApi
              ? 'SerpAPI'
              : 'Descoberta Comercial Pública Multi-Fonte (Ativo — Diretório Comercial + Web Pública)'
      });
    } catch (err) {
      logger.error('InstagramScanner', 'Erro ao consultar provedores', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro interno ao consultar provedores do Instagram Scanner.' });
    }
  });

  // 2. Busca de perfis comerciais públicos por nicho + cidade + estado
  router.post('/search', checkTrialActive, async (req, res) => {
    try {
      const userId = req.user.id;
      if (req.dbUser && req.dbUser.plan) {
        if (req.dbUser.plan.usage.scrapesToday >= req.dbUser.plan.limits.maxScrapesPerDay) {
          return res.status(403).json({
            error: `Limite de ${req.dbUser.plan.limits.maxScrapesPerDay} buscas por dia atingido.`,
            code: 'LIMIT_SCRAPES'
          });
        }
      }

      const { niche = '', city = '', state = '', limit = 15 } = req.body || {};
      const cleanNiche = String(niche).trim();
      const cleanCity = String(city).trim();
      const cleanState = String(state).trim();
      const maxProfiles = Math.min(Math.max(parseInt(limit, 10) || 15, 1), 50);

      if (!cleanNiche || !cleanCity) {
        return res.status(400).json({ error: 'Informe pelo menos o Nicho e a Cidade para buscar perfis públicos.' });
      }

      const config = getUserConfig(userId);
      const serperKey = config.serperApiKey || process.env.SERPER_API_KEY || '';
      const googleCseKey = config.googleCseApiKey || process.env.GOOGLE_CSE_API_KEY || '';
      const googleCseCx = config.googleCseCx || process.env.GOOGLE_CSE_CX || '';
      const serpApiKey = config.serpapiKey || process.env.SERPAPI_KEY || '';
      const igGraphToken = config.instagramGraphToken || process.env.INSTAGRAM_GRAPH_TOKEN || '';
      const igBusinessId = config.instagramBusinessAccountId || process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || '';

      const locationTerms = [cleanCity, cleanState].filter(Boolean).join(' ');
      const searchQuery = `site:instagram.com "${cleanNiche}" "${cleanCity}"${cleanState ? ` "${cleanState}"` : ''} -inurl:/p/ -inurl:/reel/ -inurl:/explore/`;

      let rawResults = [];
      let directCandidates = [];
      let providerUsed = '';
      let providerConfidence = 'media';

      if (serperKey) {
        providerUsed = 'serper_google_api';
        providerConfidence = 'alta';
        rawResults = await searchViaSerper(searchQuery, maxProfiles, serperKey);
      } else if (googleCseKey && googleCseCx) {
        providerUsed = 'google_custom_search_api';
        providerConfidence = 'alta';
        rawResults = await searchViaGoogleCse(searchQuery, maxProfiles, googleCseKey, googleCseCx);
      } else if (serpApiKey) {
        providerUsed = 'serpapi_google';
        providerConfidence = 'alta';
        rawResults = await searchViaSerpApi(searchQuery, maxProfiles, serpApiKey);
      } else {
        providerUsed = 'descoberta_comercial_publica';
        providerConfidence = 'alta';
        const [dirCandidates, bingCandidates] = await Promise.all([
          discoverViaPublicBusinessDirectory(cleanNiche, cleanCity, cleanState, maxProfiles, logger),
          searchViaBingPublicWeb(cleanNiche, cleanCity, cleanState, maxProfiles)
        ]);
        directCandidates = [...dirCandidates, ...bingCandidates];
      }

      // Deduplica por @usuario e filtra apenas perfis públicos válidos (não posts/reels)
      const seenUsernames = new Set();
      const extracted = [];

      // 1) Processa resultados vindos de APIs de busca (Serper / Google CSE / SerpAPI)
      for (const item of rawResults) {
        if (!item.link || !/instagram\.com\//i.test(item.link)) continue;
        const username = normalizeUsername(item.link);
        if (!username || NON_BUSINESS_IG_HANDLES.has(username) || seenUsernames.has(username)) continue;
        seenUsernames.add(username);

        let graphData = null;
        if (igGraphToken && igBusinessId) {
          try {
            graphData = await fetchMetaBusinessDiscovery(username, igGraphToken, igBusinessId);
          } catch {}
        }

        const profile = buildProfileObject({
          username,
          name: graphData?.name || item.title,
          bio: graphData?.biography || item.snippet,
          website: graphData?.website || '',
          followersCount: graphData?.followers_count || 0,
          mediaCount: graphData?.media_count || 0,
          profilePictureUrl: graphData?.profile_picture_url || null,
          niche: cleanNiche,
          city: cleanCity,
          state: cleanState,
          discoveryProvider: graphData ? `${providerUsed}+meta_graph_api` : providerUsed,
          discoveryConfidence: graphData ? 'alta' : providerConfidence
        });

        extracted.push(profile);
        if (extracted.length >= maxProfiles) break;
      }

      // 2) Processa candidatos descobertos via Diretório Comercial Público + Sites Oficiais + Web Pública
      if (directCandidates.length > 0 && extracted.length < maxProfiles) {
        const uniqueDirect = [];
        for (const cand of directCandidates) {
          const username = normalizeUsername(cand.username);
          if (!username || NON_BUSINESS_IG_HANDLES.has(username) || seenUsernames.has(username)) continue;
          seenUsernames.add(username);
          uniqueDirect.push({ ...cand, username });
          if (uniqueDirect.length >= maxProfiles - extracted.length) break;
        }

        // Enriquecimento opcional leve (Graph API oficial se configurada, ou metadados públicos OpenGraph)
        const enrichedDirect = await Promise.all(uniqueDirect.map(async (cand) => {
          let graphData = null;
          if (igGraphToken && igBusinessId) {
            try {
              graphData = await fetchMetaBusinessDiscovery(cand.username, igGraphToken, igBusinessId);
            } catch {}
          }
          let ogData = null;
          if (!graphData) {
            ogData = await fetchPublicInstagramOpenGraph(cand.username);
          }

          return buildProfileObject({
            username: cand.username,
            name: graphData?.name || cand.name || ogData?.title || `@${cand.username}`,
            bio: graphData?.biography || ogData?.bio || cand.bio || '',
            website: graphData?.website || cand.website || '',
            followersCount: graphData?.followers_count || ogData?.followersCount || 0,
            mediaCount: graphData?.media_count || ogData?.mediaCount || 0,
            profilePictureUrl: graphData?.profile_picture_url || null,
            niche: cleanNiche,
            city: cleanCity,
            state: cleanState,
            discoveryProvider: graphData ? `${cand.discoveryProvider}+meta_graph_api` : cand.discoveryProvider,
            discoveryConfidence: graphData ? 'alta' : (cand.discoveryConfidence || 'alta'),
            verifiedWhatsapp: cand.verifiedWhatsapp || '',
            verifiedPhone: cand.verifiedPhone || '',
            verifiedPhoneSource: cand.verifiedPhoneSource || '',
            verifiedEmail: cand.verifiedEmail || '',
            verifiedEmailSource: cand.verifiedEmailSource || '',
            verifiedSite: cand.verifiedSite || '',
            verifiedSiteSource: cand.verifiedSiteSource || ''
          });
        }));

        extracted.push(...enrichedDirect);
      }

      // Contabiliza uso no plano apenas se executou a busca
      if (req.dbUser && req.dbUser.plan) {
        req.dbUser.plan.usage.scrapesToday++;
        saveUsers();
      }

      if (typeof addHistoryRecord === 'function') {
        addHistoryRecord({
          userId,
          name: `Instagram: ${cleanNiche} em ${locationTerms}`,
          leadsCount: extracted.length,
          approvedCount: extracted.filter(p => p.whatsapp !== 'não informado' || p.telefone !== 'não informado').length,
          source: 'instagram'
        });
      }

      res.json({
        success: true,
        provider: providerUsed,
        metaGraphEnriched: Boolean(igGraphToken && igBusinessId),
        query: searchQuery,
        count: extracted.length,
        data: extracted,
        notice: extracted.length === 0
          ? 'Nenhum perfil público retornado pelo índice atual. Configure Google Custom Search API, Serper.dev ou Meta Instagram Graph API em Configurações para buscas em maior escala, ou audite perfis diretamente pelo @usuário.'
          : undefined
      });
    } catch (err) {
      logger.error('InstagramScanner', 'Erro na busca de perfis do Instagram', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Não foi possível concluir a busca no Instagram Scanner: ' + err.message });
    }
  });

  // 3. Auditoria direta de um ou mais @usuários públicos (Graph API autorizada ou metadados públicos)
  router.post('/audit-username', checkTrialActive, async (req, res) => {
    try {
      const userId = req.user.id;
      const { usernames = [], niche = 'serviços', city = '', state = '', bioOverride = '', websiteOverride = '' } = req.body || {};
      const list = Array.isArray(usernames) ? usernames : String(usernames || '').split(/[\s,;]+/);
      const cleanList = Array.from(new Set(list.map(normalizeUsername).filter(Boolean))).slice(0, 20);

      if (cleanList.length === 0) {
        return res.status(400).json({ error: 'Informe pelo menos um @usuário válido do Instagram.' });
      }

      const config = getUserConfig(userId);
      const igGraphToken = config.instagramGraphToken || process.env.INSTAGRAM_GRAPH_TOKEN || '';
      const igBusinessId = config.instagramBusinessAccountId || process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || '';

      const results = [];
      for (const username of cleanList) {
        let graphData = null;
        if (igGraphToken && igBusinessId) {
          try {
            graphData = await fetchMetaBusinessDiscovery(username, igGraphToken, igBusinessId);
          } catch {}
        }

        let publicTitle = '';
        let publicBio = bioOverride || '';
        if (!graphData) {
          // Consulta apenas metadados públicos abertos (OpenGraph/title público), sem coletar dados privados
          try {
            const oRes = await fetch(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
              headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; LeadScannerPublicAudit/1.0)',
                'Accept': 'text/html'
              },
              signal: AbortSignal.timeout(7000)
            });
            if (oRes.ok) {
              const html = await oRes.text();
              const ogTitle = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
              const ogDesc = html.match(/<meta[^>]+(?:property="og:description"|name="description")[^>]+content="([^"]+)"/i);
              if (ogTitle && ogTitle[1]) publicTitle = ogTitle[1];
              if (ogDesc && ogDesc[1] && !publicBio) publicBio = ogDesc[1];
            }
          } catch {}
        }

        const profile = buildProfileObject({
          username,
          name: graphData?.name || publicTitle || `@${username}`,
          bio: graphData?.biography || publicBio,
          website: graphData?.website || websiteOverride || '',
          followersCount: graphData?.followers_count || 0,
          mediaCount: graphData?.media_count || 0,
          profilePictureUrl: graphData?.profile_picture_url || null,
          niche: String(niche || 'serviços').trim(),
          city: String(city || '').trim(),
          state: String(state || '').trim(),
          discoveryProvider: graphData ? 'meta_graph_api_oficial' : 'auditoria_perfil_publico',
          discoveryConfidence: graphData ? 'alta' : (publicBio || publicTitle ? 'media' : 'baixa')
        });

        results.push(profile);
      }

      res.json({ success: true, count: results.length, data: results });
    } catch (err) {
      logger.error('InstagramScanner', 'Erro ao auditar @usuário público', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Falha ao auditar perfil público: ' + err.message });
    }
  });

  // 4. Análise Comercial com ALPHA VORTEX (sem duplicar motor de IA)
  router.post('/analyze', checkTrialActive, async (req, res) => {
    try {
      const { profile } = req.body || {};
      if (!profile || !profile.username) {
        return res.status(400).json({ error: 'Perfil do Instagram não fornecido para análise.' });
      }
      const analysis = await generateInstagramCommercialAnalysis(req.user.id, profile, {
        createAiCompletion,
        logger
      });
      res.json({ success: true, analysis });
    } catch (err) {
      logger.error('InstagramScanner', 'Erro na análise comercial ALPHA VORTEX', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao analisar perfil com IA.' });
    }
  });

  // 5. Importar perfis selecionados para o CRM Centralizado (com deduplicação e multi-tenancy)
  router.post('/import', checkTrialActive, (req, res) => {
    try {
      const userId = req.user.id;
      const { profiles = [] } = req.body || {};
      if (!Array.isArray(profiles) || profiles.length === 0) {
        return res.status(400).json({ error: 'Selecione pelo menos um perfil para importar ao CRM.' });
      }

      const dbLeads = getDbLeads();
      if (req.dbUser && req.dbUser.plan) {
        const currentCount = dbLeads.filter(l => l.userId === userId).length;
        if (currentCount >= req.dbUser.plan.limits.maxLeads) {
          return res.status(403).json({
            error: `Limite de ${req.dbUser.plan.limits.maxLeads} leads atingido. Atualize seu plano.`,
            code: 'LIMIT_LEADS'
          });
        }
      }

      const imported = [];
      let duplicatesUpdated = 0;

      for (const p of profiles) {
        const cleanHandle = normalizeUsername(p.username || p.instagramHandle || p.instagram);
        const cleanWa = (p.whatsapp && p.whatsapp !== 'não informado') ? String(p.whatsapp).replace(/\D/g, '') : '';
        const cleanTel = (p.telefone && p.telefone !== 'não informado') ? String(p.telefone).replace(/\D/g, '') : '';
        const cleanName = String(p.nome || (cleanHandle ? `@${cleanHandle}` : 'Empresa Instagram')).trim();
        const cleanCity = String(p.cidade || 'não informado').trim();

        const existingIdx = dbLeads.findIndex(d => {
          if (d.userId && d.userId !== userId && req.user.role !== 'admin') return false;
          const dHandle = normalizeUsername(d.instagramHandle || d.instagram);
          if (cleanHandle && dHandle && dHandle === cleanHandle) return true;
          const dWa = (d.whatsapp && d.whatsapp !== 'não informado') ? String(d.whatsapp).replace(/\D/g, '') : '';
          if (cleanWa && dWa && dWa === cleanWa) return true;
          if (cleanName && d.nome && d.nome.toLowerCase() === cleanName.toLowerCase() && cleanCity !== 'não informado' && (d.cidade || '').toLowerCase() === cleanCity.toLowerCase()) {
            return true;
          }
          return false;
        });

        const crmPayload = {
          nome: cleanName,
          nicho: p.nicho || 'serviços',
          cidade: cleanCity,
          estado: p.estado || '',
          whatsapp: cleanWa || 'não informado',
          telefone: cleanTel || cleanWa || 'não informado',
          email: (p.email && p.email !== 'não informado') ? p.email : undefined,
          site: p.site || 'não informado',
          hasSite: Boolean(p.hasSite),
          siteType: p.hasSite ? 'WEBSITE' : 'INSTAGRAM',
          siteStatus: p.hasSite ? 'COM_SITE' : 'SEM_SITE',
          instagram: cleanHandle ? `https://www.instagram.com/${cleanHandle}/` : (p.profileUrl || ''),
          instagramHandle: cleanHandle ? `@${cleanHandle}` : '',
          instagramBio: p.bio || '',
          origem: 'instagram',
          canalProspeccao: cleanWa ? 'multicanal' : 'instagram',
          fonteDescoberta: p.fonteDescoberta || 'instagram_scanner',
          confiabilidadeDados: p.confiabilidadeDados || {},
          presencaDigital: p.presencaDigital || '',
          servicosRecomendados: Array.isArray(p.servicosRecomendados) ? p.servicosRecomendados : [],
          score: Number(p.score) || 50,
          coldCallStatus: 'Pendente',
          isInternational: Boolean(p.isInternational)
        };

        if (existingIdx >= 0) {
          const prev = dbLeads[existingIdx];
          dbLeads[existingIdx] = {
            ...prev,
            ...crmPayload,
            // Preserva status comercial, histórico e bloqueios existentes
            id: prev.id,
            userId: prev.userId || userId,
            status: prev.status || 'NOVO',
            whatsapp: (prev.whatsapp && prev.whatsapp !== 'não informado') ? prev.whatsapp : crmPayload.whatsapp,
            telefone: (prev.telefone && prev.telefone !== 'não informado') ? prev.telefone : crmPayload.telefone,
            doNotContact: Boolean(prev.doNotContact),
            lastInteraction: new Date().toISOString()
          };
          imported.push(dbLeads[existingIdx]);
          duplicatesUpdated++;
        } else {
          const newLead = {
            id: Math.random().toString(36).substr(2, 9),
            ...crmPayload,
            userId,
            status: 'NOVO',
            doNotContact: false,
            lastInteraction: new Date().toISOString()
          };
          dbLeads.unshift(newLead);
          imported.push(newLead);
        }
      }

      saveLeads();
      res.json({
        success: true,
        importedCount: imported.length - duplicatesUpdated,
        updatedCount: duplicatesUpdated,
        data: imported
      });
    } catch (err) {
      logger.error('InstagramScanner', 'Erro ao importar perfis para o CRM', err, { userId: req.user?.id });
      res.status(500).json({ error: 'Erro ao importar leads do Instagram para o CRM.' });
    }
  });

  return router;
}
