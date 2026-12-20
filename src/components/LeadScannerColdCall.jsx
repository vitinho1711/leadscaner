import React, { useState, useEffect, useMemo } from 'react';
import {
  PhoneCall, PhoneOutgoing, Sparkles, Calendar, Clock, CheckCircle2, XCircle,
  Search, Plus, Trash2, History, ShieldAlert, RefreshCw, MessageSquare,
  Globe, MapPin, User, HelpCircle, ShieldOff, Loader2, ChevronRight,
  ExternalLink, ListChecks, Ban
} from 'lucide-react';
import Instagram from './InstagramIcon';

const STATUS_OPTIONS = [
  'Pendente',
  'Ligando',
  'Não Atendeu',
  'Responsável Encontrado',
  'Interessado',
  'Retornar Depois',
  'Reunião Agendada',
  'Sem Interesse',
  'Convertido'
];

const STATUS_BADGE = {
  'Pendente': 'bg-gray-500/15 text-gray-300 border-white/10',
  'Ligando': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'Não Atendeu': 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  'Responsável Encontrado': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  'Interessado': 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  'Retornar Depois': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Reunião Agendada': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'Sem Interesse': 'bg-red-500/15 text-red-300 border-red-500/30',
  'Convertido': 'bg-green-500/25 text-green-300 border-green-500/40'
};

