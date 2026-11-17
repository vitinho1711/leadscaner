import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, MessageSquare, Copy, Check, Send, 
  ExternalLink, Mic, Star, MapPin, CheckCircle, RefreshCcw, 
  Flame, ShieldCheck, HelpCircle, ArrowUpRight, Zap,
  Globe, Layout, Bot, Calendar, ArrowRight, Megaphone
} from 'lucide-react';

const OFFER_OPTIONS = [
  {
    id: 'site',
    label: 'Site Profissional & Google',
    shortLabel: '🌐 Site Profissional',
    icon: Globe,
    color: 'purple',
    desc: 'Página moderna no celular com botão direto pro WhatsApp para captar pesquisas do Google.'
  },
  {
    id: 'sistema',
    label: 'Sistema de Gestão & Agenda',
    shortLabel: '💻 Sistema / Agenda',
    icon: Layout,
    color: 'blue',
    desc: 'Painel de agendamento online, controle de clientes, ordens de serviço e histórico sem papelada.'
  },
  {
    id: 'automacao',
    label: 'Automação WhatsApp & IA 24h',
    shortLabel: '🤖 Automação IA 24h',
    icon: Bot,
    color: 'emerald',
    desc: 'Atendente inteligente que responde em 3 segundos 24h por dia, tira dúvidas e agenda no piloto automático.'
  }
];

