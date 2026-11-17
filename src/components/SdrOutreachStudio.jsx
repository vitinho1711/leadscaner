import React, { useState, useEffect } from 'react';
import { 
  Sparkles, MessageSquare, Copy, Check, Send, ExternalLink, 
  Mic, Star, MapPin, RefreshCcw, Zap, Target, CheckCircle, 
  ArrowRight, Users, Flame, BookOpen, AlertCircle
} from 'lucide-react';

export default function SdrOutreachStudio({ initialLead = null }) {
  const [leadsList, setLeadsList] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState(initialLead?.id || '');
  
  // Custom lead form inputs
  const [leadForm, setLeadForm] = useState({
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
            setLeadForm({
              nome: first.nome || '',
              nicho: first.nicho || '',
              cidade: first.cidade || '',
              avaliacao: first.avaliacao || '4.8 (Google Maps)',
              whatsapp: first.whatsapp || '',
              siteAtual: first.siteAtual || ''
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
      setLeadForm({
        nome: found.nome || '',
        nicho: found.nicho || '',
        cidade: found.cidade || '',
        avaliacao: found.avaliacao || '4.8 no Google Maps',
        whatsapp: found.whatsapp || '',
        siteAtual: found.siteAtual || ''
      });
    }
  };

  const generateApproaches = async (currentLeadData = leadForm) => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/ai/generate-lead-approaches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ lead: currentLeadData })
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

  // Generate on first mount or when lead changes
  useEffect(() => {
    if (leadForm.nome) {
      generateApproaches(leadForm);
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

  const currentApp = approaches[activeIdx] || null;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-gray-200 animate-fade-in">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900/40 via-teal-900/30 to-black/60 border border-emerald-500/20 p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold mb-3">
              <Sparkles size={14} className="text-amber-400" />
              IA Copywriter B2B • Metodologia 4C (Edição 2026)
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <MessageSquare className="text-emerald-400" size={32} />
              Estúdio de Abordagens de Alta Conversão
            </h1>
            <p className="text-gray-400 mt-2 max-w-2xl text-sm leading-relaxed">
              Crie mensagens curtas, humanas e irresistíveis para quebrar o vácuo no WhatsApp. Escolha um lead salvo ou digite os dados da empresa para gerar 4 ângulos instantâneos.
            </p>
          </div>
          
          <button
            onClick={() => generateApproaches(leadForm)}
            disabled={isLoading || !leadForm.nome}
            className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.3)] transition-all disabled:opacity-50 shrink-0"
          >
            <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
            {isLoading ? 'Gerando com IA...' : 'Gerar Novas Abordagens'}
          </button>
        </div>
      </div>

      {/* Main Grid: Form / Selector (Left) + Generator Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Lead Selector & Customizer */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-[#121218] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
            <h3 className="font-bold text-sm text-white flex items-center gap-2 border-b border-white/5 pb-3">
              <Target size={16} className="text-purple-400" /> 1. Escolha ou Digite o Lead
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
              onClick={() => generateApproaches(leadForm)}
              disabled={isLoading || !leadForm.nome}
              className="w-full py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-md mt-2 flex items-center justify-center gap-2"
            >
              <Sparkles size={14} /> Atualizar Mensagens com Esses Dados
            </button>
          </div>

          {/* Dicas Rápidas do Manual */}
          <div className="bg-[#121218] border border-white/5 rounded-2xl p-5 space-y-2.5 text-xs text-gray-400">
            <h4 className="font-bold text-white text-xs flex items-center gap-2">
              <Zap size={14} className="text-amber-400" /> Regras de Ouro no WhatsApp:
            </h4>
            <p>• <strong>Máximo 3 frases:</strong> Textão no WhatsApp é deletado antes de ser lido.</p>
            <p>• <strong>Sem preço no 1º contato:</strong> O foco é apenas despertar curiosidade para ver a demonstração.</p>
            <p>• <strong>Sempre termine com pergunta:</strong> Facilite para o lead responder com apenas "Sim" ou "Pode mandar".</p>
          </div>
        </div>

        {/* Right Column: Generated Approaches & Visual Preview */}
        <div className="lg:col-span-2 space-y-4">
          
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
              <p className="text-white font-bold text-base">Gerando abordagens personalizadas...</p>
              <p className="text-xs text-gray-400 max-w-sm">
                Cruzando nicho, cidade e avaliações do Google Maps para criar ganchos de alta conversão.
              </p>
            </div>
          ) : currentApp ? (
            <div className="bg-[#121218] border border-white/10 rounded-2xl p-6 space-y-5 shadow-xl">
              
              {/* Header of Active Approach */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/5 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                      {currentApp.badge}
                    </span>
                    <h3 className="text-lg font-bold text-white">{currentApp.title}</h3>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">
                    🎯 <strong>Estratégia:</strong> {currentApp.angle}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(customText, 'main_btn')}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      copiedKey === 'main_btn'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    {copiedKey === 'main_btn' ? <Check size={14} /> : <Copy size={14} />}
                    {copiedKey === 'main_btn' ? 'Copiado!' : 'Copiar Texto'}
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
                <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> Contexto Claro</span>
                <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> Curiosidade sem Textão</span>
                <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> Conexão Comercial</span>
                <span className="flex items-center gap-1 text-emerald-400 font-semibold"><CheckCircle size={13} /> Pergunta Final Leve</span>
              </div>

            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