export default function LeadScannerColdCall() {
  const [subTab, setSubTab] = useState('cockpit'); // cockpit | agenda | historico
  const [leads, setLeads] = useState([]);
  const [overview, setOverview] = useState({ stats: {}, campaigns: [], upcomingSchedule: [], recentLogs: [] });
  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [originFilter, setOriginFilter] = useState('all'); // all | google_maps | instagram
  const [nicheFilter, setNicheFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeCampaignId, setActiveCampaignId] = useState('');

  // Criação de campanha
  const [selectedForCampaign, setSelectedForCampaign] = useState(new Set());
  const [newCampaignName, setNewCampaignName] = useState('');
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  // Lead ativo no cockpit
  const [activeLeadId, setActiveLeadId] = useState(null);
  const [scriptTab, setScriptTab] = useState('script'); // script | perguntas | objecoes | fechamento
  const [scriptKit, setScriptKit] = useState(null);
  const [loadingScript, setLoadingScript] = useState(false);
  const [leadHistory, setLeadHistory] = useState([]);

  // Formulário de registro da chamada
  const [callStatus, setCallStatus] = useState('Pendente');
  const [callNotes, setCallNotes] = useState('');
  const [decisionMaker, setDecisionMaker] = useState('');
  const [callbackAt, setCallbackAt] = useState('');
  const [meetingAt, setMeetingAt] = useState('');
  const [blockOptOut, setBlockOptOut] = useState(false);
  const [savingLog, setSavingLog] = useState(false);
  const [dialInfo, setDialInfo] = useState(null);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [resLeads, resOv] = await Promise.all([
        fetch('/api/leads?t=' + Date.now(), { headers: getAuthHeaders() }),
        fetch('/api/cold-call/overview?t=' + Date.now(), { headers: getAuthHeaders() })
      ]);
      const jLeads = await resLeads.json();
      const jOv = await resOv.json();

      const loadedLeads = (jLeads.data || []).map(l => ({
        ...l,
        origem: l.origem || (l.instagramHandle ? 'instagram' : 'google_maps'),
        coldCallStatus: l.coldCallStatus || 'Pendente'
      }));
      setLeads(loadedLeads);
      if (jOv.success) setOverview(jOv);

      // Pré-seleção vinda do Instagram Scanner ou CRM
      const pre = sessionStorage.getItem('preSelectedColdCallLeads');
      if (pre) {
        try {
          const ids = JSON.parse(pre);
          if (Array.isArray(ids) && ids.length > 0) {
            setSelectedForCampaign(new Set(ids));
            setActiveLeadId(ids[0]);
          }
        } catch {}
        sessionStorage.removeItem('preSelectedColdCallLeads');
      } else if (!activeLeadId && loadedLeads.length > 0) {
        const firstCallable = loadedLeads.find(l => !l.doNotContact && hasValidPhone(l));
        if (firstCallable) setActiveLeadId(firstCallable.id);
      }
    } catch (e) {
      console.error('Erro ao carregar Central de Cold Call:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const hasValidPhone = (lead) => {
    const raw = (lead?.telefone && lead.telefone !== 'não informado') ? lead.telefone : lead?.whatsapp;
    return String(raw || '').replace(/\D/g, '').length >= 8;
  };

  const activeCampaign = useMemo(
    () => (overview.campaigns || []).find(c => c.id === activeCampaignId) || null,
    [overview.campaigns, activeCampaignId]
  );

  const filteredLeads = useMemo(() => {
    return leads.filter(l => {
      if (activeCampaign && !activeCampaign.leadIds.includes(l.id)) return false;
      if (originFilter !== 'all' && l.origem !== originFilter) return false;
      if (statusFilter !== 'all' && (l.coldCallStatus || 'Pendente') !== statusFilter) return false;
      if (minScore > 0 && (Number(l.score) || 0) < minScore) return false;
      if (nicheFilter.trim() && !(l.nicho || '').toLowerCase().includes(nicheFilter.toLowerCase())) return false;
      if (cityFilter.trim() && !(l.cidade || '').toLowerCase().includes(cityFilter.toLowerCase())) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${l.nome || ''} ${l.nicho || ''} ${l.cidade || ''} ${l.telefone || ''} ${l.whatsapp || ''} ${l.instagramHandle || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, activeCampaign, originFilter, statusFilter, minScore, nicheFilter, cityFilter, searchTerm]);

  const activeLead = useMemo(
    () => leads.find(l => l.id === activeLeadId) || null,
    [leads, activeLeadId]
  );

  // Carrega script e histórico sempre que trocar o lead ativo
  useEffect(() => {
    if (!activeLead) {
      setScriptKit(null);
      setLeadHistory([]);
      return;
    }
    setCallStatus(activeLead.coldCallStatus || 'Pendente');
    setCallNotes('');
    setDecisionMaker(activeLead.contato || '');
    setCallbackAt(activeLead.nextFollowUpAt ? activeLead.nextFollowUpAt.slice(0, 16) : '');
    setMeetingAt(activeLead.meetingScheduledAt ? activeLead.meetingScheduledAt.slice(0, 16) : '');
    setBlockOptOut(Boolean(activeLead.doNotContact));
    setDialInfo(null);

    fetchScript(activeLead.id, false);
    fetch(`/api/cold-call/history/${activeLead.id}`, { headers: getAuthHeaders() })
      .then(r => r.json())
      .then(j => { if (j.success) setLeadHistory(j.data || []); })
      .catch(() => setLeadHistory([]));
  }, [activeLeadId]);

  const fetchScript = async (leadId, refresh = false) => {
    setLoadingScript(true);
    try {
      const res = await fetch(`/api/cold-call/script/${leadId}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ refresh })
      });
      const json = await res.json();
      if (json.success) setScriptKit(json.kit);
    } catch {} finally {
      setLoadingScript(false);
    }
  };

  const handleDial = async (force = false) => {
    if (!activeLead) return;
    try {
      const res = await fetch(`/api/cold-call/dial/${activeLead.id}`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ force })
      });
      const json = await res.json();
      if (res.status === 409 && json.code === 'FREQUENCY_LIMIT') {
        if (window.confirm(`${json.error}\n\nDeseja prosseguir com uma nova tentativa mesmo assim?`)) {
          return handleDial(true);
        }
        return;
      }
      if (!res.ok || json.error) {
        alert(json.error || 'Não foi possível iniciar a ligação.');
        return;
      }
      setDialInfo(json);
      setCallStatus('Ligando');
      setLeads(prev => prev.map(l => l.id === activeLead.id ? { ...l, coldCallStatus: 'Ligando' } : l));
      // Abre discador nativo / softphone / VoIP configurado no sistema
      if (json.telUri) {
        window.location.href = json.telUri;
      }
    } catch {
      alert('Erro de conexão ao iniciar ligação.');
    }
  };

  const handleSaveCallLog = async (advanceNext = false) => {
    if (!activeLead) return;
    setSavingLog(true);
    try {
      const res = await fetch('/api/cold-call/log', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          leadId: activeLead.id,
          campaignId: activeCampaignId || null,
          status: callStatus,
          notes: callNotes,
          decisionMakerName: decisionMaker,
          callbackAt: callStatus === 'Retornar Depois' && callbackAt ? new Date(callbackAt).toISOString() : null,
          meetingAt: callStatus === 'Reunião Agendada' && meetingAt ? new Date(meetingAt).toISOString() : null,
          doNotContact: blockOptOut || callStatus === 'Sem Interesse'
        })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        alert(json.error || 'Erro ao salvar resultado da ligação.');
        return;
      }
      await loadAll();
      if (advanceNext) {
        const curIdx = filteredLeads.findIndex(l => l.id === activeLead.id);
        const nextLead = filteredLeads.slice(curIdx + 1).find(l => !l.doNotContact && hasValidPhone(l));
        if (nextLead) setActiveLeadId(nextLead.id);
      }
    } catch {
      alert('Erro de conexão ao registrar ligação.');
    } finally {
      setSavingLog(false);
    }
  };

  const handleCreateCampaign = async () => {
    const ids = selectedForCampaign.size > 0
      ? Array.from(selectedForCampaign)
      : filteredLeads.filter(l => !l.doNotContact && hasValidPhone(l)).map(l => l.id);
    if (ids.length === 0) return alert('Nenhum lead com telefone válido selecionado para a campanha.');
    setCreatingCampaign(true);
    try {
      const res = await fetch('/api/cold-call/campaigns', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: newCampaignName.trim() || `Campanha ${nicheFilter || 'Geral'} (${ids.length} leads)`,
          leadIds: ids,
          niche: nicheFilter,
          city: cityFilter
        })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        alert(json.error || 'Erro ao criar campanha.');
      } else {
        setNewCampaignName('');
        setSelectedForCampaign(new Set());
        setActiveCampaignId(json.campaign.id);
        await loadAll();
      }
    } catch {
      alert('Erro ao criar campanha de Cold Call.');
    } finally {
      setCreatingCampaign(false);
    }
  };

  const handleDeleteCampaign = async (id) => {
    if (!window.confirm('Excluir esta campanha de ligações? (Os leads permanecem no CRM)')) return;
    await fetch(`/api/cold-call/campaigns/${id}`, { method: 'DELETE', headers: getAuthHeaders() });
    if (activeCampaignId === id) setActiveCampaignId('');
    loadAll();
  };

  const handleToggleOptOut = async (lead) => {
    const nextState = !lead.doNotContact;
    await fetch(`/api/cold-call/opt-out/${lead.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ doNotContact: nextState })
    });
    loadAll();
  };

  const toggleLeadCheckbox = (id) => {
    setSelectedForCampaign(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const stats = overview.stats || {};

  return (
    <div className="animate-fade-in text-white space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500/30 to-emerald-600/30 border border-amber-500/30 text-amber-300">
              <PhoneCall size={24} />
            </div>
            Central de Cold Call
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Campanhas de prospecção ativa por telefone com scripts, perguntas de diagnóstico e quebra de objeções do motor ALPHA VORTEX.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('cockpit')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${subTab === 'cockpit' ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'}`}
          >
            📞 Cockpit & Campanhas
          </button>
          <button
            onClick={() => setSubTab('agenda')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${subTab === 'agenda' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'}`}
          >
            📅 Agenda ({(overview.upcomingSchedule || []).length})
          </button>
          <button
            onClick={() => setSubTab('historico')}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${subTab === 'historico' ? 'bg-purple-500/20 text-purple-300 border-purple-500/40' : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'}`}
          >
            📜 Histórico ({(overview.recentLogs || []).length})
          </button>
          <button onClick={loadAll} className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10" title="Atualizar">
            <RefreshCw size={15} className={loading ? 'animate-spin text-amber-400' : 'text-gray-300'} />
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-[#121216] border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-gray-400">Ligações Registradas</p>
          <p className="text-2xl font-bold text-white mt-1">{stats.totalCalls || 0}</p>
        </div>
        <div className="bg-[#121216] border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-gray-400">Decisores Alcançados</p>
          <p className="text-2xl font-bold text-cyan-400 mt-1">{stats.answeredDecisionMaker || 0}</p>
        </div>
        <div className="bg-[#121216] border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-gray-400">Retornos Agendados</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{stats.callbacksScheduled || 0}</p>
        </div>
        <div className="bg-[#121216] border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-gray-400">Reuniões Agendadas</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.meetingsScheduled || 0}</p>
        </div>
        <div className="bg-[#121216] border border-white/5 rounded-xl p-4">
          <p className="text-[11px] text-gray-400">Convertidos</p>
          <p className="text-2xl font-bold text-green-400 mt-1">{stats.converted || 0}</p>
        </div>
      </div>

      {/* SUBTAB 1: COCKPIT & CAMPANHAS */}
      {subTab === 'cockpit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Coluna Esquerda: Filtros, Campanhas e Lista de Leads */}
          <div className="lg:col-span-5 space-y-4">
            {/* Campanhas de Ligação */}
            <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                  <ListChecks size={14} /> Campanhas de Ligações
                </h2>
                {activeCampaignId && (
                  <button onClick={() => setActiveCampaignId('')} className="text-[11px] text-gray-400 hover:text-white">
                    Ver todos os leads
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCampaignName}
                  onChange={e => setNewCampaignName(e.target.value)}
                  placeholder="Nome da nova campanha..."
                  className="flex-1 px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500/50"
                />
                <button
                  onClick={handleCreateCampaign}
                  disabled={creatingCampaign}
                  className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-white border border-amber-500/30 text-xs font-bold flex items-center gap-1 transition"
                >
                  <Plus size={14} /> Criar ({selectedForCampaign.size || filteredLeads.filter(l => !l.doNotContact && hasValidPhone(l)).length})
                </button>
              </div>

              {(overview.campaigns || []).length > 0 && (
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {overview.campaigns.map(c => (
                    <div
                      key={c.id}
                      onClick={() => setActiveCampaignId(c.id === activeCampaignId ? '' : c.id)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer border transition ${activeCampaignId === c.id ? 'bg-amber-500/15 border-amber-500/40 text-amber-200' : 'bg-black/30 border-white/5 text-gray-300 hover:bg-white/5'}`}
                    >
                      <span className="truncate font-medium">{c.name} ({c.leadIds.length} leads)</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteCampaign(c.id); }}
                        className="text-gray-500 hover:text-red-400 p-1"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Filtros */}
            <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 space-y-2.5">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar empresa, telefone, @instagram..."
                  className="w-full pl-9 pr-3 py-2 bg-black/50 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500/50"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={nicheFilter}
                  onChange={e => setNicheFilter(e.target.value)}
                  placeholder="Filtrar nicho..."
                  className="px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-xs text-white"
                />
                <input
                  type="text"
                  value={cityFilter}
                  onChange={e => setCityFilter(e.target.value)}
                  placeholder="Filtrar cidade..."
                  className="px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-xs text-white"
                />
                <select
                  value={originFilter}
                  onChange={e => setOriginFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-xs text-white"
                >
                  <option value="all">Todas Origens</option>
                  <option value="google_maps">Google Maps</option>
                  <option value="instagram">Instagram</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-black/50 border border-white/10 rounded-lg text-xs text-white"
                >
                  <option value="all">Todos Status</option>
                  {STATUS_OPTIONS.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <div className="flex items-center justify-between text-[11px] text-gray-400">
                <span>Score mínimo: <strong className="text-white">{minScore}</strong></span>
                <input type="range" min={0} max={90} step={10} value={minScore} onChange={e => setMinScore(Number(e.target.value))} className="w-36 accent-amber-500" />
              </div>
            </div>

            {/* Fila de Leads */}
            <div className="bg-[#121216] border border-white/10 rounded-2xl p-3 space-y-2 max-h-[480px] overflow-y-auto">
              <p className="text-[11px] text-gray-400 px-1 font-semibold">
                Fila de Prospecção ({filteredLeads.length} leads)
              </p>
              {filteredLeads.length === 0 ? (
                <p className="text-xs text-gray-500 text-center py-8">Nenhum lead encontrado com os filtros atuais.</p>
              ) : (
                filteredLeads.map(l => {
                  const isActive = l.id === activeLeadId;
                  const callable = hasValidPhone(l);
                  return (
                    <div
                      key={l.id}
                      onClick={() => setActiveLeadId(l.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${isActive ? 'bg-amber-500/15 border-amber-500/50' : 'bg-black/30 border-white/5 hover:border-white/15'}`}
                    >
                      <input
                        type="checkbox"
                        checked={selectedForCampaign.has(l.id)}
                        onClick={e => e.stopPropagation()}
                        onChange={() => toggleLeadCheckbox(l.id)}
                        className="mt-1 accent-amber-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-white truncate">{l.nome}</p>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full border font-bold shrink-0 ${STATUS_BADGE[l.coldCallStatus || 'Pendente']}`}>
                            {l.coldCallStatus || 'Pendente'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-400 flex-wrap">
                          <span className={l.origem === 'instagram' ? 'text-pink-400 font-semibold' : 'text-blue-400 font-semibold'}>
                            {l.origem === 'instagram' ? 'Instagram' : 'Google Maps'}
                          </span>
                          <span>• {l.nicho || 'Serviços'}</span>
                          <span>• Score {l.score || 0}</span>
                        </div>
                        <div className="flex items-center justify-between mt-1 text-[11px]">
                          <span className={callable ? 'text-emerald-400 font-mono' : 'text-gray-500'}>
                            {callable ? (l.telefone || l.whatsapp) : 'Sem telefone'}
                          </span>
                          {l.doNotContact && (
                            <span className="text-[10px] text-red-400 font-bold flex items-center gap-1">
                              <Ban size={10} /> Bloqueado
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna Direita: Cockpit de Ligação + ALPHA VORTEX IA */}
          <div className="lg:col-span-7 space-y-4">
            {activeLead ? (
              <>
                {/* Card da Empresa + Botão Ligar */}
                <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-xl font-bold text-white">{activeLead.nome}</h2>
                        <span className={`text-[10px] px-2.5 py-0.5 rounded-full border font-bold ${STATUS_BADGE[activeLead.coldCallStatus || 'Pendente']}`}>
                          {activeLead.coldCallStatus || 'Pendente'}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${activeLead.origem === 'instagram' ? 'bg-pink-500/15 text-pink-300 border-pink-500/30' : 'bg-blue-500/15 text-blue-300 border-blue-500/30'}`}>
                          {activeLead.origem === 'instagram' ? 'Instagram' : 'Google Maps'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400 flex-wrap">
                        <span className="flex items-center gap-1"><MapPin size={12} /> {activeLead.cidade || 'Não informado'}</span>
                        <span>Nicho: <strong className="text-gray-200">{activeLead.nicho || 'Serviços'}</strong></span>
                        <span>Score: <strong className="text-emerald-400">{activeLead.score || 0}</strong></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleDial(false)}
                        disabled={activeLead.doNotContact || !hasValidPhone(activeLead)}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold shadow-lg shadow-emerald-600/25 disabled:opacity-40 transition"
                      >
                        <PhoneOutgoing size={16} /> Ligar Agora
                      </button>
                      <button
                        onClick={() => handleToggleOptOut(activeLead)}
                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition ${activeLead.doNotContact ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-red-500/15 text-red-300 border-red-500/30 hover:bg-red-500 hover:text-white'}`}
                        title="Bloqueio de contato comercial (Opt-out)"
                      >
                        {activeLead.doNotContact ? 'Desbloquear' : 'Opt-out'}
                      </button>
                    </div>
                  </div>

                  {activeLead.doNotContact && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                      <ShieldAlert size={16} />
                      <span><strong>Contato Bloqueado (Opt-out):</strong> {activeLead.doNotContactReason || 'Não deseja novas abordagens.'}</span>
                    </div>
                  )}

                  {dialInfo && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-center justify-between">
                      <span>📞 Discagem iniciada para <strong>{dialInfo.dialNumber}</strong> {dialInfo.voipTriggered ? '(Webhook VoIP acionado)' : '(via discador tel:)'}</span>
                      <a href={dialInfo.telUri} className="underline font-bold">Abrir discador novamente</a>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5">
                      <span className="text-[10px] text-gray-500 block">Telefone / WhatsApp</span>
                      <span className="text-emerald-300 font-mono font-semibold">{activeLead.telefone || activeLead.whatsapp || 'não informado'}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 truncate">
                      <span className="text-[10px] text-gray-500 block">Website</span>
                      {activeLead.hasSite && activeLead.site && activeLead.site !== 'não informado' ? (
                        <a href={activeLead.site} target="_blank" rel="noreferrer" className="text-blue-300 hover:underline flex items-center gap-1 truncate">
                          <Globe size={11} /> {activeLead.site}
                        </a>
                      ) : (
                        <span className="text-amber-300 font-semibold">Sem site próprio</span>
                      )}
                    </div>
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/5 truncate">
                      <span className="text-[10px] text-gray-500 block">Instagram</span>
                      {activeLead.instagram ? (
                        <a href={activeLead.instagram} target="_blank" rel="noreferrer" className="text-pink-300 hover:underline flex items-center gap-1 truncate">
                          <Instagram size={11} /> {activeLead.instagramHandle || activeLead.instagram}
                        </a>
                      ) : (
                        <span className="text-gray-500">Não informado</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Kit ALPHA VORTEX IA para Ligação */}
                <div className="bg-[#121216] border border-purple-500/25 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles size={16} className="text-purple-400" />
                      <h3 className="text-sm font-bold text-white">Roteiro Inteligente — ALPHA VORTEX IA</h3>
                    </div>
                    <button
                      onClick={() => fetchScript(activeLead.id, true)}
                      disabled={loadingScript}
                      className="text-xs px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 text-purple-200 border border-purple-500/30 flex items-center gap-1.5 font-semibold"
                    >
                      {loadingScript ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                      Regenerar Script
                    </button>
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    {[
                      { id: 'script', label: 'Script & Prévia Gratuita' },
                      { id: 'perguntas', label: 'Perguntas de Diagnóstico' },
                      { id: 'objecoes', label: 'Quebra de Objeções' },
                      { id: 'fechamento', label: 'Fechar Reunião' }
                    ].map(t => (
                      <button
                        key={t.id}
                        onClick={() => setScriptTab(t.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${scriptTab === t.id ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-400 hover:text-white'}`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {loadingScript ? (
                    <div className="py-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin text-purple-400" /> Gerando roteiro personalizado com ALPHA VORTEX...
                    </div>
                  ) : scriptKit ? (
                    <div className="space-y-3 text-xs leading-relaxed">
                      {scriptTab === 'script' && (
                        <>
                          <div className="p-3.5 rounded-xl bg-black/40 border border-white/5">
                            <p className="text-[10px] font-bold text-emerald-400 uppercase mb-1">1. Abertura Direta</p>
                            <p className="text-gray-100">{scriptKit.openingScript}</p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-black/40 border border-white/5">
                            <p className="text-[10px] font-bold text-amber-300 uppercase mb-1">2. Se atender a Recepção (Gatekeeper)</p>
                            <p className="text-gray-200">{scriptKit.gatekeeperScript}</p>
                          </div>
                          <div className="p-3.5 rounded-xl bg-purple-500/10 border border-purple-500/25">
                            <p className="text-[10px] font-bold text-purple-300 uppercase mb-1">3. Proposta + Oferta de Prévia Gratuita</p>
                            <p className="text-gray-100">{scriptKit.pitchWithFreePreview}</p>
                          </div>
                        </>
                      )}

                      {scriptTab === 'perguntas' && (
                        <div className="space-y-2">
                          {(scriptKit.diagnosticQuestions || []).map((q, i) => (
                            <div key={i} className="p-3 rounded-xl bg-black/40 border border-white/5 flex items-start gap-2.5">
                              <HelpCircle size={14} className="text-cyan-400 shrink-0 mt-0.5" />
                              <p className="text-gray-100">{q}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {scriptTab === 'objecoes' && (
                        <div className="space-y-2.5">
                          {(scriptKit.objections || []).map((obj, i) => (
                            <div key={i} className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
                              <p className="text-amber-300 font-bold">“{obj.objection}”</p>
                              <p className="text-gray-200">{obj.response}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {scriptTab === 'fechamento' && (
                        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                          <p className="text-[10px] font-bold text-emerald-300 uppercase">Convite para Reunião (10–15 min)</p>
                          <p className="text-gray-100">{scriptKit.meetingCloseScript}</p>
                          {scriptKit.recommendedOffer && (
                            <p className="text-[11px] text-purple-300 pt-2 border-t border-white/10">
                              <strong>Serviço sugerido:</strong> {scriptKit.recommendedOffer}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* Registro de Resultado & Agendamento */}
                <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-400" /> Registrar Resultado da Ligação
                  </h3>

                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_OPTIONS.map(st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setCallStatus(st);
                          if (st === 'Sem Interesse') setBlockOptOut(true);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${callStatus === st ? STATUS_BADGE[st] + ' ring-1 ring-white/40' : 'bg-black/40 border-white/5 text-gray-400 hover:text-white'}`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-gray-400 block mb-1">Nome do Responsável / Decisor</label>
                      <input
                        type="text"
                        value={decisionMaker}
                        onChange={e => setDecisionMaker(e.target.value)}
                        placeholder="Ex: Dra. Camila / Marcos (Gerente)"
                        className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-xs text-white"
                      />
                    </div>
                    {callStatus === 'Retornar Depois' && (
                      <div>
                        <label className="text-[11px] text-amber-300 block mb-1">Agendar Retorno (Data e Hora)</label>
                        <input
                          type="datetime-local"
                          value={callbackAt}
                          onChange={e => setCallbackAt(e.target.value)}
                          className="w-full px-3 py-2 bg-black/50 border border-amber-500/40 rounded-xl text-xs text-white"
                        />
                      </div>
                    )}
                    {callStatus === 'Reunião Agendada' && (
                      <div>
                        <label className="text-[11px] text-emerald-300 block mb-1">Data e Hora da Reunião</label>
                        <input
                          type="datetime-local"
                          value={meetingAt}
                          onChange={e => setMeetingAt(e.target.value)}
                          className="w-full px-3 py-2 bg-black/50 border border-emerald-500/40 rounded-xl text-xs text-white"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">Observações da Ligação</label>
                    <textarea
                      rows={2}
                      value={callNotes}
                      onChange={e => setCallNotes(e.target.value)}
                      placeholder="Ex: Pediu para retornar quinta às 14h; tem interesse na prévia gratuita do site..."
                      className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-xs text-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={blockOptOut}
                        onChange={e => setBlockOptOut(e.target.checked)}
                        className="accent-red-500"
                      />
                      Bloquear novas abordagens (Opt-out)
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleSaveCallLog(false)}
                        disabled={savingLog}
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
                      >
                        Salvar Resultado
                      </button>
                      <button
                        onClick={() => handleSaveCallLog(true)}
                        disabled={savingLog}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1"
                      >
                        {savingLog ? <Loader2 size={13} className="animate-spin" /> : <ChevronRight size={14} />}
                        Salvar e Próximo Lead
                      </button>
                    </div>
                  </div>

                  {/* Histórico do Lead Atual */}
                  {leadHistory.length > 0 && (
                    <div className="pt-3 border-t border-white/5 space-y-2">
                      <p className="text-[11px] font-bold text-gray-400 uppercase">Histórico deste Lead ({leadHistory.length})</p>
                      <div className="space-y-1.5 max-h-36 overflow-y-auto">
                        {leadHistory.map(h => (
                          <div key={h.id} className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-xs flex items-start justify-between gap-2">
                            <div>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold mr-2 ${STATUS_BADGE[h.status]}`}>{h.status}</span>
                              {h.decisionMakerName && <span className="text-cyan-300 font-medium mr-2">({h.decisionMakerName})</span>}
                              <span className="text-gray-300">{h.notes || 'Sem observações'}</span>
                            </div>
                            <span className="text-[10px] text-gray-500 shrink-0">{new Date(h.createdAt).toLocaleString('pt-BR')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="bg-[#121216] border border-white/5 rounded-2xl p-12 text-center text-gray-400">
                Selecione um lead na fila à esquerda para abrir o Cockpit de Cold Call e o roteiro ALPHA VORTEX.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 2: AGENDA DE RETORNOS & REUNIÕES */}
      {subTab === 'agenda' && (
        <div className="bg-[#121216] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Calendar size={18} className="text-emerald-400" /> Agenda de Retornos e Reuniões Agendadas
          </h2>
          {(overview.upcomingSchedule || []).length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">Nenhum retorno ou reunião agendada no momento.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {overview.upcomingSchedule.map((item, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${item.type === 'Reunião Agendada' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'}`}>
                      {item.type}
                    </span>
                    <h4 className="font-bold text-white mt-1.5">{item.nome}</h4>
                    <p className="text-xs text-gray-400">{item.nicho} • {item.cidade} • {item.telefone}</p>
                    <p className="text-xs text-emerald-300 font-semibold mt-1 flex items-center gap-1">
                      <Clock size={12} /> {new Date(item.scheduledAt).toLocaleString('pt-BR')}
                    </p>
                    {item.notes && <p className="text-[11px] text-gray-400 mt-1">{item.notes}</p>}
                  </div>
                  <button
                    onClick={() => { setActiveLeadId(item.leadId); setSubTab('cockpit'); }}
                    className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-white text-xs font-bold shrink-0 transition"
                  >
                    Abrir Cockpit
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: HISTÓRICO COMPLETO */}
      {subTab === 'historico' && (
        <div className="bg-[#121216] border border-white/10 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <History size={18} className="text-purple-400" /> Histórico Completo de Ligações
          </h2>
          {(overview.recentLogs || []).length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">Nenhuma ligação registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-gray-400">
                    <th className="py-2.5 px-3">Data / Hora</th>
                    <th className="py-2.5 px-3">Empresa</th>
                    <th className="py-2.5 px-3">Telefone</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Responsável</th>
                    <th className="py-2.5 px-3">Observações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {overview.recentLogs.map(log => (
                    <tr key={log.id} className="hover:bg-white/5">
                      <td className="py-2.5 px-3 text-gray-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString('pt-BR')}</td>
                      <td className="py-2.5 px-3 font-bold text-white">{log.leadName}</td>
                      <td className="py-2.5 px-3 font-mono text-emerald-300">{log.leadPhone}</td>
                      <td className="py-2.5 px-3">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${STATUS_BADGE[log.status]}`}>{log.status}</span>
                      </td>
                      <td className="py-2.5 px-3 text-cyan-300">{log.decisionMakerName || '-'}</td>
                      <td className="py-2.5 px-3 text-gray-300">{log.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