export default function LeadOutreachModal({ lead, onClose, onLeadUpdated }) {
  const [offerType, setOfferType] = useState((lead?.tipoOferta || 'site').toLowerCase());
  const [approaches, setApproaches] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);
  const [customText, setCustomText] = useState('');
  const [activeTab, setActiveTab] = useState('abertura'); // 'abertura' | 'funil_reuniao'
  const [isSavingToCampaign, setIsSavingToCampaign] = useState(false);
  const [campaignSuccess, setCampaignSuccess] = useState(false);

  const cleanPhone = lead?.whatsapp ? lead.whatsapp.replace(/\D/g, '') : '';
  const formattedPhone = cleanPhone.startsWith('55') ? cleanPhone : (cleanPhone ? `55${cleanPhone}` : '');

  const fetchApproaches = async (targetOffer = offerType) => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/ai/generate-lead-approaches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ lead: { ...lead, tipoOferta: targetOffer }, offerType: targetOffer })
      });
      const data = await res.json();
      if (data.approaches && data.approaches.length > 0) {
        setApproaches(data.approaches);
        setSelectedIdx(0);
        setCustomText(data.approaches[0].text);
      }
    } catch (e) {
      console.error('Erro ao gerar abordagens:', e);
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (lead) {
      const initialOffer = (lead.tipoOferta || 'site').toLowerCase();
      setOfferType(initialOffer);
      fetchApproaches(initialOffer);
    }
  }, [lead]);

  const handleSelectOffer = async (newOffer) => {
    setOfferType(newOffer);
    fetchApproaches(newOffer);
    if (lead?.id) {
      try {
        const token = localStorage.getItem('sdr_jwt_token');
        const res = await fetch(`/api/leads/${lead.id}/offer`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ tipoOferta: newOffer })
        });
        if (res.ok && onLeadUpdated) {
          const data = await res.json();
          if (data.lead) onLeadUpdated(data.lead);
        }
      } catch (e) {
        console.error('Erro ao salvar tipo de oferta:', e);
      }
    }
  };

  const handleCopy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const handleOpenWhatsApp = (text) => {
    if (!formattedPhone) {
      alert('Este lead não possui número de WhatsApp informado.');
      return;
    }
    const encoded = encodeURIComponent(text);
    window.open(`https://wa.me/${formattedPhone}?text=${encoded}`, '_blank');
  };

  const handleSendToCampaign = async (textToUse) => {
    setIsSavingToCampaign(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      let templateText = textToUse || customText;
      const compName = lead?.nome || '';
      const cName = (lead?.nome || '').trim().split(' ')[0];
      const city = lead?.cidade || '';
      const niche = lead?.nicho || '';

      if (compName && compName.length > 2) {
        const regexNome = new RegExp(compName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexNome, '{empresa}');
      }
      if (cName && cName.length > 2 && cName !== 'Amigo') {
        const regexClient = new RegExp(cName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexClient, '{nome}');
      }
      if (city && city.length > 2) {
        const regexCidade = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexCidade, '{cidade}');
      }
      if (niche && niche.length > 2) {
        const regexNicho = new RegExp(niche.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        templateText = templateText.replace(regexNicho, '{nicho}');
      }

      if (!templateText.includes('{Oi|Olá|Opa}') && !templateText.includes('{Olá|Oi}')) {
        templateText = templateText.replace(/^(Olá|Oi|Opa),?/i, '{Oi|Olá|Opa}');
      }

      const activeOpt = OFFER_OPTIONS.find(o => o.id === offerType);
      const res = await fetch('/api/whatsapp/templates/add-from-outreach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          name: `[${activeOpt?.shortLabel || '4C'}] ${currentApproach?.title || 'Abordagem'} - ${compName || 'Lead'}`,
          content: templateText,
          offerType: offerType,
          badge: currentApproach?.badge || '4C'
        })
      });

      const data = await res.json();
      if (data.success) {
        setCampaignSuccess(true);
        setTimeout(() => setCampaignSuccess(false), 5000);
      } else {
        alert('Erro ao salvar template: ' + (data.error || 'Tente novamente'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro de conexão com o servidor.');
    }
    setIsSavingToCampaign(false);
  };

  const currentApproach = approaches[selectedIdx] || null;
  const companyName = lead?.nome || 'sua empresa';
  const clientName = (lead?.contato || lead?.nome || 'Amigo').trim().split(' ')[0];
  const niche = lead?.nicho || 'seu segmento';
  const previewLink = lead?.id ? `${window.location.origin}/preview/${lead.id}` : '[Link da Demonstração]';

  // Etapas de condução até a Reunião de 15 Minutos adaptadas para a Oferta escolhida
  const funnelSteps = [
    {
      step: 'Etapa 1',
      title: 'Cliente Autorizou ("Pode mandar" / "Quero ver")',
      badge: 'Envio da Prévia + Pergunta Diagnóstica',
      desc: 'Envie a demonstração imediatamente e faça uma pergunta simples sobre o cenário atual para manter a conversa viva.',
      script: offerType === 'sistema'
        ? `Perfeito, ${clientName}! 😊 Preparamos essa demonstração do painel de gestão e agendamento pensando exatamente na rotina da ${companyName}:\n\n${previewLink}\n\nDá uma olhadinha rápida no celular! Hoje vocês ainda controlam os horários e clientes manualmente no WhatsApp/planilha ou já usam algum sistema?`
        : offerType === 'automacao'
        ? `Perfeito, ${clientName}! 😊 Configuramos essa demonstração do Atendente Inteligente 24h pensando no atendimento da ${companyName}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto! Hoje vocês costumam receber muitas mensagens de clientes fora do horário comercial ou na correria do dia?`
        : `Perfeito, ${clientName}! 😊 Preparamos essa demonstração visual pensando exatamente na ${companyName} e no segmento de ${niche}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto no celular e me fala sinceramente o que achou! Hoje a maioria dos clientes de vocês chega por indicação ou pelo Google?`
    },
    {
      step: 'Etapa 2',
      title: 'Convite para Reunião de 15 Minutos (Alternativa Dupla)',
      badge: 'Momento Crucial • Fechamento de Agenda',
      desc: 'Assim que o cliente responder ou elogiar, convide para uma chamada rápida de 15 minutos oferecendo 2 opções de horário.',
      script: `${clientName}, que ótimo que fez sentido! Com base nisso que você me contou, o nosso especialista técnico consegue entrar em uma chamada rápida de 15 minutos com você pelo WhatsApp ou Google Meet para compartilhar a tela, mostrar como essa solução funcionaria na prática na ${companyName} e te passar os valores certinhos.\n\nAmanhã às 14h ou às 16h30 fica melhor para você?`
    },
    {
      step: 'Etapa 3',
      title: 'Confirmação da Reunião & Transbordo ([HANDOFF])',
      badge: 'Reunião Confirmada',
      desc: 'Quando o cliente escolher o horário, confirme imediatamente e gere o compromisso para garantir o comparecimento (Show Rate).',
      script: `Perfeito, ${clientName}! Ficou agendado então para amanhã nesse horário. Já deixei reservado na agenda do nosso especialista para te chamar aqui no WhatsApp com o link da sala.\n\nLeva apenas 15 minutinhos e vai ser bem produtivo para a ${companyName}. Até amanhã!`
    }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-[#121218] border border-white/10 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-white/10 bg-gradient-to-r from-purple-900/30 via-black to-blue-900/20 flex items-start justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs font-bold flex items-center gap-1">
                <Sparkles size={12} className="text-amber-400" /> Estúdio de Abordagens IA
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                Framework 4C → Reunião 15 Min
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-extrabold text-white flex items-center gap-2">
              {lead?.nome || 'Lead Selecionado'}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
              <span className="flex items-center gap-1 text-gray-300">
                <MapPin size={12} className="text-purple-400" /> {lead?.cidade || 'Cidade não inf.'}
              </span>
              <span>•</span>
              <span className="text-gray-300">Nicho: <strong>{lead?.nicho || 'Geral'}</strong></span>
              {(lead?.avaliacao || lead?.nota) && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-amber-400 font-semibold">
                    <Star size={12} className="fill-amber-400" /> {lead.avaliacao || `${lead.nota} (${lead.reviews || 0} aval.)`}
                  </span>
                </>
              )}
              {lead?.whatsapp && (
                <>
                  <span>•</span>
                  <span className="text-emerald-400 font-mono font-bold">
                    WhatsApp: {lead.whatsapp}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchApproaches(offerType)}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 border border-white/10 text-gray-300 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
              title="Gerar novas variações com IA"
            >
              <RefreshCcw size={13} className={isLoading ? 'animate-spin text-purple-400' : ''} />
              Regerar IA
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
          
          {/* STEP 1: SELETOR DE OFERTA COMERCIAL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                <Zap size={13} className="text-amber-400" /> 1. O que você quer vender para este cliente?
              </label>
              <span className="text-[11px] text-gray-400">A IA adapta a abordagem e o bot para a oferta escolhida</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {OFFER_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected = offerType === opt.id;
                const activeStyles = {
                  purple: 'bg-purple-600/25 border-purple-500 text-white shadow-lg shadow-purple-900/20',
                  blue: 'bg-blue-600/25 border-blue-500 text-white shadow-lg shadow-blue-900/20',
                  emerald: 'bg-emerald-600/25 border-emerald-500 text-white shadow-lg shadow-emerald-900/20'
                }[opt.color];

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOffer(opt.id)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? activeStyles
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-extrabold flex items-center gap-1.5 text-white">
                        <Icon size={14} className={isSelected ? 'text-amber-300' : 'text-gray-400'} />
                        {opt.label}
                      </span>
                      {isSelected && (
                        <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-white/20 text-white">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-300/90 leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SUB-TABS: ABERTURA 4C vs FUNIL REUNIÃO 15 MIN */}
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('abertura')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'abertura'
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                  : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <MessageSquare size={14} /> 1º Contato: Abordagens 4C (Quebra-Gelo)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('funil_reuniao')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'funil_reuniao'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
              }`}
            >
              <Calendar size={14} /> Condução: Levar até a Reunião de 15 Min
            </button>
          </div>

          {activeTab === 'abertura' ? (
            isLoading ? (
              <div className="py-16 flex flex-col items-center justify-center text-center space-y-3">
                <RefreshCcw size={36} className="text-purple-400 animate-spin" />
                <p className="text-white font-bold text-base">Gerando 4 abordagens no Framework 4C...</p>
                <p className="text-xs text-gray-400 max-w-md">
                  Personalizando Contexto, Interesse, Conexão e CTA de <strong>{OFFER_OPTIONS.find(o => o.id === offerType)?.label}</strong> para {lead?.nome}.
                </p>
              </div>
            ) : (
              <>
                {/* Selector Tabs */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  {approaches.map((app, idx) => {
                    const isSelected = selectedIdx === idx;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedIdx(idx);
                          setCustomText(app.text);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all duration-200 relative overflow-hidden ${
                          isSelected 
                            ? 'bg-gradient-to-br from-purple-600/30 to-blue-600/20 border-purple-500/50 shadow-lg shadow-purple-900/20'
                            : 'bg-white/5 border-white/5 hover:border-white/10 hover:bg-white/10'
                        }`}
                      >
                        <span className={`text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md inline-block mb-1.5 ${
                          isSelected ? 'bg-purple-500/30 text-purple-200 border border-purple-400/30' : 'bg-white/10 text-gray-400'
                        }`}>
                          {app.badge}
                        </span>
                        <p className="text-xs font-bold text-white truncate">{app.title}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5 truncate">{app.tag}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Active Approach Display */}
                {currentApproach && (
                  <div className="space-y-4">
                    {/* Angle Explanation */}
                    <div className="bg-white/5 border border-white/5 rounded-xl p-3 text-xs flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <Zap size={15} className="text-amber-400 shrink-0" />
                        <span className="text-gray-300">
                          <strong>Estratégia 4C deste ângulo:</strong> {currentApproach.angle}
                        </span>
                      </div>
                      <span className="text-purple-400 font-bold shrink-0">
                        {OFFER_OPTIONS.find(o => o.id === offerType)?.shortLabel}
                      </span>
                    </div>

                    {/* Editable Message Box */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <label className="font-bold text-gray-300 flex items-center gap-1.5">
                          <MessageSquare size={14} className="text-purple-400" /> Mensagem Pronta para Envio:
                        </label>
                        <span className="text-[11px] text-gray-500">
                          {customText.length} caracteres • {customText.split('\n').filter(Boolean).length} parágrafos
                        </span>
                      </div>

                      <textarea
                        value={customText}
                        onChange={(e) => setCustomText(e.target.value)}
                        rows={6}
                        className="w-full bg-black/60 border border-white/10 rounded-xl p-4 font-mono text-sm text-gray-200 focus:border-purple-500 focus:outline-none leading-relaxed resize-y selection:bg-purple-600/40"
                      />
                    </div>

                    {/* Audio Script Card (If applicable) */}
                    {currentApproach.audioScript && (
                      <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 rounded-xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                            <Mic size={14} className="text-amber-400" /> Roteiro para Gravar em Áudio (20 a 25 segundos)
                          </span>
                          <button
                            onClick={() => handleCopy(currentApproach.audioScript, 'audio_script')}
                            className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                          >
                            {copiedKey === 'audio_script' ? <Check size={12} /> : <Copy size={12} />}
                            {copiedKey === 'audio_script' ? 'Copiado!' : 'Copiar Roteiro'}
                          </button>
                        </div>
                        <p className="text-xs text-gray-300 italic leading-relaxed">
                          "{currentApproach.audioScript}"
                        </p>
                      </div>
                    )}

                    {/* Audit Quality Checklist 4C */}
                    <div className="bg-[#0e0e14] border border-white/5 rounded-xl p-3.5">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                        Estrutura Obrigatória 4C Validada:
                      </p>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle size={13} />
                          <span>1. Contexto Real</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle size={13} />
                          <span>2. Interesse & Oferta</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle size={13} />
                          <span>3. Conexão de Valor</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-emerald-400">
                          <CheckCircle size={13} />
                          <span>4. CTA Micro-Ação</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )
          ) : (
            /* ABA 2: FUNIL DE CONDUÇÃO ATÉ A REUNIÃO DE 15 MINUTOS */
            <div className="space-y-4">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-xs text-gray-300 leading-relaxed">
                <strong className="text-emerald-400 block mb-1">🎯 Como Conduzir o Cliente até a Reunião de 15 Minutos:</strong>
                Quando o cliente responder à primeira mensagem, o Agente IA no WhatsApp já conduzirá essas etapas automaticamente. Se você estiver atendendo manualmente, basta copiar e enviar as mensagens abaixo:
              </div>

              {funnelSteps.map((st, i) => (
                <div key={i} className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-xs">
                        {st.step}
                      </span>
                      <h4 className="text-sm font-bold text-white">{st.title}</h4>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-white/5 text-gray-400 border border-white/10">
                      {st.badge}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400">{st.desc}</p>
                  <div className="bg-black/50 border border-white/10 rounded-xl p-3.5 font-mono text-xs text-gray-200 whitespace-pre-wrap leading-relaxed">
                    {st.script}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(st.script, `funnel_${i}`)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition-all"
                    >
                      {copiedKey === `funnel_${i}` ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                      {copiedKey === `funnel_${i}` ? 'Copiado!' : 'Copiar Resposta'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenWhatsApp(st.script)}
                      disabled={!formattedPhone}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-all disabled:opacity-40"
                    >
                      <Send size={13} /> Enviar no WhatsApp
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 border-t border-white/10 bg-black/40 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
          >
            Fechar
          </button>

          {activeTab === 'abertura' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleCopy(customText, 'main_text')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  copiedKey === 'main_text'
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                {copiedKey === 'main_text' ? <Check size={14} /> : <Copy size={14} />}
                {copiedKey === 'main_text' ? 'Mensagem Copiada!' : 'Copiar Texto'}
              </button>

              <button
                onClick={() => handleSendToCampaign(customText)}
                disabled={isSavingToCampaign}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  campaignSuccess
                    ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-purple-600/25'
                }`}
                title="Salvar esta abordagem nos modelos das Campanhas Automáticas"
              >
                {isSavingToCampaign ? (
                  <RefreshCcw size={14} className="animate-spin" />
                ) : campaignSuccess ? (
                  <Check size={14} />
                ) : (
                  <Megaphone size={14} />
                )}
                {campaignSuccess ? 'Salvo na Campanha!' : 'Usar em Campanhas'}
              </button>

              <button
                onClick={() => handleOpenWhatsApp(customText)}
                disabled={!formattedPhone}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.02]"
              >
                <img src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" alt="WA" className="w-3.5 h-3.5" />
                Abrir WhatsApp
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
