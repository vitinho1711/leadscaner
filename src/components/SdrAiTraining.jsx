import React, { useState, useEffect } from 'react';
import { Bot, Save, Sparkles, RotateCcw, Globe, Layout, Calendar, CheckCircle } from 'lucide-react';

const DEFAULT_OFFERS = [
  {
    id: 'site',
    label: '🌐 Site Profissional & Presença Google',
    desc: 'Foco em páginas rápidas no celular com botão direto pro WhatsApp para captar pesquisas do Google.'
  },
  {
    id: 'sistema',
    label: '💻 Sistema de Gestão & Agendamento',
    desc: 'Foco em painel de agendamento online, controle de clientes, ordens de serviço e relatórios.'
  },
  {
    id: 'automacao',
    label: '🤖 Automação WhatsApp & Atendente IA 24h',
    desc: 'Foco em atendimento instantâneo em 3 segundos 24h por dia e agendamento automático.'
  }
];

export default function SdrAiTraining() {
  const [apiConfig, setApiConfig] = useState({ 
    groqApiKey: '', 
    openaiApiKey: '',
    openaiModel: 'gpt-4o-mini',
    aiProvider: 'auto',
    enableAutoResponder: true, 
    aiTrainingPrompt: '',
    defaultOffer: 'site'
  });
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isLoadingDefault, setIsLoadingDefault] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('sdr_jwt_token');
    fetch('/api/config', {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    })
      .then(r => r.json())
      .then(data => setApiConfig(prev => ({ ...prev, ...data, defaultOffer: data.defaultOffer || 'site' })))
      .catch(() => {});
  }, []);

  const handleLoadDefaultPrompt = async () => {
    if (apiConfig.aiTrainingPrompt && apiConfig.aiTrainingPrompt.trim() !== '') {
      if (!window.confirm('Isso irá carregar o Prompt Mestre completo do Manual SDR B2B 2026 (Framework 4C + Reunião de 15 Minutos). Deseja continuar?')) {
        return;
      }
    }
    setIsLoadingDefault(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/config/default-prompt', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (data.defaultPrompt) {
        setApiConfig(prev => ({ ...prev, aiTrainingPrompt: data.defaultPrompt }));
      }
    } catch(e) {
      alert('Erro ao carregar prompt padrão.');
    }
    setIsLoadingDefault(false);
  };

  const handleSaveConfig = async () => {
    setIsSavingConfig(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token');
      await fetch('/api/config', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ 
          groqApiKey: apiConfig.groqApiKey, 
          openaiApiKey: apiConfig.openaiApiKey,
          openaiModel: apiConfig.openaiModel,
          aiProvider: apiConfig.aiProvider,
          autoResponder: apiConfig.enableAutoResponder, 
          aiTrainingPrompt: apiConfig.aiTrainingPrompt,
          defaultOffer: apiConfig.defaultOffer || 'site'
        })
      });
      alert('Treinamento e oferta padrão salvos com sucesso!');
    } catch(e) {
      alert('Erro ao salvar treinamento.');
    }
    setIsSavingConfig(false);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="bg-[#121216] border border-white/5 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-xl font-bold flex items-center gap-2 text-white">
              <Bot size={22} className="text-purple-400" /> Treinamento da IA & Oferta Comercial
            </h3>
            <p className="text-sm text-gray-400 mt-1">
              Defina a oferta padrão da sua prospecção e personalize como o Agente IA conduz o cliente até a <strong>reunião de 15 minutos</strong>.
            </p>
          </div>
          <button 
            onClick={handleSaveConfig} 
            disabled={isSavingConfig} 
            className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 rounded-xl text-sm font-bold text-white transition-colors shadow-lg shadow-purple-600/30"
          >
            <Save size={16} />
            {isSavingConfig ? 'Salvando...' : 'Salvar Treinamento'}
          </button>
        </div>

        {/* SELETOR DE OFERTA PADRÃO DO BOT */}
        <div className="mb-6 pt-4 border-t border-white/5 space-y-3">
          <label className="block text-xs font-bold text-gray-300 uppercase tracking-wider">
            1. Oferta Comercial Padrão do Agente IA no WhatsApp:
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DEFAULT_OFFERS.map(off => {
              const isSelected = (apiConfig.defaultOffer || 'site') === off.id;
              return (
                <button
                  key={off.id}
                  type="button"
                  onClick={() => setApiConfig(prev => ({ ...prev, defaultOffer: off.id }))}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-purple-600/20 border-purple-500 text-white shadow-lg shadow-purple-900/20'
                      : 'bg-black/40 border-white/10 text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-extrabold text-white">{off.label}</span>
                    {isSelected && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/30 text-purple-200 border border-purple-400/30">
                        Padrão
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">{off.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* RESUMO DO FUNIL AUTOMÁTICO */}
        <div className="mb-6 bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="flex items-start gap-2">
            <CheckCircle size={15} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block">1. Abordagem 4C</strong>
              <span className="text-gray-400">Contexto, Interesse, Conexão e CTA leve.</span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle size={15} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block">2. Envio da Prévia</strong>
              <span className="text-gray-400">Envia o link da demonstração quando autorizado.</span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle size={15} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block">3. Reunião de 15 Min</strong>
              <span className="text-gray-400">Convida com Alternativa Dupla (ex: 14h ou 16h30).</span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CheckCircle size={15} className="text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white block">4. Transbordo [HANDOFF]</strong>
              <span className="text-gray-400">Pausa o bot e avisa você quando o cliente agenda.</span>
            </div>
          </div>
        </div>
        
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-sm font-bold text-gray-300">
              2. Prompt Mestre de Condução Comercial (System Prompt)
            </label>
            <button
              type="button"
              onClick={handleLoadDefaultPrompt}
              disabled={isLoadingDefault}
              className="flex items-center gap-1.5 text-xs text-purple-300 hover:text-white font-bold bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 px-3.5 py-1.5 rounded-lg transition-colors"
            >
              <Sparkles size={14} className="text-amber-400" />
              {isLoadingDefault ? 'Carregando...' : 'Restaurar Prompt Mestre Oficial 2026 (4C + Reunião 15min)'}
            </button>
          </div>
          <textarea 
            className="w-full bg-black/50 border border-white/10 rounded-xl p-4 text-xs md:text-sm text-gray-200 focus:border-purple-500 focus:outline-none min-h-[420px] font-mono leading-relaxed"
            value={apiConfig.aiTrainingPrompt || ''}
            onChange={(e) => setApiConfig({...apiConfig, aiTrainingPrompt: e.target.value})}
            placeholder="Se deixado em branco, o sistema usará automaticamente o Prompt Mestre Oficial 2026 com Framework 4C, Seleção de Oferta ({{tipo_oferta_nome}}) e Condução até a Reunião de 15 Minutos..."
          ></textarea>
          <p className="text-xs text-gray-500">
            💡 Variáveis dinâmicas suportadas no prompt: <code className="text-purple-400">{'{{nome_cliente}}'}</code>, <code className="text-purple-400">{'{{nome_empresa}}'}</code>, <code className="text-purple-400">{'{{segmento}}'}</code>, <code className="text-purple-400">{'{{cidade}}'}</code>, <code className="text-purple-400">{'{{tipo_oferta_nome}}'}</code>, <code className="text-purple-400">{'{{link_demonstracao}}'}</code> e <code className="text-purple-400">{'{{nome_atendente}}'}</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
