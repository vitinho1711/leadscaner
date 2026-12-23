import React, { useState, useEffect } from 'react';
import {
  Bot, MessageSquare, Sparkles, Flame, Eye, CheckCircle2,
  Calendar, TrendingUp, XCircle, RefreshCw,
  Send, Award, Pause, Power, Check, Search, ShieldCheck, BarChart2, Layers
} from 'lucide-react';

const SIMULATION_PRESETS = [
  {
    id: 'restaurante_ifood',
    label: '🍔 Restaurante (Depende do iFood)',
    lead: { nome: 'Sabor da Brasa Burger', nicho: 'hamburgueria e delivery', cidade: 'Belo Horizonte', hasSite: false, nota: 4.8, reviews: 84 }
  },
  {
    id: 'loja_catalogo',
    label: '🛍️ Loja / Tabacaria (Sem Catálogo)',
    lead: { nome: 'Gringos Tabacaria', nicho: 'tabacaria e acessórios', cidade: 'Belo Horizonte', hasSite: false, nota: 4.9, reviews: 42 }
  },
  {
    id: 'imobiliaria_crm',
    label: '🏢 Imobiliária (Muitos Leads s/ CRM)',
    lead: { nome: 'Morar Bem Imóveis', nicho: 'imobiliária', cidade: 'São Paulo', hasSite: true, site: 'https://morarbem.com.br' }
  },
  {
    id: 'numero_errado',
    label: '🚫 Número Incorreto / Pessoal',
    lead: { nome: 'Estética Auto Prime', nicho: 'estética automotiva', cidade: 'Curitiba', hasSite: false }
  }
];

function tempBadgeColor(temp = '') {
  const t = String(temp).toLowerCase();
  if (t.includes('quente')) return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
  if (t.includes('qualificado')) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  if (t.includes('desenvolvimento')) return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  if (t.includes('inválido') || t.includes('perdido')) return 'bg-red-500/15 text-red-400 border-red-500/30';
  return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
}

