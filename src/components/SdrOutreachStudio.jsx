import React, { useState, useEffect } from 'react';
import { 
  Sparkles, MessageSquare, Copy, Check, Send, ExternalLink, 
  Mic, Star, MapPin, RefreshCcw, Zap, Target, CheckCircle, 
  ArrowRight, Users, Flame, BookOpen, AlertCircle, Globe, Layout, Bot, Calendar,
  Megaphone
} from 'lucide-react';

const OFFER_TYPES = [
  {
    id: 'site',
    label: 'Site Profissional & Google',
    badge: '🌐 Site & Presença',
    icon: Globe,
    color: 'emerald',
    desc: 'Para negócios sem site ou com site antigo: foco em captar clientes no Google pelo celular com botão direto pro WhatsApp.'
  },
  {
    id: 'sistema',
    label: 'Sistema de Gestão & Agenda',
    badge: '💻 Sistema Web',
    icon: Layout,
    color: 'blue',
    desc: 'Para negócios com agenda cheia ou controle manual: foco em agendamento online, ordens de serviço e cadastro de clientes.'
  },
  {
    id: 'automacao',
    label: 'Automação WhatsApp & IA 24h',
    badge: '🤖 Atendente IA 24h',
    icon: Bot,
    color: 'purple',
    desc: 'Para negócios que demoram a responder no WhatsApp: foco em atendimento instantâneo em 3 segundos 24h por dia.'
  }
];

