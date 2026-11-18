import React, { useState, useEffect } from 'react';
import {
  Send, Check, Copy, MessageSquare, Sparkles, RefreshCw, Phone,
  MapPin, Star, ArrowRight, CheckCircle2, Calendar, Globe, Layout,
  Bot, ExternalLink, Search, Filter, Zap, UserCheck, Flame
} from 'lucide-react';

const OFFER_OPTIONS = [
  { id: 'site', label: '🌐 Site Profissional', color: 'purple' },
  { id: 'sistema', label: '💻 Sistema / Agenda', color: 'blue' },
  { id: 'automacao', label: '🤖 Automação IA 24h', color: 'emerald' }
];

const ANGLE_OPTIONS = [
  { id: 'maps', label: '⭐ Elogio às Avaliações (Maior Resposta)' },
  { id: 'curto', label: '⚡ Curta & Direta (2 Linhas)' },
  { id: 'previa', label: '🎨 Demonstração Pronta' }
];

const COLUMNS = [
  { id: 'NOVO', title: '1. Fila para Abordar', badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30', desc: 'Prontos para o 1º contato 4C' },
  { id: 'CHAMADO', title: '2. Abordados', badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30', desc: 'Aguardando retorno / Enviar prévia' },
  { id: 'RESPONDIDO', title: '3. Responderam / Prévia', badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30', desc: 'Convidar p/ Reunião de 15 Min' },
  { id: 'NEGOCIANDO', title: '4. Reunião 15min', badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', desc: 'Call agendada / Em fechamento' },
  { id: 'FECHADO', title: '5. Fechados', badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30', desc: 'Clientes ganhos' }
];

function buildQuickMessage(lead, offerType, angle, stage) {
  const company = (lead.nome || 'sua empresa').trim();
  const niche = (lead.nicho || 'seu segmento').trim();
  const city = (lead.cidade || 'sua região').trim();
  const rating = lead.nota ? `${lead.nota} estrelas (${lead.reviews || 20} avaliações)` : 'ótimas avaliações no Google';
  const previewLink = lead.id ? `${window.location.origin}/preview/${lead.id}` : '[Link da Demonstração]';

  // Mensagem para etapa CHAMADO -> Enviar Prévia
  if (stage === 'CHAMADO') {
    if (offerType === 'sistema') {
      return `Perfeito, pessoal da ${company}! 😊 Preparei essa demonstração do painel de agendamento e gestão pensando na rotina de vocês em ${niche}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto no celular! Hoje vocês ainda controlam os agendamentos manualmente no WhatsApp ou já usam sistema?`;
    }
    if (offerType === 'automacao') {
      return `Perfeito, pessoal da ${company}! 😊 Configurei essa demonstração do Atendente Inteligente 24h pensando no atendimento de vocês:\n\n${previewLink}\n\nDá uma olhadinha rápida! Hoje vocês costumam receber muitas mensagens de clientes fora do horário comercial?`;
    }
    return `Perfeito, pessoal da ${company}! 😊 Preparei essa demonstração visual pensando exatamente em vocês no setor de ${niche}:\n\n${previewLink}\n\nDá uma olhadinha de 1 minuto no celular e me fala sinceramente o que achou da estrutura!`;
  }

  // Mensagem para etapa RESPONDIDO -> Convidar Reunião de 15 Min
  if (stage === 'RESPONDIDO') {
    return `Que ótimo que fez sentido para a ${company}! Com base nisso, o nosso especialista técnico consegue entrar em uma chamada rápida de 15 minutos com você pelo WhatsApp ou Meet para compartilhar a tela, mostrar tudo funcionando na prática e te passar os valores certinhos.\n\nAmanhã às 14h ou às 16h30 fica melhor para você?`;
  }

  // Mensagem para etapa NEGOCIANDO -> Confirmação da Reunião
  if (stage === 'NEGOCIANDO') {
    return `Combinado! Deixei agendado nosso bate-papo rápido de 15 minutos para mostrar a solução da ${company} funcionando na prática. Minutos antes do horário te mando o link da sala por aqui. Até lá!`;
  }

  // Etapa NOVO (1º Contato - Framework 4C)
  if (offerType === 'sistema') {
    if (angle === 'curto') {
      return `Olá, equipe da ${company}! Tudo bem? Vi que vocês atendem ${niche} em ${city}.\n\nDesenvolvemos um sistema simples no celular para agendamento online e controle de clientes sem papelada. Posso te mandar uma demonstração rápida de 30 segundos?`;
    }
    if (angle === 'previa') {
      return `Olá, pessoal da ${company}! Tudo bem?\n\nMontamos uma demonstração exclusiva de um painel de agendamentos e controle de pedidos pensado para a rotina de ${niche} em ${city}.\n\nLeva menos de 1 minuto para ver no celular. Posso te enviar o link por aqui?`;
    }
    return `Olá, equipe da ${company}! Tudo bem?\n\nVi o trabalho de vocês com ${niche} em ${city} e notei que têm ${rating}. Parabéns pela reputação!\n\nCriamos um sistema simples de agendamento e gestão no celular para organizar horários e clientes com 1 clique. Posso te mandar uma prévia sem compromisso?`;
  }

  if (offerType === 'automacao') {
    if (angle === 'curto') {
      return `Olá, equipe da ${company}! Tudo bem? Vi que vocês atendem ${niche} em ${city}.\n\nCriamos um atendente inteligente no WhatsApp que responde clientes em 3 segundos 24h por dia e agenda orçamentos no automático. Posso te mostrar um teste de 30 segundos?`;
    }
    if (angle === 'previa') {
      return `Olá, pessoal da ${company}! Tudo bem?\n\nConfiguramos uma demonstração de um Atendente IA 24h no WhatsApp para o segmento de ${niche}, que tira dúvidas e agenda clientes sozinho.\n\nPosso te mandar uma demonstração rápida por aqui?`;
    }
    return `Olá, equipe da ${company}! Tudo bem?\n\nVi no Google que vocês têm ${rating} em ${city}. Parabéns pelo trabalho!\n\nPara vocês não perderem clientes que chamam fora do horário ou na correria, desenhamos uma automação de WhatsApp que responde em 3 segundos 24h por dia. Posso te mandar uma demonstração rápida?`;
  }

  // Default: Site Profissional
  if (angle === 'curto') {
    return `Olá, equipe da ${company}! Tudo bem? Vi que vocês trabalham com ${niche} em ${city}.\n\nTive uma ideia prática para aumentar os pedidos de orçamento de vocês direto no WhatsApp pelo Google. Posso te mandar uma prévia rápida de 30 segundos?`;
  }
  if (angle === 'previa') {
    return `Olá, pessoal da ${company}! Como estão as coisas?\n\nPreparamos uma demonstração exclusiva de página moderna no celular com botão direto pro WhatsApp pensada para a ${company} em ${city}.\n\nFicou pronta e leva 1 minuto para ver. Posso te mandar o link por aqui?`;
  }
  return `Olá, equipe da ${company}! Tudo bem?\n\nEstava pesquisando ${niche} em ${city} e vi que vocês têm ${rating}. Parabéns pela excelente reputação!\n\nReparei que muitos clientes buscam no celular mas não encontram uma página rápida com botão direto pro WhatsApp de vocês. Desenhamos uma demonstração pensando na ${company}. Posso te mandar o link sem compromisso?`;
}

export default function LeadScannerQuickCrm() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offerType, setOfferType] = useState('site');
  const [angle, setAngle] = useState('maps');
  const [activeStage, setActiveStage] = useState('NOVO');
  const [searchTerm, setSearchTerm] = useState('');
  const [customMessages, setCustomMessages] = useState({});
  const [copiedId, setCopiedId] = useState(null);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/leads?t=' + Date.now(), {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const json = await res.json();
      if (json.data) {
        setLeads(json.data.filter(l => !l.isInternational));
      }
    } catch (e) {
      console.error('Erro ao carregar leads no CRM:', e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const normalizeStage = (status) => {
    const s = (status || 'NOVO').toUpperCase();
    if (s === 'FRIO' || s === 'NOVO') return 'NOVO';
    if (s === 'CHAMADO' || s === 'MORNO') return 'CHAMADO';
    if (s === 'RESPONDIDO') return 'RESPONDIDO';
    if (s === 'NEGOCIANDO' || s === 'QUENTE') return 'NEGOCIANDO';
    if (s === 'FECHADO' || s === 'VENDIDO' || s === 'CONVERTIDO') return 'FECHADO';
    return 'NOVO';
  };

  const updateLeadStatus = async (leadId, newStatus) => {
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: newStatus, messageSent: true } : l));
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      await fetch(`/api/leads/${leadId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status: newStatus })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendWhatsAppAndAdvance = (lead, text, nextStatus) => {
    const clean = lead.whatsapp ? String(lead.whatsapp).replace(/\D/g, '') : '';
    if (!clean || clean.length < 8) {
      alert('Este lead não possui número de WhatsApp válido.');
      return;
    }
    const phone = clean.startsWith('55') ? clean : `55${clean}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
    if (nextStatus) {
      updateLeadStatus(lead.id, nextStatus);
    }
  };

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filtra apenas leads com WhatsApp válido
  const validLeads = leads.filter(l => {
    const clean = l.whatsapp ? String(l.whatsapp).replace(/\D/g, '') : '';
    if (clean.length < 8) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (l.nome || '').toLowerCase().includes(q) || (l.nicho || '').toLowerCase().includes(q) || (l.cidade || '').toLowerCase().includes(q);
  });

  const stageCounts = COLUMNS.reduce((acc, col) => {
    acc[col.id] = validLeads.filter(l => normalizeStage(l.status) === col.id).length;
    return acc;
  }, {});

  const currentStageLeads = validLeads.filter(l => normalizeStage(l.status) === activeStage);

  const getNextStatus = (stage) => {
    if (stage === 'NOVO') return 'CHAMADO';
    if (stage === 'CHAMADO') return 'RESPONDIDO';
    if (stage === 'RESPONDIDO') return 'NEGOCIANDO';
    if (stage === 'NEGOCIANDO') return 'FECHADO';
    return 'FECHADO';
  };

  const getActionButtonLabel = (stage) => {
    if (stage === 'NOVO') return '📲 Enviar 1º Contato no WhatsApp & Mover p/ Abordados';
    if (stage === 'CHAMADO') return '📎 Enviar Link da Prévia no WhatsApp & Avançar';
    if (stage === 'RESPONDIDO') return '📅 Enviar Convite Reunião 15min & Mover p/ Reunião';
    if (stage === 'NEGOCIANDO') return '✅ Enviar Confirmação & Marcar Fechado';
    return '📲 Abrir Conversa no WhatsApp';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-white animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900/40 via-blue-900/30 to-black border border-emerald-500/30 rounded-2xl p-6 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold mb-2">
            <Zap size={13} className="text-amber-400" /> CRM Simples de Disparo Direto (Sem precisar de QR Code)
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white flex items-center gap-2.5">
            ⚡ CRM Rápido de Prospecção 1-Clique
          </h1>
          <p className="text-xs md:text-sm text-gray-300 mt-1 max-w-2xl">
            Seus leads com WhatsApp já estão com a mensagem 4C montada. Clique em <strong>Enviar no WhatsApp</strong>: ele abre a conversa com o texto preenchido e já avança o lead de etapa automaticamente!
          </p>
        </div>

        <button
          onClick={fetchLeads}
          className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/15 border border-white/10 rounded-xl text-xs font-bold transition-all shrink-0"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin text-emerald-400' : ''} />
          Atualizar Lista ({validLeads.length} leads c/ Zap)
        </button>
      </div>

      {/* Controls Bar: Offer Selector + Angle Selector + Search */}
      <div className="bg-[#121218] border border-white/10 rounded-2xl p-4 grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
        {/* 1. Oferta */}
        <div>
          <label className="text-[11px] font-bold text-gray-400 uppercase block mb-1.5">
            1. O que você está oferecendo?
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {OFFER_OPTIONS.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setOfferType(opt.id);
                  setCustomMessages({});
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-bold border transition-all truncate ${
                  offerType === opt.id
                    ? 'bg-emerald-600/30 border-emerald-500 text-white shadow'
                    : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2. Ângulo 4C */}
        <div>
          <label className="text-[11px] font-bold text-gray-400 uppercase block mb-1.5">
            2. Estilo da Abordagem 4C:
          </label>
          <select
            value={angle}
            onChange={(e) => {
              setAngle(e.target.value);
              setCustomMessages({});
            }}
            className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          >
            {ANGLE_OPTIONS.map(a => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
        </div>

        {/* 3. Busca */}
        <div>
          <label className="text-[11px] font-bold text-gray-400 uppercase block mb-1.5">
            3. Filtrar por Empresa, Nicho ou Cidade:
          </label>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Ex: Pet Shop, Oficina, Belo Horizonte..."
              className="w-full bg-black/50 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Pipeline Funnel Tabs (5 Etapas) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        {COLUMNS.map(col => {
          const isSelected = activeStage === col.id;
          const count = stageCounts[col.id] || 0;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setActiveStage(col.id)}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'bg-gradient-to-br from-emerald-600/25 to-blue-600/20 border-emerald-500 shadow-lg shadow-emerald-900/20'
                  : 'bg-[#121218] border-white/5 hover:border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-xs font-extrabold text-white truncate">{col.title}</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-extrabold border ${col.badgeColor}`}>
                  {count}
                </span>
              </div>
              <p className="text-[10px] text-gray-400 truncate">{col.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Leads Queue Cards */}
      {loading ? (
        <div className="bg-[#121218] border border-white/10 rounded-2xl p-16 text-center space-y-3">
          <RefreshCw size={32} className="animate-spin text-emerald-400 mx-auto" />
          <p className="text-sm font-bold text-white">Carregando seus leads no CRM...</p>
        </div>
      ) : currentStageLeads.length === 0 ? (
        <div className="bg-[#121218] border border-white/10 rounded-2xl p-12 text-center space-y-2">
          <p className="text-base font-bold text-white">Nenhum lead nesta etapa ({COLUMNS.find(c => c.id === activeStage)?.title})</p>
          <p className="text-xs text-gray-400">
            Selecione outra aba acima ou extraia novos leads em "Nova Análise".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentStageLeads.map((lead, idx) => {
            const leadOffer = (lead.tipoOferta || offerType).toLowerCase();
            const defaultMsg = buildQuickMessage(lead, leadOffer, angle, activeStage);
            const msgKey = `${lead.id}_${activeStage}_${leadOffer}_${angle}`;
            const currentMsg = customMessages[msgKey] !== undefined ? customMessages[msgKey] : defaultMsg;
            const nextStatus = getNextStatus(activeStage);

            return (
              <div
                key={lead.id}
                className="bg-[#121218] border border-white/10 hover:border-emerald-500/40 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xl transition-all"
              >
                {/* Lead Top Info */}
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-white/10 text-gray-300 text-[10px] font-mono font-bold">
                          #{idx + 1}
                        </span>
                        <h3 className="text-base font-extrabold text-white">{lead.nome}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400 mt-1">
                        <span className="text-emerald-400 font-mono font-bold flex items-center gap-1">
                          <Phone size={11} /> {lead.whatsapp}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin size={11} className="text-purple-400" /> {lead.cidade || 'Brasil'}
                        </span>
                        <span>•</span>
                        <span className="text-gray-300">{lead.nicho}</span>
                        {lead.nota && (
                          <>
                            <span>•</span>
                            <span className="text-amber-400 font-bold flex items-center gap-0.5">
                              <Star size={11} className="fill-amber-400" /> {lead.nota}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Stage Selector Dropdown */}
                    <select
                      value={activeStage}
                      onChange={(e) => updateLeadStatus(lead.id, e.target.value)}
                      className="bg-black/60 border border-white/10 rounded-lg px-2.5 py-1 text-[11px] font-bold text-gray-300 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="NOVO">1. Para Abordar</option>
                      <option value="CHAMADO">2. Abordado</option>
                      <option value="RESPONDIDO">3. Prévia Enviada</option>
                      <option value="NEGOCIANDO">4. Reunião 15min</option>
                      <option value="FECHADO">5. Fechado</option>
                    </select>
                  </div>

                  {/* Message Box Ready to Send */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between text-[11px] text-gray-400 mb-1">
                      <span className="font-bold text-gray-300">Mensagem pronta (você pode editar se quiser):</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(currentMsg, lead.id)}
                        className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1"
                      >
                        {copiedId === lead.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === lead.id ? 'Copiado!' : 'Copiar'}
                      </button>
                    </div>
                    <textarea
                      value={currentMsg}
                      onChange={(e) => setCustomMessages(prev => ({ ...prev, [msgKey]: e.target.value }))}
                      rows={4}
                      className="w-full bg-black/60 border border-white/10 rounded-xl p-3 text-xs font-mono text-gray-200 focus:border-emerald-500 focus:outline-none leading-relaxed resize-y"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleSendWhatsAppAndAdvance(lead, currentMsg, nextStatus)}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-600/25 transition-all hover:scale-[1.01]"
                  >
                    <Send size={14} />
                    {getActionButtonLabel(activeStage)}
                  </button>

                  {activeStage !== 'FECHADO' && (
                    <button
                      type="button"
                      onClick={() => updateLeadStatus(lead.id, nextStatus)}
                      title="Apenas mover para a próxima etapa sem abrir o WhatsApp"
                      className="px-3 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white text-xs font-bold transition-all"
                    >
                      Avançar <ArrowRight size={13} className="inline ml-0.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