function qualityBadge(q) {
  if (!q || typeof q.score !== 'number') {
    return { label: 'Não pesquisado', cls: 'bg-gray-500/15 text-gray-400 border-gray-500/25' };
  }
  if (q.score >= 80 && q.autoReleaseAllowed) {
    return { label: `${q.score}/100 • Apta p/ Envio`, cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
  }
  if (q.score >= 60) {
    return { label: `${q.score}/100 • Revisão Humana`, cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
  return { label: `${q.score}/100 • Retida (<60)`, cls: 'bg-red-500/20 text-red-300 border-red-500/40' };
}

export default function AlphaVortexControlPanel() {
  const [subTab, setSubTab] = useState('overview'); // overview | research | learning | simulator | calendar
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState(null);
  const [learning, setLearning] = useState(null);
  const [strategiesCatalog, setStrategiesCatalog] = useState([]);
  const [leads, setLeads] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [expertAnalysis, setExpertAnalysis] = useState(null);
  const [loadingExpert, setLoadingExpert] = useState(false);
  const [closerPlaybook, setCloserPlaybook] = useState(null);
  const [closerInput, setCloserInput] = useState('');
  const [loadingCloser, setLoadingCloser] = useState(false);
  const [filterStage, setFilterStage] = useState('ALL');

  // Research & Quality Gate state
  const [researchingBatch, setResearchingBatch] = useState(false);
  const [batchStrategy, setBatchStrategy] = useState('');
  const [draftOutreachMsg, setDraftOutreachMsg] = useState('');
  const [approvingOutreach, setApprovingOutreach] = useState(false);
  const [researchFeedback, setResearchFeedback] = useState('');

  // Calendar state
  const [calState, setCalState] = useState({
    connected: false,
    config: { googleCalendarEnabled: false, googleCalendarIcsUrl: '', googleCalendarId: 'primary', commercialPriceTable: '' },
    nextSlots: [],
    confirmedEvents: []
  });
  const [savingCal, setSavingCal] = useState(false);
  const [calSavedMsg, setCalSavedMsg] = useState('');

  // Simulator state
  const [simPreset, setSimPreset] = useState(SIMULATION_PRESETS[0]);
  const [simLeadState, setSimLeadState] = useState(SIMULATION_PRESETS[0].lead);
  const [simMessages, setSimMessages] = useState([]);
  const [simInput, setSimInput] = useState('');
  const [simSending, setSimSending] = useState(false);

  const getHeaders = () => {
    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sales-ai/dashboard?t=' + Date.now(), { headers: getHeaders() });
      const data = await res.json();
      if (data.success) {
        setMetrics(data.metrics);
        setLearning(data.learning || null);
        setStrategiesCatalog(data.strategiesCatalog || []);
        setLeads(data.leads || []);
      }
    } catch (e) {
      console.error('Erro ao buscar Painel Sales AI:', e);
    }
    setLoading(false);
  };

  const fetchCalendar = async () => {
    try {
      const res = await fetch('/api/sales-ai/calendar/status', { headers: getHeaders() });
      const data = await res.json();
      if (data.success) setCalState(data);
    } catch {}
  };

  useEffect(() => {
    fetchDashboard();
    fetchCalendar();
  }, []);

  const openLeadDetail = async (leadId) => {
    setDetailLoading(true);
    setResearchFeedback('');
    setExpertAnalysis(null);
    try {
      const res = await fetch(`/api/sales-ai/leads/${leadId}`, { headers: getHeaders() });
      const data = await res.json();
      if (data.success) {
        setSelectedLead(data.lead);
        setDraftOutreachMsg(data.lead.personalizedMessage || '');
      }
    } catch {}
    setDetailLoading(false);
  };

  const runExpertAnalysis = async (leadId) => {
    setLoadingExpert(true);
    try {
      const res = await fetch(`/api/sales-ai/expert-analysis/${leadId}`, {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (data.success) setExpertAnalysis(data.analysis);
    } catch {}
    setLoadingExpert(false);
  };

  const runAlphaCloser = async (leadId, customObjection = '') => {
    setLoadingCloser(true);
    try {
      const res = await fetch('/api/sales-ai/closer-playbook', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ leadId, objectionText: customObjection })
      });
      const data = await res.json();
      if (data.success) setCloserPlaybook(data.playbook);
    } catch {}
    setLoadingCloser(false);
  };

  const runSingleResearch = async (leadId, preferredStrategyId = null) => {
    setDetailLoading(true);
    setResearchFeedback('');
    try {
      const res = await fetch(`/api/sales-ai/research/${leadId}`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ preferredStrategyId })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedLead(data.lead);
        setDraftOutreachMsg(data.lead.personalizedMessage || '');
        setResearchFeedback(`Pesquisa concluída! Score de Qualidade: ${data.quality.score}/100 (${data.strategy.name})`);
        fetchDashboard();
      }
    } catch {}
    setDetailLoading(false);
  };

  const runBatchResearch = async () => {
    setResearchingBatch(true);
    setResearchFeedback('');
    try {
      const res = await fetch('/api/sales-ai/research-batch', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ limit: 15, preferredStrategyId: batchStrategy || null })
      });
      const data = await res.json();
      if (data.success) {
        setResearchFeedback(
          `Pesquisa concluída em ${data.researchedCount} empresas: ${data.approved80Plus} aptas (80–100 pts), ${data.humanReview60To79} em revisão humana (60–79 pts) e ${data.blockedUnder60} retidas (<60 pts).`
        );
        fetchDashboard();
      }
    } catch {}
    setResearchingBatch(false);
  };

  const approveAndActivateCadence = async (leadId) => {
    setApprovingOutreach(true);
    setResearchFeedback('');
    try {
      const res = await fetch(`/api/sales-ai/approve-outreach/${leadId}`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ customMessage: draftOutreachMsg, activateCadence: true, approveHuman: true })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedLead(data.lead);
        setResearchFeedback(`Abordagem aprovada (${data.quality.score}/100 pts) e Cadência D1–D21 ativada!`);
        fetchDashboard();
      } else {
        setResearchFeedback(`Atenção: ${data.error}`);
      }
    } catch {}
    setApprovingOutreach(false);
  };

  const updateLeadField = async (leadId, patch) => {
    try {
      const res = await fetch(`/api/sales-ai/leads/${leadId}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify(patch)
      });
      const data = await res.json();
      if (data.success) {
        setSelectedLead(prev => prev && prev.id === leadId ? { ...prev, ...data.lead } : prev);
        fetchDashboard();
      }
    } catch {}
  };

  const saveCalendarSettings = async (e) => {
    e.preventDefault();
    setSavingCal(true);
    setCalSavedMsg('');
    try {
      const res = await fetch('/api/sales-ai/calendar/config', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(calState.config)
      });
      const data = await res.json();
      if (data.success) {
        setCalSavedMsg('Configurações de agenda e tabela comercial salvas com sucesso!');
        fetchCalendar();
      }
    } catch {}
    setSavingCal(false);
  };

  const startSimulation = async (preset = simPreset) => {
    setSimPreset(preset);
    setSimSending(true);
    try {
      const res = await fetch('/api/sales-ai/simulate', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ message: '', history: [], leadState: { ...preset.lead } })
      });
      const data = await res.json();
      if (data.success) {
        setSimLeadState(data.leadState);
        setSimMessages([{ role: 'assistant', content: data.reply, intent: data.intent }]);
      }
    } catch {}
    setSimSending(false);
  };

  const sendSimReply = async (customText) => {
    const msg = (customText ?? simInput).trim();
    if (!msg || simSending) return;
    setSimInput('');
    const nextHistory = [...simMessages, { role: 'user', content: msg }];
    setSimMessages(nextHistory);
    setSimSending(true);
    try {
      const res = await fetch('/api/sales-ai/simulate', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          message: msg,
          history: simMessages.map(m => ({ role: m.role, content: m.content })),
          leadState: simLeadState
        })
      });
      const data = await res.json();
      if (data.success) {
        setSimLeadState(data.leadState);
        setSimMessages([...nextHistory, { role: 'assistant', content: data.reply, intent: data.intent }]);
      }
    } catch {}
    setSimSending(false);
  };

  const filteredLeads = leads.filter(l => {
    if (filterStage === 'ALL') return true;
    if (filterStage === 'QUENTES') return l.pontuacao >= 75 && l.status !== 'PERDIDO';
    if (filterStage === 'QUALIFICADOS') return l.pontuacao >= 50 && l.status !== 'PERDIDO';
    if (filterStage === 'PREVIA') return l.previaSolicitada;
    if (filterStage === 'REUNIAO') return l.reuniaoSolicitada || l.reuniaoAgendada;
    if (filterStage === 'REVISAO') return l.qualidadeAbordagem && !l.qualidadeAbordagem.autoReleaseAllowed && !l.abordagemAprovadaHumano;
    if (filterStage === 'PERDIDOS') return l.status === 'PERDIDO' || l.numeroIncorreto;
    return true;
  });

  const KpiBox = ({ label, value, sub, color = 'purple', icon }) => (
    <div className="bg-[#121218] border border-white/5 rounded-2xl p-4 flex flex-col justify-between hover:border-purple-500/30 transition-all">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-gray-400">{label}</span>
        <span className={`p-1.5 rounded-lg bg-${color}-500/15 text-${color}-400`}>{icon}</span>
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{loading ? '...' : value}</p>
        {sub && <p className="text-[11px] text-gray-500 mt-0.5">{sub}</p>}
      </div>
    </div>
  );

  return (
    <div className="animate-fade-in text-white space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-bold mb-2">
            <Bot size={14} /> ALPHA VORTEX — PESQUISA PRÉVIA, CADÊNCIA D1–D21 & SDR CONTEXTUAL
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Central de Inteligência Comercial</h1>
          <p className="text-sm text-gray-400">
            Menos disparos, mais pesquisa: diagnóstico (Fato vs Hipótese), estratégias A–H, trava de qualidade 0–100 e cadência inteligente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'overview', label: '📊 Pipeline & Conversas' },
            { id: 'research', label: '🔍 Pesquisa & Qualidade (0–100)' },
            { id: 'learning', label: '📈 Aprendizado (Mód. 11)' },
            { id: 'simulator', label: '🧪 Simulador' },
            { id: 'calendar', label: '🔗 Modelos por Nicho & Agenda' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setSubTab(tab.id);
                if (tab.id === 'simulator' && simMessages.length === 0) startSimulation(SIMULATION_PRESETS[0]);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                subTab === tab.id
                  ? 'bg-purple-600/30 border-purple-500 text-white shadow-lg shadow-purple-600/20'
                  : 'bg-[#121218] border-white/10 text-gray-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            onClick={fetchDashboard}
            className="p-2 rounded-xl bg-[#121218] border border-white/10 text-gray-300 hover:text-white"
            title="Atualizar métricas"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin text-purple-400' : ''} />
          </button>
        </div>
      </div>

      {researchFeedback && (
        <div className="px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 font-medium">
          {researchFeedback}
        </div>
      )}

      {/* TAB 1: PIPELINE & INDIVIDUAL CONVERSATIONS */}
      {subTab === 'overview' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <KpiBox label="Leads Abordados" value={metrics?.leadsAbordados ?? 0} sub="Com pesquisa / contato" color="blue" icon={<Send size={15} />} />
            <KpiBox label="Responderam" value={metrics?.leadsResponderam ?? 0} sub={`Taxa: ${metrics?.taxaResposta ?? 0}%`} color="purple" icon={<MessageSquare size={15} />} />
            <KpiBox label="Leads Qualificados" value={metrics?.leadsQualificados ?? 0} sub={`Taxa: ${metrics?.taxaQualificacao ?? 0}% (50+ pts)`} color="emerald" icon={<Award size={15} />} />
            <KpiBox label="Leads Quentes" value={metrics?.leadsQuentes ?? 0} sub="75 a 100 pontos" color="rose" icon={<Flame size={15} />} />
            <KpiBox label="Prévias Solicitadas" value={metrics?.previasSolicitadas ?? 0} sub={`Entregues: ${metrics?.previasEntregues ?? 0}`} color="amber" icon={<Sparkles size={15} />} />
            <KpiBox label="Reuniões Agendadas" value={metrics?.reunioesAgendadas ?? 0} sub={`Solicitadas: ${metrics?.reunioesSolicitadas ?? 0} (${metrics?.taxaConversaoReuniao ?? 0}%)`} color="cyan" icon={<Calendar size={15} />} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-[#121218] border border-white/5 rounded-2xl p-5 flex flex-col justify-between">
              <h3 className="text-sm font-bold text-gray-200 mb-3 flex items-center gap-2">
                <TrendingUp size={16} className="text-emerald-400" /> Taxas de Eficiência Comercial
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-400">Taxa de Resposta</span>
                    <span className="font-bold text-purple-300">{metrics?.taxaResposta ?? 0}%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-purple-500 rounded-full" style={{ width: `${Math.min(100, metrics?.taxaResposta || 0)}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-400">Taxa de Qualificação (Score ≥ 50)</span>
                    <span className="font-bold text-emerald-300">{metrics?.taxaQualificacao ?? 0}%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(100, metrics?.taxaQualificacao || 0)}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-gray-400">Conversão em Reunião</span>
                    <span className="font-bold text-cyan-300">{metrics?.taxaConversaoReuniao ?? 0}%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${Math.min(100, metrics?.taxaConversaoReuniao || 0)}%` }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 bg-[#121218] border border-white/5 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-gray-200 flex items-center gap-2">
                  <XCircle size={16} className="text-red-400" /> Leads Perdidos & Motivos de Encerramento ({metrics?.leadsPerdidos ?? 0})
                </h3>
                <span className="text-xs text-gray-500">Prévias entregues: <strong className="text-emerald-300">{metrics?.previasEntregues ?? 0}</strong></span>
              </div>
              {(!metrics?.motivosPerda || metrics.motivosPerda.length === 0) ? (
                <p className="text-xs text-gray-500 py-4">Nenhum lead perdido registrado com motivo específico até o momento.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {metrics.motivosPerda.map((m, idx) => (
                    <div key={idx} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/5">
                      <span className="text-xs text-gray-300 truncate pr-2">{m.reason}</span>
                      <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-red-500/15 text-red-300 border border-red-500/20">
                        {m.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pipeline + Detalhe Individual */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-[#121218] border border-white/5 rounded-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-white/5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">Leads & Etapa Atual</h3>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'ALL', label: 'Todos' },
                    { id: 'QUENTES', label: '🔥 Quentes' },
                    { id: 'QUALIFICADOS', label: '✅ Qualificados' },
                    { id: 'PREVIA', label: '🎨 Prévia' },
                    { id: 'REUNIAO', label: '📅 Reunião' },
                    { id: 'REVISAO', label: '🛡️ Revisão (<80)' },
                    { id: 'PERDIDOS', label: '🚫 Perdidos' }
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => setFilterStage(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        filterStage === f.id
                          ? 'bg-purple-600/30 border-purple-500 text-purple-200'
                          : 'bg-black/30 border-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-white/5 max-h-[540px] overflow-y-auto">
                {filteredLeads.length === 0 ? (
                  <p className="p-8 text-center text-xs text-gray-500">Nenhum lead nesta categoria.</p>
                ) : filteredLeads.map(lead => {
                  const qb = qualityBadge(lead.qualidadeAbordagem);
                  return (
                    <div
                      key={lead.id}
                      onClick={() => openLeadDetail(lead.id)}
                      className={`p-4 cursor-pointer transition-colors hover:bg-white/[0.03] ${selectedLead?.id === lead.id ? 'bg-purple-500/10' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                            {lead.nome}
                            {lead.estrategiaAbordagem?.id && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                Estrat. {lead.estrategiaAbordagem.id}
                              </span>
                            )}
                            {lead.cadenciaEtapaAtual && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                                {lead.cadenciaEtapaAtual}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5">
                            {lead.segmento} • {lead.cidade} • Etapa: <span className="text-purple-300 font-semibold">{lead.etapaFunil}</span>
                          </p>
                          {(lead.oportunidadeIdentificada || lead.principalDor) && (
                            <p className="text-[11px] text-amber-300/90 mt-1">
                              {lead.principalDor ? `Dor: ${lead.principalDor}` : `Oportunidade: ${lead.oportunidadeIdentificada}`}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${tempBadgeColor(lead.temperatura)}`}>
                            {lead.pontuacao}/100 • {lead.temperatura}
                          </span>
                          <div className={`text-[10px] px-2 py-0.5 rounded-full border ${qb.cls}`}>
                            {qb.label}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#121218] border border-white/5 rounded-2xl p-5 flex flex-col max-h-[610px]">
              {!selectedLead ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-500 py-16">
                  <Eye size={32} className="mb-3 text-purple-400/50" />
                  <p className="text-sm font-semibold text-gray-300">Selecione um lead na lista</p>
                  <p className="text-xs mt-1 max-w-xs">Visualize a pesquisa prévia, estratégia de abordagem, tentativas e todo o histórico individual.</p>
                </div>
              ) : detailLoading ? (
                <p className="text-center text-xs text-gray-400 py-12">Carregando dossiê do lead...</p>
              ) : (
                <div className="flex flex-col h-full overflow-hidden space-y-3">
                  <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-white">{selectedLead.nome}</h3>
                      <p className="text-xs text-gray-400">{selectedLead.whatsapp || selectedLead.telefone} • Tentativas: {selectedLead.tentativasContato || 0}</p>
                    </div>
                    <button
                      onClick={() => { setSubTab('research'); }}
                      className="px-2.5 py-1 rounded-lg bg-purple-600/25 border border-purple-500/40 text-xs font-bold text-purple-200"
                    >
                      Ver Pesquisa Completa
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-black/30 p-3 rounded-xl border border-white/5">
                    <div><span className="text-gray-500">Etapa:</span> <strong className="text-purple-300">{selectedLead.etapaFunil || 'NOVO_LEAD'}</strong></div>
                    <div><span className="text-gray-500">Decisor:</span> <strong className="text-gray-200">{selectedLead.responsavelDecisao || 'Em identificação'}</strong></div>
                    <div className="col-span-2"><span className="text-gray-500">Oportunidade/Dor:</span> <strong className="text-amber-300">{selectedLead.principalDor || selectedLead.oportunidadeIdentificada || 'Clique em Pesquisar Lead'}</strong></div>
                    <div className="col-span-2"><span className="text-gray-500">Oferta de Valor:</span> <strong className="text-emerald-300">{selectedLead.ofertaValor?.titulo || selectedLead.solucaoInteresse || 'Em definição'}</strong></div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => runSingleResearch(selectedLead.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-cyan-500/15 border-cyan-500/30 text-cyan-200 flex items-center gap-1.5"
                    >
                      <Search size={13} /> Pesquisar Empresa
                    </button>
                    <button
                      onClick={() => runExpertAnalysis(selectedLead.id)}
                      disabled={loadingExpert}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-fuchsia-500/15 border-fuchsia-500/35 text-fuchsia-200 flex items-center gap-1.5"
                    >
                      <Sparkles size={13} /> {loadingExpert ? 'Analisando...' : 'Análise Especialista'}
                    </button>
                    <button
                      onClick={() => runAlphaCloser(selectedLead.id, closerInput)}
                      disabled={loadingCloser}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-amber-500/15 border-amber-500/40 text-amber-200 flex items-center gap-1.5"
                    >
                      <Target size={13} /> {loadingCloser ? 'Gerando...' : 'Alpha Closer AI'}
                    </button>
                    <button
                      onClick={() => updateLeadField(selectedLead.id, { previaEntregue: !selectedLead.previaEntregue })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                        selectedLead.previaEntregue
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/5 border-white/10 text-gray-300 hover:text-white'
                      }`}
                    >
                      <Check size={13} /> {selectedLead.previaEntregue ? 'Prévia Entregue' : 'Marcar Prévia Entregue'}
                    </button>
                    <button
                      onClick={() => updateLeadField(selectedLead.id, { pausarBot: !selectedLead.pausarBot })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 ${
                        selectedLead.pausarBot
                          ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                          : 'bg-purple-500/20 border-purple-500/40 text-purple-200'
                      }`}
                    >
                      {selectedLead.pausarBot ? <><Power size={13} /> Reativar IA</> : <><Pause size={13} /> Pausar IA</>}
                    </button>
                  </div>

                  {closerPlaybook && (
                    <div className="bg-amber-950/25 border border-amber-500/35 rounded-xl p-3 text-[11px] space-y-1.5 text-gray-200">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-amber-300">🎯 ALPHA CLOSER AI — {closerPlaybook.categoriaObjecao} ({closerPlaybook.perfilAdaptativo})</p>
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={closerInput}
                          onChange={e => setCloserInput(e.target.value)}
                          placeholder="Cole uma objeção do cliente (ex: Está caro, Outro faz mais barato...)"
                          className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-white"
                        />
                        <button
                          type="button"
                          onClick={() => runAlphaCloser(selectedLead.id, closerInput)}
                          className="px-2.5 py-1 rounded-lg bg-amber-600/30 border border-amber-500/40 text-amber-200 font-bold text-[10px]"
                        >
                          Quebrar
                        </button>
                      </div>
                      <p><strong className="text-white">1. Diagnóstico:</strong> {closerPlaybook.diagnostico}</p>
                      <p><strong className="text-cyan-300">2. Objetivo:</strong> {closerPlaybook.objetivo}</p>
                      <p><strong className="text-purple-300">3. Estratégia:</strong> {closerPlaybook.estrategia}</p>
                      <div className="bg-black/40 p-2 rounded-lg border border-white/10">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-emerald-300">4. Resposta Pronta (WhatsApp):</span>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(closerPlaybook.respostaPronta)}
                            className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/30 text-emerald-200 hover:bg-emerald-600/50 font-bold"
                          >
                            Copiar
                          </button>
                        </div>
                        <p className="text-gray-100 whitespace-pre-line">{closerPlaybook.respostaPronta}</p>
                      </div>
                      <p><strong className="text-emerald-300">5. Próximo Passo:</strong> {closerPlaybook.proximoPasso}</p>
                    </div>
                  )}

                  {expertAnalysis && (
                    <div className="bg-fuchsia-950/25 border border-fuchsia-500/30 rounded-xl p-3 text-[11px] space-y-1.5 text-gray-200">
                      <p className="font-bold text-fuchsia-300">🧠 Modo Especialista — Elite Sales Psychology AI</p>
                      <p><strong className="text-white">Diagnóstico:</strong> {expertAnalysis.diagnosticoComercial}</p>
                      <p><strong className="text-cyan-300">Perfil (Hipótese):</strong> {expertAnalysis.perfilInteresse}</p>
                      <p><strong className="text-amber-300">Objeção:</strong> {expertAnalysis.principalObjecao}</p>
                      <p><strong className="text-purple-300">Técnica / Framework:</strong> {expertAnalysis.tecnicaPsicologica}</p>
                      <p><strong className="text-emerald-300">Próximo Passo:</strong> {expertAnalysis.proximoPasso}</p>
                      <div className="bg-black/40 p-2 rounded-lg border border-white/10 mt-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-emerald-300">Mensagem Pronta para WhatsApp:</span>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(expertAnalysis.mensagemPronta)}
                            className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/30 text-emerald-200 hover:bg-emerald-600/50 font-bold"
                          >
                            Copiar
                          </button>
                        </div>
                        <p className="text-gray-100 whitespace-pre-line">{expertAnalysis.mensagemPronta}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 bg-black/40 p-3 rounded-xl border border-white/5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1">Histórico Individual da Conversa</p>
                    {(!selectedLead.conversationHistory || selectedLead.conversationHistory.length === 0) ? (
                      <p className="text-xs text-gray-500 py-6 text-center">Nenhuma mensagem enviada ou recebida ainda.</p>
                    ) : selectedLead.conversationHistory.map((m, i) => (
                      <div key={i} className={`flex ${m.role === 'assistant' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] px-3 py-2 rounded-xl text-xs whitespace-pre-line ${
                          m.role === 'assistant'
                            ? 'bg-emerald-600/25 border border-emerald-500/30 text-emerald-100'
                            : 'bg-white/10 border border-white/10 text-gray-200'
                        }`}>
                          {m.content}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: PESQUISA PRÉVIA OBRIGATÓRIA, QUALIDADE 0-100 & CADÊNCIA D1-D21 (MÓDULOS 1 A 10) */}
      {subTab === 'research' && (
        <div className="space-y-5">
          <div className="bg-[#121218] border border-purple-500/25 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-400" /> Motor de Pesquisa Prévia & Trava de Qualidade (0–100)
              </h3>
              <p className="text-xs text-gray-400 mt-1">
                Pesquisa fontes públicas, separa Fatos Confirmados de Hipóteses, escolhe a Estratégia (A–H) e bloqueia disparos automáticos abaixo de 80 pontos.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={batchStrategy}
                onChange={e => setBatchStrategy(e.target.value)}
                className="bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="">🎯 Estratégia Automática Ideal por Lead</option>
                {strategiesCatalog.map(st => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </select>
              <button
                onClick={runBatchResearch}
                disabled={researchingBatch}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-95 text-xs font-bold flex items-center gap-2"
              >
                <Search size={14} /> {researchingBatch ? 'Pesquisando Empresas...' : 'Pesquisar Lote (15 Leads)'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Lista de Leads Pesquisados / Pendentes */}
            <div className="lg:col-span-5 bg-[#121218] border border-white/5 rounded-2xl overflow-hidden max-h-[650px] overflow-y-auto divide-y divide-white/5">
              {leads.slice(0, 80).map(l => {
                const qb = qualityBadge(l.qualidadeAbordagem);
                return (
                  <div
                    key={l.id}
                    onClick={() => openLeadDetail(l.id)}
                    className={`p-3.5 cursor-pointer hover:bg-white/[0.03] ${selectedLead?.id === l.id ? 'bg-purple-500/10' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-white truncate">{l.nome}</p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${qb.cls}`}>
                        {qb.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1 truncate">
                      {l.segmento} • {l.cidade} {l.estrategiaAbordagem ? `• ${l.estrategiaAbordagem.nome}` : ''}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Dossiê Completo de Pesquisa, Raciocínio, Score 0-100 e Cadência D1-D21 */}
            <div className="lg:col-span-7 bg-[#121218] border border-white/5 rounded-2xl p-5 space-y-4 max-h-[650px] overflow-y-auto">
              {!selectedLead ? (
                <p className="text-xs text-gray-500 text-center py-20">Selecione um lead à esquerda para abrir ou executar o Dossiê de Pesquisa Prévia.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-white">{selectedLead.nome}</h3>
                      <p className="text-xs text-gray-400">
                        {selectedLead.pesquisadoEm ? `Pesquisado em ${new Date(selectedLead.pesquisadoEm).toLocaleString('pt-BR')}` : 'Ainda não pesquisado'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedLead.estrategiaAbordagem?.id || ''}
                        onChange={e => runSingleResearch(selectedLead.id, e.target.value || null)}
                        className="bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="">Trocar Estratégia (A–H)</option>
                        {strategiesCatalog.map(st => (
                          <option key={st.id} value={st.id}>{st.name}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => runSingleResearch(selectedLead.id)}
                        className="px-3 py-1.5 rounded-lg bg-cyan-600/25 border border-cyan-500/40 text-xs font-bold text-cyan-200"
                      >
                        Atualizar Pesquisa
                      </button>
                    </div>
                  </div>

                  {selectedLead.pesquisaPrevia && (
                    <>
                      {/* Fontes Consultadas + Fatos x Hipóteses */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div className="bg-black/30 p-3 rounded-xl border border-emerald-500/20">
                          <p className="font-bold text-emerald-300 mb-1.5">✅ Fatos Confirmados (Fontes Públicas)</p>
                          <ul className="space-y-1 text-gray-300">
                            {(selectedLead.diagnosticoOportunidades?.fatosConfirmados || []).map((f, i) => (
                              <li key={i}>• {f.descricao}</li>
                            ))}
                          </ul>
                          <p className="text-[10px] text-gray-500 mt-2">
                            Fontes: {(selectedLead.pesquisaPrevia.fontesConsultadas || []).map(s => s.descricao).join(' | ')}
                          </p>
                        </div>

                        <div className="bg-black/30 p-3 rounded-xl border border-amber-500/20">
                          <p className="font-bold text-amber-300 mb-1.5">💡 Hipótese Comercial & Oferta de Valor</p>
                          {(selectedLead.diagnosticoOportunidades?.hipotesesComerciais || []).map((h, i) => (
                            <div key={i} className="space-y-1 text-gray-300">
                              <p>• {h.hipotese}</p>
                              <p className="text-[11px] text-purple-300">Pergunta consultiva: "{h.perguntaConsultiva}"</p>
                            </div>
                          ))}
                          {selectedLead.ofertaValor && (
                            <p className="text-[11px] text-cyan-300 mt-2 font-semibold">
                              Oferta: {selectedLead.ofertaValor.titulo}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Score de Qualidade da Personalização (Módulo 9) */}
                      {selectedLead.qualidadeAbordagem && (
                        <div className="bg-black/30 p-3.5 rounded-xl border border-white/10 text-xs space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-white">Indicador de Qualidade da Personalização (Módulo 9)</span>
                            <span className={`px-2.5 py-0.5 rounded-full font-bold border ${qualityBadge(selectedLead.qualidadeAbordagem).cls}`}>
                              {selectedLead.qualidadeAbordagem.score}/100 pts
                            </span>
                          </div>
                          <div className="grid grid-cols-5 gap-2 text-[11px] text-center">
                            <div className="bg-white/5 p-1.5 rounded">Pesquisa<br /><strong>{selectedLead.qualidadeAbordagem.breakdown?.pesquisaEmpresa}/20</strong></div>
                            <div className="bg-white/5 p-1.5 rounded">Oportunid.<br /><strong>{selectedLead.qualidadeAbordagem.breakdown?.identificacaoOportunidade}/20</strong></div>
                            <div className="bg-white/5 p-1.5 rounded">Personaliz.<br /><strong>{selectedLead.qualidadeAbordagem.breakdown?.personalizacaoMensagem}/20</strong></div>
                            <div className="bg-white/5 p-1.5 rounded">Aderência<br /><strong>{selectedLead.qualidadeAbordagem.breakdown?.aderenciaSolucao}/20</strong></div>
                            <div className="bg-white/5 p-1.5 rounded">Clareza<br /><strong>{selectedLead.qualidadeAbordagem.breakdown?.clarezaNaturalidade}/20</strong></div>
                          </div>
                          {selectedLead.qualidadeAbordagem.issues?.length > 0 && (
                            <p className="text-amber-300 text-[11px]">
                              Pontos de revisão: {selectedLead.qualidadeAbordagem.issues.join(' • ')}
                            </p>
                          )}
                        </div>
                      )}

                      {/* PACOTE COPYWRITER B2B (SEÇÃO 7: 6 ENTREGAS + 5 ABORDAGENS DISTINTAS) */}
                      {selectedLead.pacoteCopywriter && (
                        <div className="bg-purple-950/20 border border-purple-500/25 rounded-xl p-3.5 space-y-3 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-purple-200">✍️ Copywriter B2B — 5 Abordagens Distintas & Estratégia</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30">
                              Melhor Ângulo: {selectedLead.pacoteCopywriter.estrategiaEscolhida?.nome}
                            </span>
                          </div>

                          <div className="space-y-1 text-[11px] text-gray-300 bg-black/30 p-2.5 rounded-lg border border-white/5">
                            <p><strong className="text-cyan-300">1. Resumo da Pesquisa:</strong> {selectedLead.pacoteCopywriter.resumoPesquisa}</p>
                            <p><strong className="text-amber-300">2. Oportunidade:</strong> {selectedLead.pacoteCopywriter.oportunidadeIdentificada}</p>
                            <p><strong className="text-purple-300">3. Por que este ângulo:</strong> {selectedLead.pacoteCopywriter.estrategiaEscolhida?.porQue}</p>
                            <p><strong className="text-emerald-300">6. Próxima Pergunta (se responder positivo):</strong> "{selectedLead.pacoteCopywriter.proximaPergunta}"</p>
                          </div>

                          <div className="space-y-2">
                            <p className="text-[11px] font-bold text-gray-300">4 & 5. Cinco Abordagens Diferentes (clique para usar qualquer uma):</p>
                            {(selectedLead.pacoteCopywriter.cincoAbordagens || []).map((ab) => {
                              const isCurrent = draftOutreachMsg.trim() === ab.mensagem.trim();
                              return (
                                <div
                                  key={ab.indice}
                                  className={`p-2.5 rounded-xl border transition-all ${
                                    isCurrent
                                      ? 'bg-emerald-500/15 border-emerald-500/40'
                                      : 'bg-black/40 border-white/10 hover:border-purple-500/40'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <span className="font-bold text-[11px] text-purple-200">
                                      Opção {ab.indice} — {ab.estrategiaNome} <span className="text-gray-400 font-normal">({ab.qualidadeScore}/100 pts)</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setDraftOutreachMsg(ab.mensagem)}
                                      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${
                                        isCurrent
                                          ? 'bg-emerald-600 text-white border-emerald-400'
                                          : 'bg-purple-600/30 text-purple-200 border-purple-500/40 hover:bg-purple-600/50'
                                      }`}
                                    >
                                      {isCurrent ? '✓ Selecionada' : 'Usar esta abordagem'}
                                    </button>
                                  </div>
                                  <p className="text-[11px] text-gray-200 leading-relaxed">{ab.mensagem}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Mensagem D1 Editável + Aprovação */}
                      <div className="space-y-2">
                        <label className="block text-xs font-bold text-gray-300">
                          Mensagem Dia 1 ({selectedLead.estrategiaAbordagem?.nome || 'Personalizada'}):
                        </label>
                        <textarea
                          rows={4}
                          value={draftOutreachMsg}
                          onChange={e => setDraftOutreachMsg(e.target.value)}
                          className="w-full bg-black/50 border border-white/15 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-purple-500"
                        />
                        <button
                          onClick={() => approveAndActivateCadence(selectedLead.id)}
                          disabled={approvingOutreach}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-2"
                        >
                          <CheckCircle2 size={14} /> {approvingOutreach ? 'Validando...' : 'Aprovar Abordagem & Ativar Cadência D1–D21'}
                        </button>
                      </div>

                      {/* Cadência Inteligente D1 a D21 */}
                      {selectedLead.cadencia?.etapas && (
                        <div className="space-y-2 pt-2 border-t border-white/10">
                          <p className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                            <Layers size={14} /> Cadência Inteligente Configurada (Interrompe imediatamente ao responder)
                          </p>
                          <div className="space-y-2">
                            {selectedLead.cadencia.etapas.map(st => (
                              <div key={st.key} className="p-2.5 rounded-xl bg-black/30 border border-white/5 text-xs">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="font-bold text-purple-300">{st.label}</span>
                                  <span className="text-[10px] text-gray-400">
                                    {st.sent ? `✅ Enviado em ${new Date(st.sentAt).toLocaleDateString('pt-BR')}` : st.goal}
                                  </span>
                                </div>
                                <p className="text-gray-300 text-[11px] leading-relaxed">{st.message}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: APRENDIZADO E OTIMIZAÇÃO (MÓDULO 11) */}
      {subTab === 'learning' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <KpiBox label="Empresas Pesquisadas" value={learning?.overview?.totalResearched ?? 0} sub="Dossiê público salvo" color="cyan" icon={<Search size={15} />} />
            <KpiBox label="Aptas 80–100 pts" value={learning?.overview?.totalApproved80Plus ?? 0} sub="Alta personalização" color="emerald" icon={<ShieldCheck size={15} />} />
            <KpiBox label="Em Revisão Humana" value={learning?.overview?.totalPendingReview ?? 0} sub="Abaixo de 80 pts" color="amber" icon={<Eye size={15} />} />
            <KpiBox label="Respostas Negativas" value={learning?.overview?.negativeResponses ?? 0} sub="Sem interesse" color="rose" icon={<XCircle size={15} />} />
            <KpiBox label="Bloqueios / Opt-outs" value={learning?.overview?.blocksAndOptOuts ?? 0} sub="Descadastro imediato" color="red" icon={<Pause size={15} />} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Performance por Estratégia A-H */}
            <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                <BarChart2 size={16} className="text-purple-400" /> Taxa de Resposta por Estratégia (A–H)
              </h3>
              <div className="space-y-2.5 text-xs">
                {(learning?.byStrategy || []).map(st => (
                  <div key={st.id} className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-gray-200">{st.name}</p>
                      <p className="text-[11px] text-gray-500">
                        Enviadas: {st.sent} • Respostas: {st.replied} • Qualificados: {st.qualified} • Prévias: {st.previews} • Reuniões: {st.meetings}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-purple-500/15 text-purple-300 font-bold">
                      {st.responseRate}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Performance por Segmento, Personalização e Etapa da Cadência */}
            <div className="space-y-5">
              <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-white mb-3">Taxa de Resposta por Nível de Personalização</h3>
                <div className="space-y-2 text-xs">
                  {(learning?.byPersonalizationTier || []).map((t, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/5">
                      <div>
                        <p className="font-semibold text-gray-200">{t.label}</p>
                        <p className="text-[11px] text-gray-500">Enviadas: {t.sent} • Respostas: {t.replied} • Qualificados: {t.qualified}</p>
                      </div>
                      <span className="font-bold text-emerald-300">{t.responseRate}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-white mb-3">Conversão por Etapa da Cadência (D1–D21)</h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                  {(learning?.byCadenceStep || []).map(cs => (
                    <div key={cs.key} className="p-2.5 rounded-xl bg-black/30 border border-white/5">
                      <p className="font-bold text-cyan-300">{cs.key}</p>
                      <p className="text-sm font-bold text-white mt-0.5">{cs.sent}</p>
                      <p className="text-[10px] text-emerald-400">{cs.convertedToReply} resp.</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#121218] border border-white/5 rounded-2xl p-5">
                <h3 className="text-sm font-bold text-white mb-3">Taxa de Conexão por Segmento</h3>
                <div className="space-y-1.5 max-h-44 overflow-y-auto text-xs">
                  {(learning?.bySegment || []).map((sg, i) => (
                    <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-black/30">
                      <span className="capitalize text-gray-300">{sg.segment} ({sg.sent} env.)</span>
                      <span className="font-bold text-purple-300">{sg.responseRate}% resp.</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SIMULADOR CONTEXTUAL */}
      {subTab === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-[#121218] border border-white/5 rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-purple-300">1. Escolha um Perfil de Empresa</h3>
              <div className="space-y-2">
                {SIMULATION_PRESETS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => startSimulation(p)}
                    className={`w-full text-left p-3 rounded-xl border text-xs font-bold transition-all ${
                      simPreset.id === p.id
                        ? 'bg-purple-600/25 border-purple-500 text-white'
                        : 'bg-black/30 border-white/5 text-gray-400 hover:text-white'
                    }`}
                  >
                    {p.label}
                    <p className="text-[11px] font-normal text-gray-400 mt-0.5">{p.lead.nome} • {p.lead.cidade}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#121218] border border-white/5 rounded-2xl p-4 space-y-2 text-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 mb-2">Estado de Pesquisa & CRM</h3>
              <div className="flex justify-between"><span className="text-gray-400">Qualidade D1:</span> <strong className="text-emerald-300">{simLeadState.qualidadeAbordagem?.score ?? '—'}/100</strong></div>
              <div className="flex justify-between"><span className="text-gray-400">Estratégia:</span> <strong className="text-purple-300">{simLeadState.estrategiaAbordagem?.id || '—'}</strong></div>
              <div className="flex justify-between"><span className="text-gray-400">Score Lead:</span> <strong className="text-white">{simLeadState.pontuacao ?? 0} / 100</strong></div>
              <div className="flex justify-between"><span className="text-gray-400">Etapa:</span> <strong className="text-cyan-300">{simLeadState.etapaFunil || 'PRIMEIRA_ABORDAGEM'}</strong></div>
              <div className="pt-1 border-t border-white/5"><span className="text-gray-400">Dor:</span> <span className="text-amber-300">{simLeadState.principalDor || '—'}</span></div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-[#121218] border border-white/5 rounded-2xl flex flex-col h-[560px] overflow-hidden">
            <div className="p-4 border-b border-white/5 bg-black/30 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-white">Simulação Completa (Pesquisa D1 → Conversão Contextual) — {simLeadState.nome}</p>
                <p className="text-[11px] text-gray-400">Veja a abordagem pesquisada iniciar a conversa e transicionar ao responder</p>
              </div>
              <button onClick={() => startSimulation(simPreset)} className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold">
                Reiniciar
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {simMessages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'assistant' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'assistant'
                      ? 'bg-emerald-600/30 border border-emerald-500/30 text-white'
                      : 'bg-white/10 border border-white/10 text-gray-100'
                  }`}>
                    {m.content}
                    {m.intent && <p className="text-[10px] text-emerald-300/70 mt-1">Motor: {m.intent}</p>}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-4 py-2 border-t border-white/5 bg-black/20 flex flex-wrap gap-1.5">
              {[
                'Concentramos tudo direto nas mensagens',
                'Sim, sou eu que cuido',
                'Não, fazemos tudo por aqui mesmo',
                'Hoje trabalhamos mais pelo iFood',
                'Gostaria de ver a prévia sim!',
                'Já tenho site',
                'Você mandou para a pessoa errada, esse número é pessoal'
              ].map((quick, i) => (
                <button
                  key={i}
                  onClick={() => sendSimReply(quick)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-purple-500/20 border border-white/10 text-[11px] text-gray-300"
                >
                  {quick}
                </button>
              ))}
            </div>

            <div className="p-3 border-t border-white/10 bg-black/40 flex gap-2">
              <input
                type="text"
                value={simInput}
                onChange={e => setSimInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendSimReply()}
                placeholder="Digite como se fosse o empresário..."
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
              />
              <button
                onClick={() => sendSimReply()}
                disabled={simSending}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold flex items-center gap-1.5"
              >
                <Send size={14} /> Enviar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: GOOGLE CALENDAR */}
      {subTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={saveCalendarSettings} className="lg:col-span-7 bg-[#121218] border border-white/5 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar size={18} className="text-cyan-400" /> Conexão Google Calendar & Tabela Comercial
            </h3>
            <label className="flex items-center gap-3 p-3 rounded-xl bg-black/30 border border-white/10 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(calState.config?.googleCalendarEnabled)}
                onChange={e => setCalState(s => ({ ...s, config: { ...s.config, googleCalendarEnabled: e.target.checked } }))}
                className="w-4 h-4 accent-purple-500"
              />
              <span className="text-xs font-semibold text-white">
                Ativar sugestão de até 3 horários reais livres na agenda (Seg–Sex: 10:00, 14:30, 16:30)
              </span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">URL iCal do Google Calendar (.ics opcional)</label>
              <input
                type="url"
                value={calState.config?.googleCalendarIcsUrl || ''}
                onChange={e => setCalState(s => ({ ...s, config: { ...s.config, googleCalendarIcsUrl: e.target.value } }))}
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1">Tabela Comercial Autorizada</label>
              <input
                type="text"
                value={calState.config?.commercialPriceTable || ''}
                onChange={e => setCalState(s => ({ ...s, config: { ...s.config, commercialPriceTable: e.target.value } }))}
                placeholder="Ex: Catálogos e Páginas a partir de R$ 800; Sistemas sob escopo"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500"
              />
            </div>

            {/* LINKS DE MODELOS PRONTOS POR NICHO */}
            <div className="pt-4 border-t border-white/10 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-emerald-300">🔗 Links de Modelos Prontos por Nicho (Envio Automático no WhatsApp)</h4>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Quando o cliente responder "sim", "pode sim" ou "como seria?", o bot identifica o segmento automaticamente e envia o link correspondente abaixo.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { key: 'hamburgueria', label: '🍔 Hamburgueria' },
                  { key: 'pizzaria', label: '🍕 Pizzaria' },
                  { key: 'acai', label: '🍧 Açaí / Sorveteria' },
                  { key: 'restaurante', label: '🍽️ Restaurante / Delivery' },
                  { key: 'sushi', label: '🍣 Sushi / Comida Japonesa' },
                  { key: 'padaria', label: '🥐 Padaria / Confeitaria / Café' },
                  { key: 'tabacaria', label: '🚬 Tabacaria / Adega' },
                  { key: 'barbearia', label: '💈 Barbearia / Salão' },
                  { key: 'clinica', label: '🏥 Clínica / Estética' },
                  { key: 'academia', label: '🏋️ Academia / Studio' },
                  { key: 'imobiliaria', label: '🏠 Imobiliária' },
                  { key: 'energia_solar', label: '☀️ Energia Solar' },
                  { key: 'geral', label: '🌐 Modelo Geral (Fallback)' }
                ].map(item => (
                  <div key={item.key}>
                    <label className="block text-[11px] font-semibold text-gray-300 mb-1">{item.label}</label>
                    <input
                      type="url"
                      value={calState.config?.demoLinksByNiche?.[item.key] || ''}
                      onChange={e => setCalState(s => ({
                        ...s,
                        config: {
                          ...s.config,
                          demoLinksByNiche: {
                            ...(s.config?.demoLinksByNiche || {}),
                            [item.key]: e.target.value
                          }
                        }
                      }))}
                      placeholder="https://seusite.com.br/modelo..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                ))}
              </div>
            </div>

            {calSavedMsg && <p className="text-xs text-emerald-400 font-semibold">{calSavedMsg}</p>}

            <button
              type="submit"
              disabled={savingCal}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 hover:opacity-95 text-xs font-bold"
            >
              {savingCal ? 'Salvando...' : 'Salvar Configuração'}
            </button>
          </form>

          <div className="lg:col-span-5 bg-[#121218] border border-white/5 rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">Próximos 3 Horários Reais Disponíveis</h3>
            {!calState.connected ? (
              <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/20 p-3 rounded-xl">
                Agenda ainda não ativada — a IA pergunta a disponibilidade do empresário sem inventar horários.
              </p>
            ) : (
              <div className="space-y-2">
                {(calState.nextSlots || []).map((s, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs font-semibold text-cyan-200">
                    Opção {idx + 1}: {s.label}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