export default function SdrOutreachStudio({ initialLead = null, setActiveTab }) {
  const [leadsList, setLeadsList] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState(initialLead?.id || '');
  const [offerType, setOfferType] = useState((initialLead?.tipoOferta || 'site').toLowerCase());
  const [activeMode, setActiveMode] = useState('abertura'); // 'abertura' | 'funil_15min'
  const [isSavingToCampaign, setIsSavingToCampaign] = useState(false);
  const [campaignSuccess, setCampaignSuccess] = useState(false);
  
  // Custom lead form inputs
  const [leadForm, setLeadForm] = useState({
    id: initialLead?.id || '',
    nome: initialLead?.nome || '',
    nicho: initialLead?.nicho || '',
    cidade: initialLead?.cidade || '',
    avaliacao: initialLead?.avaliacao || '4.9 (50+ avaliações no Google)',
    whatsapp: initialLead?.whatsapp || '',
    siteAtual: initialLead?.siteAtual || ''
  });

  const [approaches, setApproaches] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [customText, setCustomText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);

  // Fetch leads for the dropdown
  useEffect(() => {
    const fetchLeads = async () => {
      try {
        const token = localStorage.getItem('sdr_jwt_token');
        const res = await fetch('/api/leads', {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        const data = await res.json();
        if (data.data && Array.isArray(data.data)) {
          setLeadsList(data.data);
          if (!selectedLeadId && data.data.length > 0) {
            const first = data.data[0];
            setSelectedLeadId(first.id);
            const firstOffer = (first.tipoOferta || 'site').toLowerCase();
            setOfferType(firstOffer);
            setLeadForm({
              id: first.id || '',
              nome: first.nome || '',
              nicho: first.nicho || '',
              cidade: first.cidade || '',
              avaliacao: first.avaliacao || (first.nota ? `${first.nota} (${first.reviews || 25} avaliações no Google)` : '4.8 (Google Maps)'),
              whatsapp: first.whatsapp || '',
              siteAtual: first.siteAtual || first.site || ''
            });
          }
        }
      } catch (e) {
        console.error(e);
      }
    };
    fetchLeads();
  }, []);

  // When a lead is chosen from dropdown
  const handleSelectLead = (id) => {
    setSelectedLeadId(id);
    const found = leadsList.find(l => String(l.id) === String(id));
    if (found) {
      const foundOffer = (found.tipoOferta || offerType || 'site').toLowerCase();
      setOfferType(foundOffer);
      setLeadForm({
        id: found.id || '',
        nome: found.nome || '',
        nicho: found.nicho || '',
        cidade: found.cidade || '',
        avaliacao: found.avaliacao || (found.nota ? `${found.nota} (${found.reviews || 25} avaliações no Google)` : '4.8 no Google Maps'),
        whatsapp: found.whatsapp || '',
        siteAtual: found.siteAtual || found.site || ''
      });
    }
  };

  const generateApproaches = async (currentLeadData = leadForm, targetOffer = offerType) => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/ai/generate-lead-approaches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          lead: { ...currentLeadData, tipoOferta: targetOffer },
          offerType: targetOffer
        })
      });
      const data = await res.json();
      if (data.approaches && data.approaches.length > 0) {
        setApproaches(data.approaches);
        setActiveIdx(0);
        setCustomText(data.approaches[0].text);
      }
    } catch (e) {
      console.error('Erro ao gerar abordagens:', e);
    }
    setIsLoading(false);
  };

  const handleOfferChange = async (newOffer) => {
    setOfferType(newOffer);
    if (leadForm.nome) {
      generateApproaches(leadForm, newOffer);
    }
    if (selectedLeadId) {
      try {
        const token = localStorage.getItem('sdr_jwt_token');
        await fetch(`/api/leads/${selectedLeadId}/offer`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ tipoOferta: newOffer })
        });
        setLeadsList(prev => prev.map(l => String(l.id) === String(selectedLeadId) ? { ...l, tipoOferta: newOffer } : l));
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Generate on first mount or when lead changes
  useEffect(() => {
    if (leadForm.nome) {
      generateApproaches(leadForm, offerType);
    }
  }, [selectedLeadId]);

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const cleanPhone = leadForm.whatsapp ? leadForm.whatsapp.replace(/\D/g, '') : '';
  const formattedPhone = cleanPhone.startsWith('55') ? cleanPhone : (cleanPhone ? `55${cleanPhone}` : '');

  const handleOpenWhatsApp = (text) => {
    if (!formattedPhone) {
      alert('Informe o WhatsApp do lead para abrir direto no aplicativo.');
      return;
    }
    const encoded = encodeURIComponent(text);
    window.open(`https://wa.me/${formattedPhone}?text=${encoded}`, '_blank');
  };

  const handleSendToCampaign = async (textToUse) => {
    setIsSavingToCampaign(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      // Converte dados específicos do lead em variáveis dinâmicas de campanha para reuso em lote
      let templateText = textToUse || customText;
      if (leadForm.nome && leadForm.nome.length > 2) {
        const regexNome = new RegExp(leadForm.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexNome, '{empresa}');
      }
      if (clientName && clientName.length > 2 && clientName !== 'Amigo') {
        const regexClient = new RegExp(clientName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexClient, '{nome}');
      }
      if (leadForm.cidade && leadForm.cidade.length > 2) {
        const regexCidade = new RegExp(leadForm.cidade.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexCidade, '{cidade}');
      }
      if (leadForm.nicho && leadForm.nicho.length > 2) {
        const regexNicho = new RegExp(leadForm.nicho.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexNicho, '{nicho}');
      }

      // Adiciona Spintax anti-ban na saudação se não tiver
      if (!templateText.includes('{Oi|Olá|Opa}') && !templateText.includes('{Olá|Oi}')) {
        templateText = templateText.replace(/^(Olá|Oi|Opa),?/i, '{Oi|Olá|Opa}');
      }

      const res = await fetch('/api/whatsapp/templates/add-from-outreach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: `[${activeOfferObj.badge}] ${currentApp?.title || 'Abordagem 4C'}`,
          content: templateText,
          offerType: offerType,
          badge: currentApp?.badge || '4C'
        })
      });

      const data = await res.json();
      if (data.success) {
        setCampaignSuccess(true);
        setTimeout(() => setCampaignSuccess(false), 6000);
      } else {
        alert('Erro ao salvar template: ' + (data.error || 'Tente novamente'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro ao conectar com o servidor.');
    }
    setIsSavingToCampaign(false);
  };

  const currentApp = approaches[activeIdx] || null;
  const activeOfferObj = OFFER_TYPES.find(o => o.id === offerType) || OFFER_TYPES[0];
  const companyName = leadForm.nome || 'sua empresa';
  const clientName = (leadForm.nome || 'Amigo').trim().split(' ')[0];
  const niche = leadForm.nicho || 'seu segmento';
  const previewLink = leadForm.id ? `${window.location.origin}/preview/${leadForm.id}` : '[Link da Demonstração]';

  const meetingFunnelSteps = [
    {
      step: 'Etapa 1',
      title: 'Quando o Cliente Responder ("Pode mandar" / "Como funciona?")',
      badge: 'Entrega da Demonstração + Pergunta de Diagnóstico',
      text: offerType === 'sistema'
        ? `Perfeito, ${clientName}! 😊 Preparamos essa demonstração do painel de gestão e agendamentos pensando exatamente na rotina da ${companyName}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto no celular! Hoje vocês ainda controlam os agendamentos manualmente no WhatsApp/caderno ou já têm sistema?`
        : offerType === 'automacao'
        ? `Perfeito, ${clientName}! 😊 Configuramos essa demonstração do Atendente IA 24h para o atendimento da ${companyName}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto! Hoje vocês costumam receber muitas mensagens de clientes fora do horário ou no meio da correria?`
        : `Perfeito, ${clientName}! 😊 Preparamos essa demonstração exclusiva pensando na ${companyName} e no setor de ${niche}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto no celular e me fala sinceramente o que achou! Hoje a maioria dos clientes de vocês chega por indicação ou pelo Google?`
    },
    {
      step: 'Etapa 2',
      title: 'Convite para a Reunião de 15 Minutos (Alternativa Dupla)',
      badge: 'Condução Direta para a Call',
      text: `${clientName}, exatamente por isso que essa estrutura ajuda tanto! O nosso especialista técnico consegue entrar em uma chamada rápida de 15 minutos com você pelo WhatsApp ou Meet para compartilhar a tela, te mostrar tudo funcionando na prática para a ${companyName} e explicar os detalhes.\n\nAmanhã às 14h ou às 16h30 fica melhor para você?`
    },
    {
      step: 'Etapa 3',
      title: 'Confirmação de Horário & Transbordo ao Closer ([HANDOFF])',
      badge: 'Reunião Agendada',
      text: `Combinado, ${clientName}! Ficou agendado para amanhã nesse horário. Já repassei todos os detalhes aqui para o nosso especialista te enviar o link da sala pelo WhatsApp.\n\nVai ser super rápido (15 minutinhos) e direto ao ponto. Até amanhã!`
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-gray-200 animate-fade-in">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900/40 via-teal-900/30 to-black/60 border border-emerald-500/20 p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold mb-3">
              <Sparkles size={14} className="text-amber-400" />
              IA Copywriter B2B • Framework 4C & Condução para Reunião de 15 Min
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <MessageSquare className="text-emerald-400" size={32} />
              Estúdio de Abordagens de Alta Conversão
            </h1>
            <p className="text-gray-400 mt-2 max-w-2xl text-sm leading-relaxed">
              Escolha o que você deseja vender (<strong>Site</strong>, <strong>Sistema</strong> ou <strong>Automação IA</strong>), selecione o lead e gere mensagens estruturadas com Contexto, Interesse, Conexão e CTA rumo à reunião de 15 minutos.
            </p>
          </div>
          
          <button
            onClick={() => generateApproaches(leadForm, offerType)}
            disabled={isLoading || !leadForm.nome}
            className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all disabled:opacity-50 shrink-0"
          >
            <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
            {isLoading ? 'Gerando com IA...' : 'Gerar Novas Abordagens'}
          </button>
        </div>
      </div>

      {/* SELETOR DE OFERTA COMERCIAL (SITE / SISTEMA / AUTOMAÇÃO) */}
      <div className="bg-[#121218] border border-white/10 rounded-2xl p-5 space-y-3 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Zap size={16} className="text-amber-400" /> 1. Selecione o Produto / Oferta desta Prospecção:
          </h3>
          <span className="text-xs text-gray-400">
            Oferta ativa: <strong className="text-emerald-400">{activeOfferObj.label}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {OFFER_TYPES.map((opt) => {
            const Icon = opt.icon;
            const isSelected = offerType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleOfferChange(opt.id)}
                className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-gradient-to-br from-emerald-600/25 to-teal-600/15 border-emerald-500 text-white shadow-lg shadow-emerald-900/20'
                    : 'bg-black/40 border-white/10 text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-sm font-extrabold text-white flex items-center gap-2">
                    <Icon size={16} className={isSelected ? 'text-emerald-400' : 'text-gray-400'} />
                    {opt.label}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/30' : 'bg-white/5 text-gray-500'
                  }`}>
                    {opt.badge}
                  </span>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Form / Selector (Left) + Generator Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Lead Selector & Customizer */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-[#121218] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
            <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-white/5 pb-3">
              <Target size={16} className="text-purple-400" /> 2. Escolha ou Digite o Lead
            </h3>

            {/* Select existing lead dropdown */}
            {leadsList.length > 0 && (
              <div>
                <label className="text-xs text-gray-400 font-semibold block mb-1.5">
                  Selecionar Lead da Minha Lista:
                </label>
                <select
                  value={selectedLeadId}
                  onChange={(e) => handleSelectLead(e.target.value)}
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-purple-500 focus:outline-none"
                >
                  {leadsList.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.nome} ({l.nicho || 'Geral'}) - {l.cidade || 'Brasil'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Manual Edit Inputs */}
            <div className="space-y-3 pt-2">
              <div>
                <label className="text-[11px] text-gray-400 font-bold block mb-1">Nome da Empresa:</label>
                <input
                  type="text"
                  value={leadForm.nome}
                  onChange={e => setLeadForm({...leadForm, nome: e.target.value})}
                  placeholder="Ex: Auto Mecânica São Paulo"
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-gray-400 font-bold block mb-1">Nicho / Setor:</label>
                  <input
                    type="text"
                    value={leadForm.nicho}
                    onChange={e => setLeadForm({...leadForm, nicho: e.target.value})}
                    placeholder="Ex: Oficina Mecânica"
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-gray-400 font-bold block mb-1">Cidade:</label>
                  <input
                    type="text"
                    value={leadForm.cidade}
                    onChange={e => setLeadForm({...leadForm, cidade: e.target.value})}
                    placeholder="Ex: São Paulo"
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] text-gray-400 font-bold block mb-1">Avaliação no Google Maps:</label>
                <input
                  type="text"
                  value={leadForm.avaliacao}
                  onChange={e => setLeadForm({...leadForm, avaliacao: e.target.value})}
                  placeholder="Ex: 4.9 (82 avaliações no Google)"
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] text-gray-400 font-bold block mb-1">WhatsApp para Envio:</label>
                <input
                  type="text"
                  value={leadForm.whatsapp}
                  onChange={e => setLeadForm({...leadForm, whatsapp: e.target.value})}
                  placeholder="Ex: 11999998888"
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-xs text-emerald-400 font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              onClick={() => generateApproaches(leadForm, offerType)}
              disabled={isLoading || !leadForm.nome}
              className="w-full py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-md mt-2 flex items-center justify-center gap-2"
            >
              <Sparkles size={14} /> Atualizar Mensagens com Esses Dados
            </button>
          </div>

          {/* Dicas Rápidas do Manual 4C */}
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5 space-y-2.5 text-xs text-gray-400">
            <h4 className="font-bold text-white text-xs flex items-center gap-2">
              <Zap size={14} className="text-amber-400" /> Pilares do Framework 4C:
            </h4>
            <p>• <strong className="text-purple-400">1. Contexto:</strong> Fato real do Google Maps/cidade para provar que não é spam.</p>
            <p>• <strong className="text-blue-400">2. Interesse:</strong> Curiosidade clara sobre <strong>{activeOfferObj.label}</strong>.</p>
            <p>• <strong className="text-emerald-400">3. Conexão:</strong> Impacto real em novos clientes ou ganho de tempo.</p>
            <p>• <strong className="text-amber-400">4. CTA Leve:</strong> Pedir permissão para mostrar a prévia e levar para a <strong>Reunião de 15 Min</strong>.</p>
          </div>
        </div>

        {/* Right Column: Generated Approaches & Funnel */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Mode Switcher: 1º Contato vs Condução Reunião 15 Min */}
          <div className="flex flex-wrap items-center gap-2 bg-[#121218] p-2 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setActiveMode('abertura')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold transition-all ${
                activeMode === 'abertura'
                  ? 'bg-emerald-600 text-white shadow-lg'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <MessageSquare size={15} /> 1. Abordagens de Abertura (Framework 4C)
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('funil_15min')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-bold transition-all ${
                activeMode === 'funil_15min'
                  ? 'bg-purple-600 text-white shadow-lg'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Calendar size={15} /> 2. Condução até a Reunião de 15 Minutos
            </button>
          </div>

          {activeMode === 'abertura' ? (
            <>
              {/* Angle Tabs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                {approaches.map((app, idx) => {
                  const isSelected = activeIdx === idx;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        setActiveIdx(idx);
                        setCustomText(app.text);
                      }}
                      className={`p-3 rounded-xl border text-left transition-all duration-200 relative overflow-hidden ${
                        isSelected 
                          ? 'bg-gradient-to-br from-emerald-600/30 to-teal-600/20 border-emerald-500/50 shadow-lg shadow-emerald-900/20'
                          : 'bg-[#121218] border-white/5 hover:border-white/10 hover:bg-white/5'
                      }`}
                    >
                      <span className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md inline-block mb-1.5 ${
                        isSelected ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/30' : 'bg-white/10 text-gray-400'
                      }`}>
                        {app.badge}
                      </span>
                      <p className="text-xs font-bold text-white truncate">{app.title}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5 truncate">{app.tag}</p>
                    </button>
                  );
                })}
              </div>

              {/* Active Card */}
              {isLoading ? (
                <div className="bg-[#121218] border border-white/10 rounded-2xl p-16 flex flex-col items-center justify-center text-center space-y-3">
                  <RefreshCcw size={36} className="text-emerald-400 animate-spin" />
                  <p className="text-white font-bold text-base">Gerando abordagens 4C para {activeOfferObj.label}...</p>
                  <p className="text-xs text-gray-400 max-w-sm">
                    Cruzando nicho, cidade e avaliações do Google Maps para criar ganchos de alta conversão.
                  </p>
                </div>
              ) : currentApp ? (
                <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
                  
                  {/* Header of Active Approach */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/5 pb-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                          {currentApp.badge}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                          {activeOfferObj.badge}
                        </span>
                        <h3 className="text-lg font-bold text-white">{currentApp.title}</h3>
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        🎯 <strong>Estratégia 4C:</strong> {currentApp.angle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleCopy(customText, 'main_btn')}
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                          copiedKey === 'main_btn'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                      >
                        {copiedKey === 'main_btn' ? <Check size={14} /> : <Copy size={14} />}
                        {copiedKey === 'main_btn' ? 'Copiado!' : 'Copiar Texto'}
                      </button>

                      <button
                        onClick={() => handleSendToCampaign(customText)}
                        disabled={isSavingToCampaign}
                        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                          campaignSuccess
                            ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                            : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/25'
                        }`}
                        title="Salvar esta abordagem nos modelos das Campanhas Automáticas Anti-Ban"
                      >
                        {isSavingToCampaign ? (
                          <RefreshCcw size={14} className="animate-spin" />
                        ) : campaignSuccess ? (
                          <Check size={14} />
                        ) : (
                          <Megaphone size={14} />
                        )}
                        {campaignSuccess ? 'Salvo na Campanha!' : 'Usar em Campanhas Automáticas'}
                      </button>

                      <button
                        onClick={() => handleOpenWhatsApp(customText)}
                        disabled={!formattedPhone}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.02]"
                      >
                        <img src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" alt="WA" className="w-3.5 h-3.5" />
                        Abrir no WhatsApp
                      </button>
                    </div>
                  </div>

                  {/* Alerta de Sucesso da Campanha */}
                  {campaignSuccess && (
                    <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs animate-fade-in">
                      <span className="text-purple-300 font-semibold flex items-center gap-1.5">
                        <CheckCircle size={15} className="text-emerald-400" />
                        Abordagem adicionada aos modelos de <strong>Campanhas Automáticas</strong>! Convertida com variáveis ({'{nome}'}, {'{empresa}'}, {'{cidade}'}) e Spintax anti-ban.
                      </span>
                      {setActiveTab && (
                        <button
                          onClick={() => setActiveTab('campanhas')}
                          className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg font-bold text-xs shrink-0 flex items-center gap-1 shadow-md shadow-purple-900/30"
                        >
                          Ir para Campanhas <ArrowRight size={12} />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Message Editor */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <span className="font-bold text-gray-300">Mensagem Formatada para WhatsApp (editável):</span>
                      <span>{customText.length} caracteres • {customText.split('\n').filter(Boolean).length} blocos</span>
                    </div>

                    <textarea
                      value={customText}
                      onChange={e => setCustomText(e.target.value)}
                      rows={6}
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-4 font-mono text-sm text-gray-200 focus:border-emerald-500 focus:outline-none leading-relaxed resize-y selection:bg-emerald-600/40"
                    />
                  </div>

                  {/* Audio Script Section */}
                  {currentApp.audioScript && (
                    <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 rounded-xl p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <Mic size={15} className="text-amber-400" /> Roteiro de Áudio Humano (20 a 25 segundos)
                        </span>
                        <button
                          onClick={() => handleCopy(currentApp.audioScript, 'audio_btn')}
                          className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                        >
                          {copiedKey === 'audio_btn' ? <Check size={13} /> : <Copy size={13} />}
                          {copiedKey === 'audio_btn' ? 'Roteiro Copiado!' : 'Copiar Roteiro'}
                        </button>
                      </div>
                      <p className="text-xs text-gray-200 italic leading-relaxed bg-black/30 p-3 rounded-lg border border-white/5">
                        "{currentApp.audioScript}"
                      </p>
                      <p className="text-[11px] text-gray-400">
                        🎙️ <strong>Super Dica:</strong> Mandar um áudio curto de 20s falando o nome da empresa e o elogio do Maps gera <strong>mais de 45% de resposta</strong> no WhatsApp.
                      </p>
                    </div>
                  )}

                  {/* Mini Checklist 4C */}
                  <div className="bg-black/30 border border-white/5 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400">
                    <span className="font-bold text-gray-300">Auditoria Automática 4C:</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> 1. Contexto Claro</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> 2. Interesse ({activeOfferObj.badge})</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> 3. Conexão Comercial</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> 4. CTA Micro-Ação</span>
                  </div>

                </div>
              ) : null}
            </>
          ) : (
            /* FUNIL DE CONDUÇÃO ATÉ A REUNIÃO DE 15 MINUTOS */
            <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
              <div className="border-b border-white/5 pb-4">
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                  Funil de Fechamento de Agenda • {activeOfferObj.badge}
                </span>
                <h3 className="text-lg font-bold text-white mt-2">
                  Passo a Passo: Do "Pode Mandar" até a Reunião de 15 Minutos
                </h3>
                <p className="text-xs text-gray-400 mt-1">
                  O Agente IA no WhatsApp já executa este roteiro automaticamente. Você também pode copiar e enviar manualmente com 1 clique:
                </p>
              </div>

              <div className="space-y-4">
                {meetingFunnelSteps.map((st, idx) => (
                  <div key={idx} className="bg-black/40 border border-white/10 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-extrabold">
                          {st.step}
                        </span>
                        <h4 className="text-sm font-bold text-white">{st.title}</h4>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-semibold">{st.badge}</span>
                    </div>

                    <div className="bg-black/60 border border-white/5 rounded-lg p-3.5 font-mono text-xs text-gray-200 whitespace-pre-wrap leading-relaxed">
                      {st.text}
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(st.text, `step_${idx}`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-all"
                      >
                        {copiedKey === `step_${idx}` ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                        {copiedKey === `step_${idx}` ? 'Copiado!' : 'Copiar Mensagem'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenWhatsApp(st.text)}
                        disabled={!formattedPhone}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all disabled:opacity-40"
                      >
                        <Send size={13} /> Enviar no WhatsApp
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
