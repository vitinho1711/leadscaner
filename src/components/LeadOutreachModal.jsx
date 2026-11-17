import React, { useState, useEffect } from 'react';
import { 
  X, Sparkles, MessageSquare, Copy, Check, Send, 
  ExternalLink, Mic, Star, MapPin, CheckCircle, RefreshCcw, 
  Flame, ShieldCheck, HelpCircle, ArrowUpRight, Zap
} from 'lucide-react';

export default function LeadOutreachModal({ lead, onClose }) {
  const [approaches, setApproaches] = useState([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);
  const [customText, setCustomText] = useState('');

  const cleanPhone = lead?.whatsapp ? lead.whatsapp.replace(/\D/g, '') : '';
  const formattedPhone = cleanPhone.startsWith('55') ? cleanPhone : (cleanPhone ? `55${cleanPhone}` : '');

  const fetchApproaches = async () => {
    setIsLoading(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/ai/generate-lead-approaches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ lead })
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
      fetchApproaches();
    }
  }, [lead]);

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

  const currentApproach = approaches[selectedIdx] || null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-[#121218] border border-white/10 rounded-2xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-6 border-b border-white/10 bg-gradient-to-r from-purple-900/30 via-black to-blue-900/20 flex items-start justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs font-bold flex items-center gap-1">
                <Sparkles size={12} className="text-amber-400" /> Estúdio de Abordagens IA
              </span>
              <span className="text-xs text-gray-400">• Metodologia 4C & Manual 2026</span>
            </div>
            <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
              {lead?.nome || 'Lead Selecionado'}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
              <span className="flex items-center gap-1 text-gray-300">
                <MapPin size={12} className="text-purple-400" /> {lead?.cidade || 'Cidade não inf.'}
              </span>
              <span>•</span>
              <span className="text-gray-300">Nicho: <strong>{lead?.nicho || 'Geral'}</strong></span>
              {lead?.avaliacao && (
                <>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-amber-400 font-semibold">
                    <Star size={12} className="fill-amber-400" /> {lead.avaliacao}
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
              onClick={fetchApproaches}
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
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
              <RefreshCcw size={36} className="text-purple-400 animate-spin" />
              <p className="text-white font-bold text-base">Analisando os dados do lead...</p>
              <p className="text-xs text-gray-400 max-w-md">
                A IA está cruzando a nota do Google Maps, o nicho de {lead?.nicho} e gerando 4 abordagens sob medida para converter no WhatsApp.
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
                        <strong>Estratégia deste ângulo:</strong> {currentApproach.angle}
                      </span>
                    </div>
                    <span className="text-purple-400 font-bold shrink-0">Formato WhatsApp</span>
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
                      rows={7}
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
                      <p className="text-[10px] text-gray-400">
                        💡 <strong>Dica de Ouro:</strong> Áudios curtos no WhatsApp têm até <strong>3x mais taxa de resposta</strong> que mensagens de texto porque parecem 100% espontâneos.
                      </p>
                    </div>
                  )}

                  {/* Audit Quality Checklist */}
                  <div className="bg-[#0e0e14] border border-white/5 rounded-xl p-4">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2.5">
                      Auditoria de Alta Conversão (Manual 2026):
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                      <div className="flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle size={13} />
                        <span>Curta & Direta</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle size={13} />
                        <span>Termina com Pergunta</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle size={13} />
                        <span>Sem Preço Precoce</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-emerald-400">
                        <CheckCircle size={13} />
                        <span>Contexto Específico</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-5 border-t border-white/10 bg-black/40 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
          >
            Fechar
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={() => handleCopy(customText, 'main_text')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                copiedKey === 'main_text'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {copiedKey === 'main_text' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'main_text' ? 'Mensagem Copiada!' : 'Copiar Texto'}
            </button>

            <button
              onClick={() => handleOpenWhatsApp(customText)}
              disabled={!formattedPhone}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.02]"
            >
              <img src="https://upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg" alt="WA" className="w-3.5 h-3.5" />
              Abrir WhatsApp com Mensagem
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
