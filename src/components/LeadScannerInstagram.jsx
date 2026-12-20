import React, { useState, useEffect } from 'react';
import {
  Search, MapPin, ShieldCheck, Sparkles, Download, CheckSquare, Square,
  ExternalLink, Phone, Globe, Mail, Loader2, UserPlus, PhoneCall, Megaphone,
  AlertCircle, CheckCircle2, Info, X, Copy
} from 'lucide-react';
import Instagram from './InstagramIcon';

const BR_STATES = [
  '', 'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
  'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
];

export default function LeadScannerInstagram({ setActiveTab }) {
  const [niche, setNiche] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('MG');
  const [limit, setLimit] = useState(15);

  const [auditInput, setAuditInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const [providerInfo, setProviderInfo] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [analyzingId, setAnalyzingId] = useState(null);
  const [analysisModal, setAnalysisModal] = useState(null);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  useEffect(() => {
    fetch('/api/instagram/providers', { headers: getAuthHeaders() })
      .then(r => r.json())
      .then(j => { if (j.success) setProviderInfo(j); })
      .catch(() => {});
  }, []);

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (!niche.trim() || !city.trim()) {
      setErrorMsg('Preencha o Nicho e a Cidade para iniciar a busca.');
      return;
    }
    setErrorMsg('');
    setNotice('');
    setIsSearching(true);
    try {
      const res = await fetch('/api/instagram/search', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ niche: niche.trim(), city: city.trim(), state: stateUf, limit })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setErrorMsg(json.error || 'Erro ao buscar perfis públicos.');
      } else {
        setProfiles(json.data || []);
        setSelectedIds(new Set((json.data || []).map(p => p.id)));
        if (json.notice) setNotice(json.notice);
      }
    } catch {
      setErrorMsg('Falha de conexão com o servidor ao buscar no Instagram Scanner.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleAuditUsernames = async () => {
    if (!auditInput.trim()) return;
    setErrorMsg('');
    setNotice('');
    setIsAuditing(true);
    try {
      const res = await fetch('/api/instagram/audit-username', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          usernames: auditInput,
          niche: niche.trim() || 'serviços',
          city: city.trim(),
          state: stateUf
        })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setErrorMsg(json.error || 'Não foi possível auditar o @usuário.');
      } else {
        const audited = json.data || [];
        setProfiles(prev => {
          const map = new Map(prev.map(p => [p.username, p]));
          audited.forEach(p => map.set(p.username, p));
          return Array.from(map.values());
        });
        setSelectedIds(prev => {
          const next = new Set(prev);
          audited.forEach(p => next.add(p.id));
          return next;
        });
        setAuditInput('');
      }
    } catch {
      setErrorMsg('Erro de conexão ao auditar @usuário.');
    } finally {
      setIsAuditing(false);
    }
  };

  const handleAnalyzeProfile = async (profile) => {
    setAnalyzingId(profile.id);
    try {
      const res = await fetch('/api/instagram/analyze', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ profile })
      });
      const json = await res.json();
      if (json.success && json.analysis) {
        setAnalysisModal({ profile, analysis: json.analysis });
        setProfiles(prev => prev.map(p => p.id === profile.id ? {
          ...p,
          servicosRecomendados: json.analysis.recommendedServices || p.servicosRecomendados,
          presencaDigital: json.analysis.summary || p.presencaDigital
        } : p));
      } else {
        alert(json.error || 'Não foi possível gerar a análise comercial.');
      }
    } catch {
      alert('Erro de conexão ao analisar perfil.');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleImport = async (redirectTab = null) => {
    const toImport = profiles.filter(p => selectedIds.has(p.id));
    if (toImport.length === 0) {
      alert('Selecione pelo menos um perfil do Instagram para importar.');
      return;
    }
    setIsImporting(true);
    try {
      const res = await fetch('/api/instagram/import', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ profiles: toImport })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        alert(json.error || 'Erro ao importar perfis para o CRM.');
      } else {
        const savedIds = (json.data || []).map(l => l.id).filter(Boolean);
        if (redirectTab === 'campanhas' && savedIds.length > 0) {
          sessionStorage.setItem('preSelectedLeads', JSON.stringify(savedIds));
          localStorage.setItem('preSelectedLeads', JSON.stringify(savedIds));
        }
        if (redirectTab === 'cold_call' && savedIds.length > 0) {
          sessionStorage.setItem('preSelectedColdCallLeads', JSON.stringify(savedIds));
        }
        alert(`✅ Importação concluída!\n• Novos no CRM: ${json.importedCount || 0}\n• Atualizados (sem duplicar): ${json.updatedCount || 0}`);
        if (redirectTab && setActiveTab) setActiveTab(redirectTab);
      }
    } catch {
      alert('Erro de conexão ao importar leads para o CRM.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportCSV = () => {
    const list = selectedIds.size > 0 ? profiles.filter(p => selectedIds.has(p.id)) : profiles;
    if (list.length === 0) return;
    const headers = ['Nome', 'Usuario', 'Perfil', 'Nicho', 'Cidade', 'WhatsApp', 'Telefone', 'Site', 'Score', 'Servicos Recomendados', 'Fonte', 'Confiabilidade'];
    const rows = list.map(p => [
      `"${(p.nome || '').replace(/"/g, '""')}"`,
      `"${p.instagramHandle || ''}"`,
      `"${p.profileUrl || ''}"`,
      `"${p.nicho || ''}"`,
      `"${p.cidade || ''}"`,
      `"${p.whatsapp || 'não informado'}"`,
      `"${p.telefone || 'não informado'}"`,
      `"${p.site || 'não informado'}"`,
      p.score || 0,
      `"${(p.servicosRecomendados || []).join(' | ')}"`,
      `"${p.fonteDescoberta || ''}"`,
      `"${p.confiabilidadePerfil || ''}"`
    ].join(';'));
    const blob = new Blob(['\uFEFF' + [headers.join(';'), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `instagram_leads_${niche || 'auditoria'}_${city || 'br'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === profiles.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(profiles.map(p => p.id)));
  };

  const confidenceBadge = (level) => {
    if (level === 'alta') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (level === 'media') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return 'bg-gray-500/15 text-gray-400 border-white/10';
  };

  const scoreColor = (s) => {
    if (s >= 75) return 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30';
    if (s >= 55) return 'text-blue-400 bg-blue-500/15 border-blue-500/30';
    return 'text-amber-400 bg-amber-500/15 border-amber-500/30';
  };

  return (
    <div className="animate-fade-in text-white space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-pink-600/30 to-purple-600/30 border border-pink-500/30 text-pink-400">
              <Instagram size={24} />
            </div>
            Instagram Scanner
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Descubra perfis comerciais públicos via provedores autorizados, avalie presença digital e importe para o CRM sem inventar contatos.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {providerInfo && (
            <button
              onClick={() => setActiveTab && setActiveTab('configuracoes')}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-gray-300 hover:bg-white/10 transition"
              title="Configurar Meta Graph API, Google Custom Search ou Serper.dev"
            >
              <ShieldCheck size={15} className="text-emerald-400" />
              <span>Provedor: <strong className="text-white">{providerInfo.activeDiscoveryProvider}</strong></span>
            </button>
          )}
          {profiles.length > 0 && (
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-bold hover:bg-blue-500/25 transition"
            >
              <Download size={15} /> Exportar CSV
            </button>
          )}
        </div>
      </div>

      {/* Formulário de Busca + Auditoria Direta */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={handleSearch} className="lg:col-span-2 bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-pink-300 uppercase tracking-wider flex items-center gap-2">
            <Search size={15} /> Buscar Perfis Comerciais Públicos
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="text-xs text-gray-400 block mb-1">Nicho / Segmento *</label>
              <input
                type="text"
                value={niche}
                onChange={e => setNiche(e.target.value)}
                placeholder="Ex: clínica odontológica, barbearia, estética..."
                className="w-full px-3.5 py-2.5 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-pink-500/50"
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 block mb-1">Cidade *</label>
              <input
                type="text"
                value={city}
                onChange={e => setCity(e.target.value)}
                placeholder="Ex: Belo Horizonte"
                className="w-full px-3.5 py-2.5 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-pink-500/50"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-gray-400 block mb-1">UF</label>
                <select
                  value={stateUf}
                  onChange={e => setStateUf(e.target.value)}
                  className="w-full px-2.5 py-2.5 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-pink-500/50"
                >
                  {BR_STATES.map(uf => <option key={uf || 'all'} value={uf}>{uf || 'Todos'}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">Qtd.</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={50}
                  value={limit}
                  onChange={e => { const v = e.target.value.replace(/^0+(?=\d)/, ''); setLimit(v === '' ? '' : Number(v)); }}
                  onBlur={() => { if (limit === '' || Number(limit) < 1) setLimit(15); }}
                  className="w-full px-2.5 py-2.5 bg-black/50 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-pink-500/50"
                />
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
            <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
              <Info size={13} className="text-pink-400" />
              Respeita políticas públicas do Instagram: captura apenas dados publicamente disponibilizados.
            </p>
            <button
              type="submit"
              disabled={isSearching}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-sm font-bold text-white transition shadow-lg shadow-pink-600/20 disabled:opacity-50"
            >
              {isSearching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
              {isSearching ? 'Buscando perfis...' : 'Escanear Perfis'}
            </button>
          </div>
        </form>

        {/* Auditoria Direta de @Usuário */}
        <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div>
            <h2 className="text-sm font-bold text-purple-300 uppercase tracking-wider flex items-center gap-2 mb-2">
              <ShieldCheck size={15} /> Auditar @Perfil Público
            </h2>
            <p className="text-xs text-gray-400 mb-3">
              Cole um ou mais <code className="text-pink-300">@usuários</code> ou links públicos do Instagram para auditar presença digital, score e importar ao CRM.
            </p>
            <textarea
              rows={2}
              value={auditInput}
              onChange={e => setAuditInput(e.target.value)}
              placeholder="@clinicaexemplo, @barbeariamodelo..."
              className="w-full px-3 py-2 bg-black/50 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <button
            type="button"
            onClick={handleAuditUsernames}
            disabled={isAuditing || !auditInput.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600/25 border border-purple-500/40 hover:bg-purple-600 text-purple-200 hover:text-white text-xs font-bold transition disabled:opacity-50"
          >
            {isAuditing ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {isAuditing ? 'Auditando...' : 'Auditar @Perfis Agora'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-2">
          <AlertCircle size={18} /> {errorMsg}
        </div>
      )}

      {notice && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
          <Info size={16} /> {notice}
        </div>
      )}

      {/* Barra de Ações em Lote */}
      {profiles.length > 0 && (
        <div className="bg-[#121216] border border-white/10 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={toggleAll} className="flex items-center gap-2 text-xs font-bold text-gray-300 hover:text-white">
              {selectedIds.size === profiles.length ? <CheckSquare size={16} className="text-pink-400" /> : <Square size={16} />}
              {selectedIds.size} de {profiles.length} selecionados
            </button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleImport(null)}
              disabled={isImporting || selectedIds.size === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold disabled:opacity-50"
            >
              {isImporting ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
              Importar para CRM ({selectedIds.size})
            </button>
            <button
              onClick={() => handleImport('cold_call')}
              disabled={isImporting || selectedIds.size === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-white border border-amber-500/30 text-xs font-bold transition disabled:opacity-50"
            >
              <PhoneCall size={14} /> Importar & Central Cold Call
            </button>
            <button
              onClick={() => handleImport('campanhas')}
              disabled={isImporting || selectedIds.size === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-bold transition disabled:opacity-50"
            >
              <Megaphone size={14} /> Importar & Campanha WhatsApp
            </button>
          </div>
        </div>
      )}

      {/* Lista de Perfis */}
      {profiles.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.map(p => {
            const isSelected = selectedIds.has(p.id);
            return (
              <div
                key={p.id}
                className={`bg-[#121216] rounded-2xl p-5 border transition ${isSelected ? 'border-pink-500/50 shadow-[0_0_20px_rgba(236,72,153,0.12)]' : 'border-white/5 hover:border-white/15'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button onClick={() => toggleSelect(p.id)} className="mt-1 text-gray-400 hover:text-pink-400">
                      {isSelected ? <CheckSquare size={18} className="text-pink-400" /> : <Square size={18} />}
                    </button>
                    <div>
                      <h3 className="font-bold text-white text-base leading-tight">{p.nome}</h3>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <a
                          href={p.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-pink-400 hover:underline flex items-center gap-1 font-medium"
                        >
                          {p.instagramHandle} <ExternalLink size={11} />
                        </a>
                        <span className="text-[11px] text-gray-500 flex items-center gap-1">
                          <MapPin size={11} /> {p.cidade}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border uppercase font-bold ${confidenceBadge(p.confiabilidadePerfil)}`}>
                          Confiabilidade: {p.confiabilidadePerfil}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className={`px-3 py-1.5 rounded-xl border text-center shrink-0 ${scoreColor(p.score)}`}>
                    <div className="text-lg font-extrabold leading-none">{p.score}</div>
                    <div className="text-[9px] uppercase font-bold opacity-80">Score</div>
                  </div>
                </div>

                {p.bio && (
                  <p className="text-xs text-gray-300 mt-3 bg-black/40 border border-white/5 rounded-xl p-3 line-clamp-3">
                    {p.bio}
                  </p>
                )}

                {/* Contatos públicos encontrados (nunca inventados) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                  <div className="flex items-center gap-2 bg-black/30 px-3 py-2 rounded-lg border border-white/5">
                    <Phone size={13} className={p.whatsapp !== 'não informado' ? 'text-emerald-400' : 'text-gray-600'} />
                    <span className={p.whatsapp !== 'não informado' ? 'text-emerald-300 font-medium' : 'text-gray-500'}>
                      {p.whatsapp !== 'não informado' ? p.whatsapp : (p.telefone !== 'não informado' ? p.telefone : 'Contato não público')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-black/30 px-3 py-2 rounded-lg border border-white/5 truncate">
                    <Globe size={13} className={p.hasSite ? 'text-blue-400' : 'text-amber-400'} />
                    {p.site && p.site !== 'não informado' ? (
                      <a href={p.site} target="_blank" rel="noreferrer" className="text-blue-300 hover:underline truncate">
                        {p.isLinkAggregator ? `Agregador (${p.site})` : p.site}
                      </a>
                    ) : (
                      <span className="text-amber-300 font-medium">Sem site próprio</span>
                    )}
                  </div>
                  {p.email && p.email !== 'não informado' && (
                    <div className="sm:col-span-2 flex items-center gap-2 bg-black/30 px-3 py-2 rounded-lg border border-white/5">
                      <Mail size={13} className="text-purple-400" />
                      <span className="text-purple-200">{p.email}</span>
                    </div>
                  )}
                </div>

                {/* Diagnóstico & Serviços Recomendados */}
                <div className="mt-3 pt-3 border-t border-white/5 space-y-2">
                  <p className="text-[11px] text-gray-400">
                    <strong className="text-white">Presença:</strong> {p.presencaDigital}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(p.servicosRecomendados || []).map((srv, idx) => (
                      <span key={idx} className="text-[10px] px-2.5 py-1 rounded-lg bg-purple-500/15 border border-purple-500/25 text-purple-200 font-medium">
                        {srv}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-gray-500">Origem: {p.fonteDescoberta}</span>
                  <button
                    onClick={() => handleAnalyzeProfile(p)}
                    disabled={analyzingId === p.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600/30 to-pink-600/30 border border-purple-500/30 hover:border-pink-400 text-xs font-bold text-purple-200 hover:text-white transition"
                  >
                    {analyzingId === p.id ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    ALPHA VORTEX IA
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#121216] border border-white/5 rounded-2xl p-12 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center mx-auto text-pink-400">
            <Instagram size={28} />
          </div>
          <h3 className="text-lg font-bold text-white">Pronto para mapear oportunidades no Instagram</h3>
          <p className="text-sm text-gray-400 max-w-lg mx-auto">
            Pesquise por nicho e cidade acima ou audite diretamente um <code className="text-pink-300">@perfil</code> público. Todos os resultados podem ser importados para o CRM, WhatsApp ou Central de Cold Call sem duplicidade.
          </p>
        </div>
      )}

      {/* Modal de Análise Comercial ALPHA VORTEX */}
      {analysisModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#14141a] border border-purple-500/30 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="text-pink-400" size={20} />
                ALPHA VORTEX — {analysisModal.profile.nome}
              </h3>
              <button onClick={() => setAnalysisModal(null)} className="text-gray-400 hover:text-white"><X size={20} /></button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-xs text-gray-400 mb-1">Diagnóstico de Presença Digital</p>
                <p className="text-white font-medium">{analysisModal.analysis.summary || analysisModal.analysis.presenceLevel}</p>
              </div>
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/25">
                <p className="text-xs text-purple-300 font-bold mb-1.5">Serviços Recomendados para Venda</p>
                <ul className="space-y-1 text-xs text-gray-200">
                  {(analysisModal.analysis.recommendedServices || []).map((s, i) => (
                    <li key={i} className="flex items-center gap-2"><CheckCircle2 size={13} className="text-emerald-400" /> {s}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-emerald-300 font-bold">Abordagem Personalizada Sugerida</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(analysisModal.analysis.suggestedOutreach || ''); alert('Mensagem copiada!'); }}
                    className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500 hover:text-white transition"
                  >
                    <Copy size={12} /> Copiar
                  </button>
                </div>
                <p className="text-xs text-gray-100 leading-relaxed whitespace-pre-wrap">{analysisModal.analysis.suggestedOutreach}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
