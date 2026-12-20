import React, { useState, useEffect } from 'react';
import {
  Plus, Trash2, Save, Play, CheckCircle, ChevronRight, MessageSquare,
  ShieldCheck, Sparkles, RotateCcw, Send, Power, Zap, Target
} from 'lucide-react';

const BLANK_FUNNEL = () => ({
  id: null,
  name: '',
  description: '',
  isActive: true,
  strictMode: true,
  botProtection: {
    ignorePassiveGreeting: true,
    askAttendantOnce: true,
    attendantMessage: 'Falar com atendente\n---SPLIT---\nOlá! Gostaria de falar com um atendente humano ou com o responsável pela empresa, por gentileza.'
  },
  steps: [
    {
      id: 'step_' + Date.now(),
      title: 'Etapa 1 — 1º Contato (Disparo Inicial)',
      message: '',
      advanceTrigger: 'any_human_reply',
      triggerKeywords: '',
      fallbackMessage: '',
      finalAction: 'next_step'
    }
  ],
  branchRules: [],
  completionMessage: ''
});

const VARIABLE_CHIPS = [
  { label: '+ Saudação', token: '{saudacao}' },
  { label: '+ Empresa', token: '{empresa}' },
  { label: '+ Cidade', token: '{cidade}' },
  { label: '+ Nicho', token: '{nicho}' },
  { label: '+ Preço', token: '{preco}' },
  { label: '+ Dividir 2 Balões', token: '\n---SPLIT---\n' }
];

export default function SdrScriptFunnelBuilder({ setActiveTab }) {
  const [funnels, setFunnels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState(BLANK_FUNNEL());
  const [statusBanner, setStatusBanner] = useState(null);

  // Estado do Simulador Interativo
  const [simLead, setSimLead] = useState({ nome: 'Clínica Sorriso Prime', nicho: 'Odontologia', cidade: 'Belo Horizonte', preco: 'R$ 800' });
  const [simMessages, setSimMessages] = useState([]);
  const [simStepIdx, setSimStepIdx] = useState(0);
  const [simInput, setSimInput] = useState('');
  const [simEnded, setSimEnded] = useState(false);

  const getAuthHeaders = () => {
    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
  };

  const loadFunnels = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/funnels?t=' + Date.now(), { headers: getAuthHeaders() });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setFunnels(json.data);
        if (json.data.length > 0 && !current.id) {
          const activeOne = json.data.find(f => f.isActive) || json.data[0];
          setCurrent(JSON.parse(JSON.stringify(activeOne)));
        }
      }
    } catch (err) {
      console.error('Erro ao carregar funis:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFunnels();
  }, []);

  const handleNewBlankFunnel = () => {
    setCurrent(BLANK_FUNNEL());
    setSimMessages([]);
    setSimEnded(false);
    setStatusBanner({ type: 'info', text: 'Novo funil em branco iniciado! Escreva suas etapas do zero abaixo e clique em Salvar Funil.' });
  };

  const handleLoadStarterTemplate = async () => {
    try {
      const res = await fetch('/api/funnels/starter-template', { headers: getAuthHeaders() });
      const json = await res.json();
      if (json.success && json.template) {
        setCurrent({ ...json.template, id: null, isActive: true });
        setSimMessages([]);
        setSimEnded(false);
        setStatusBanner({ type: 'info', text: 'Modelo de 4 etapas carregado! Você pode editar qualquer palavra, adicionar/remover etapas e salvar.' });
      }
    } catch {
      alert('Erro ao carregar modelo inicial.');
    }
  };

  const handleSaveFunnel = async () => {
    if (!current.name.trim()) {
      alert('Dê um nome para o seu Funil de Script (ex: Funil Imobiliárias, Funil Direto Sites).');
      return;
    }
    const validSteps = current.steps.filter(s => s.message && s.message.trim().length > 0);
    if (validSteps.length === 0) {
      alert('Preencha pelo menos a mensagem da Etapa 1 do seu funil.');
      return;
    }

    setSaving(true);
    setStatusBanner(null);
    try {
      const isUpdate = Boolean(current.id);
      const url = isUpdate ? `/api/funnels/${current.id}` : '/api/funnels';
      const method = isUpdate ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...current, steps: validSteps })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        alert(json.error || 'Erro ao salvar funil.');
      } else {
        const saved = json.funnel;
        setCurrent(JSON.parse(JSON.stringify(saved)));
        await loadFunnels();
        setStatusBanner({
          type: 'success',
          text: saved.isActive
            ? `✅ Funil "${saved.name}" salvo e ATIVADO! Toda campanha e resposta automática seguirá exatamente este roteiro, sem mensagens aleatórias.`
            : `✅ Funil "${saved.name}" salvo com sucesso!`
        });
      }
    } catch {
      alert('Erro de conexão ao salvar o funil.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActivate = async (funnel) => {
    try {
      const res = await fetch(`/api/funnels/${funnel.id}/activate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ active: !funnel.isActive })
      });
      const json = await res.json();
      if (json.success) {
        await loadFunnels();
        if (current.id === funnel.id) {
          setCurrent(prev => ({ ...prev, isActive: json.isActive }));
        }
        setStatusBanner({
          type: 'success',
          text: json.isActive
            ? `🎯 Funil "${funnel.name}" está ATIVO! As automações seguirão estritamente este funil.`
            : `⏸️ Funil "${funnel.name}" desativado.`
        });
      }
    } catch {
      alert('Erro ao alterar status do funil.');
    }
  };

  const handleDeleteFunnel = async (funnel) => {
    if (!window.confirm(`Tem certeza que deseja excluir o funil "${funnel.name}"?`)) return;
    try {
      await fetch(`/api/funnels/${funnel.id}`, { method: 'DELETE', headers: getAuthHeaders() });
      const remaining = funnels.filter(f => f.id !== funnel.id);
      setFunnels(remaining);
      if (current.id === funnel.id) {
        setCurrent(remaining[0] ? JSON.parse(JSON.stringify(remaining[0])) : BLANK_FUNNEL());
      }
    } catch {
      alert('Erro ao excluir funil.');
    }
  };

  // Manipulação das Etapas
  const addStep = () => {
    setCurrent(prev => {
      const nextNum = prev.steps.length + 1;
      return {
        ...prev,
        steps: [
          ...prev.steps,
          {
            id: 'step_' + Date.now() + '_' + nextNum,
            title: `Etapa ${nextNum} — Próximo Passo`,
            message: '',
            advanceTrigger: 'any_human_reply',
            triggerKeywords: '',
            fallbackMessage: '',
            finalAction: 'next_step'
          }
        ]
      };
    });
  };

  const updateStep = (idx, patch) => {
    setCurrent(prev => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    }));
  };

  const removeStep = (idx) => {
    if (current.steps.length <= 1) {
      alert('O funil precisa ter pelo menos a Etapa 1.');
      return;
    }
    setCurrent(prev => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== idx)
    }));
  };

  const moveStep = (idx, dir) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= current.steps.length) return;
    setCurrent(prev => {
      const copy = [...prev.steps];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return { ...prev, steps: copy };
    });
  };

  const appendTokenToStep = (idx, token) => {
    setCurrent(prev => ({
      ...prev,
      steps: prev.steps.map((s, i) => (i === idx ? { ...s, message: (s.message || '') + token } : s))
    }));
  };

  // Manipulação de Regras / Gatilhos Rápidos (Preço, Sem Interesse, Objeções)
  const addBranchRule = () => {
    setCurrent(prev => ({
      ...prev,
      branchRules: [
        ...(prev.branchRules || []),
        {
          id: 'rule_' + Date.now(),
          name: 'Novo Gatilho (Ex: Perguntou Preço)',
          enabled: true,
          keywords: '',
          response: '',
          afterAction: 'stay_step'
        }
      ]
    }));
  };

  const updateBranchRule = (idx, patch) => {
    setCurrent(prev => ({
      ...prev,
      branchRules: prev.branchRules.map((r, i) => (i === idx ? { ...r, ...patch } : r))
    }));
  };

  const removeBranchRule = (idx) => {
    setCurrent(prev => ({
      ...prev,
      branchRules: prev.branchRules.filter((_, i) => i !== idx)
    }));
  };

  // Simulador Interativo
  const startSimulation = async () => {
    if (!current.steps[0]?.message?.trim()) {
      alert('Escreva primeiro a mensagem da Etapa 1 para testar no simulador.');
      return;
    }
    try {
      const res = await fetch('/api/funnels/simulate', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ funnel: current, stepIndex: 0, incomingText: '', sampleLead: simLead })
      });
      const json = await res.json();
      if (json.success) {
        const balloons = String(json.reply || '')
          .replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '')
          .split(/\n?---SPLIT---\n?/)
          .map(b => b.trim())
          .filter(Boolean);
        setSimMessages(balloons.map(b => ({ role: 'bot', text: b, badge: json.stageTitle })));
        setSimStepIdx(0);
        setSimEnded(json.action === 'handoff' || json.action === 'pause_bot');
      }
    } catch {
      alert('Erro ao iniciar simulação.');
    }
  };

  const sendSimReply = async (presetText = null) => {
    const text = (presetText !== null ? presetText : simInput).trim();
    if (!text) return;
    setSimInput('');

    const updatedMsgs = [...simMessages, { role: 'client', text }];
    setSimMessages(updatedMsgs);

    if (simEnded) return;

    try {
      const res = await fetch('/api/funnels/simulate', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          funnel: current,
          stepIndex: simStepIdx,
          incomingText: text,
          sampleLead: simLead
        })
      });
      const json = await res.json();
      if (json.success) {
        if (json.reply === '[SILENT_PAUSE_HUMAN]') {
          setSimMessages(prev => [
            ...prev,
            { role: 'system', text: `⏸️ Automação encerrada/pausada (${json.stageTitle}) — nenhuma mensagem aleatória enviada!` }
          ]);
          setSimEnded(true);
          return;
        }
        const balloons = String(json.reply || '')
          .replace(/\[HANDOFF\]|\[PAUSE_BOT\]/g, '')
          .split(/\n?---SPLIT---\n?/)
          .map(b => b.trim())
          .filter(Boolean);

        const nextMsgs = balloons.map((b, i) => ({
          role: 'bot',
          text: b,
          badge: i === 0 ? json.stageTitle : null
        }));

        if (json.action === 'handoff') {
          nextMsgs.push({ role: 'system', text: '🚨 [HANDOFF] Bot pausado e conversa transferida para você assumir no WhatsApp!' });
          setSimEnded(true);
        } else if (json.action === 'pause_bot') {
          nextMsgs.push({ role: 'system', text: '🛑 [PAUSE_BOT] Conversa encerrada e robô desligado para este lead.' });
          setSimEnded(true);
        }

        setSimMessages(prev => [...prev, ...nextMsgs]);
        if (typeof json.nextStepIndex === 'number') setSimStepIdx(json.nextStepIndex);
      }
    } catch {
      alert('Erro ao simular etapa.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-white pb-12">
      {/* Cabeçalho Principal */}
      <div className="bg-[#121216] border border-white/10 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-purple-500/20 border border-emerald-500/30 flex items-center justify-center">
              <Target size={20} className="text-emerald-400" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">Construtor de Funil de Scripts (100% Controlado)</h1>
              <p className="text-xs text-gray-400 mt-0.5">
                Monte seu roteiro do zero etapa por etapa. Quando um funil está <strong>ATIVO</strong>, a automação envia <strong>exatamente o seu script</strong> — zero mensagens aleatórias!
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleNewBlankFunnel}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 transition-all"
          >
            <Plus size={15} className="text-emerald-400" /> Criar do Zero (Em Branco)
          </button>
          <button
            type="button"
            onClick={handleLoadStarterTemplate}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 transition-all"
          >
            <Sparkles size={15} className="text-amber-300" /> Carregar Modelo 4 Etapas
          </button>
          <button
            type="button"
            onClick={handleSaveFunnel}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-900/30 transition-all disabled:opacity-50"
          >
            <Save size={15} />
            {saving ? 'Salvando...' : 'Salvar Funil de Script'}
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between ${
          statusBanner.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
        }`}>
          <span>{statusBanner.text}</span>
          {setActiveTab && statusBanner.type === 'success' && (
            <button
              type="button"
              onClick={() => setActiveTab('campanhas')}
              className="ml-4 px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 font-bold whitespace-nowrap"
            >
              Ir para Campanhas →
            </button>
          )}
        </div>
      )}

      {/* Lista de Funis Salvos do Usuário */}
      {!loading && funnels.length > 0 && (
        <div className="bg-[#121216] border border-white/5 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-3">
            Seus Funis Salvos ({funnels.length}) — Clique para editar ou ativar na automação:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {funnels.map(f => {
              const isSelected = current.id === f.id;
              return (
                <div
                  key={f.id}
                  onClick={() => {
                    setCurrent(JSON.parse(JSON.stringify(f)));
                    setSimMessages([]);
                    setSimEnded(false);
                  }}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-purple-600/15 border-purple-500/50'
                      : 'bg-black/40 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-white truncate">{f.name}</span>
                      {f.isActive ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          ● ATIVO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/5 text-gray-400 border border-white/10">
                          Inativo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">
                      {f.steps?.length || 0} etapas • {f.branchRules?.length || 0} gatilhos rápidos
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5" onClick={e => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => handleToggleActivate(f)}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                        f.isActive
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                      }`}
                    >
                      <Power size={12} />
                      {f.isActive ? 'Pausar Funil' : 'Ativar na Automação'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteFunnel(f)}
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20"
                      title="Excluir funil"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Grid Principal: Editor de Etapas (Esquerda 7 cols) + Simulador WhatsApp (Direita 5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUNA ESQUERDA: CONSTRUTOR DO FUNIL */}
        <div className="lg:col-span-7 space-y-5">
          {/* Dados Básicos + Ativação */}
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Nome do Funil *</label>
                <input
                  type="text"
                  value={current.name}
                  onChange={e => setCurrent(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ex: Funil Sites p/ Clínicas e Imobiliárias"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1.5">Objetivo / Observação</label>
                <input
                  type="text"
                  value={current.description || ''}
                  onChange={e => setCurrent(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Ex: Levar o dono para reunião rápida de 10 min"
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/5">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-emerald-300">
                <input
                  type="checkbox"
                  checked={Boolean(current.isActive)}
                  onChange={e => setCurrent(prev => ({ ...prev, isActive: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
                Definir como Funil Ativo Principal (Campanhas + Respostas no WhatsApp seguirão este funil)
              </label>
            </div>
          </div>

          {/* LISTA VISUAL DE ETAPAS DO FUNIL */}
          <div className="space-y-3">
            {current.steps.map((step, idx) => (
              <React.Fragment key={step.id || idx}>
                {idx > 0 && (
                  <div className="flex items-center justify-center py-0.5">
                    <div className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-[11px] font-bold text-purple-300 flex items-center gap-1.5">
                      ↓ Quando o lead responder à Etapa {idx}, envia a Etapa {idx + 1}
                    </div>
                  </div>
                )}

                <div className="bg-[#121216] border border-white/10 hover:border-purple-500/30 rounded-2xl p-5 space-y-3.5 transition-all">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-1">
                      <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={step.title}
                        onChange={e => updateStep(idx, { title: e.target.value })}
                        placeholder={`Título da Etapa ${idx + 1}`}
                        className="flex-1 bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs font-bold text-white focus:border-purple-500 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveStep(idx, -1)}
                        disabled={idx === 0}
                        className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30"
                        title="Subir etapa"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(idx, 1)}
                        disabled={idx === current.steps.length - 1}
                        className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-gray-300 disabled:opacity-30"
                        title="Descer etapa"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(idx)}
                        className="p-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400"
                        title="Remover etapa"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Botões rápidos de variáveis */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] text-gray-400 mr-1">Inserir:</span>
                    {VARIABLE_CHIPS.map(chip => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => appendTokenToStep(idx, chip.token)}
                        className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-purple-500/20 border border-white/10 hover:border-purple-500/30 text-[10px] font-semibold text-purple-300 transition-colors"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={4}
                    value={step.message}
                    onChange={e => updateStep(idx, { message: e.target.value })}
                    placeholder={
                      idx === 0
                        ? 'Escreva a 1ª mensagem exata que será enviada na campanha. Ex: {saudacao}! Vi a {empresa} aqui em {cidade} e queria fazer uma pergunta rápida...'
                        : `Escreva a mensagem exata da Etapa ${idx + 1}. Use ---SPLIT--- se quiser dividir em 2 balões curtos.`
                    }
                    className="w-full bg-black/50 border border-white/10 rounded-xl p-3.5 text-xs text-gray-100 leading-relaxed focus:border-purple-500 focus:outline-none"
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {idx > 0 && (
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Quando disparar esta etapa:</label>
                        <select
                          value={step.advanceTrigger || 'any_human_reply'}
                          onChange={e => updateStep(idx, { advanceTrigger: e.target.value })}
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none"
                        >
                          <option value="any_human_reply">Qualquer resposta humana do lead (Recomendado)</option>
                          <option value="keywords">Somente se a resposta tiver palavras-chave específicas</option>
                        </select>
                      </div>
                    )}

                    <div className={idx === 0 ? 'md:col-span-2' : ''}>
                      <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">Ação após enviar esta etapa:</label>
                      <select
                        value={step.finalAction || 'next_step'}
                        onChange={e => updateStep(idx, { finalAction: e.target.value })}
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none"
                      >
                        <option value="next_step">Aguardar resposta do lead e ir para a próxima etapa</option>
                        <option value="handoff">🚨 Transferir para mim no WhatsApp e pausar o robô ([HANDOFF])</option>
                        <option value="pause_bot">🛑 Encerrar e desligar o robô nesta conversa ([PAUSE_BOT])</option>
                      </select>
                    </div>
                  </div>

                  {idx > 0 && step.advanceTrigger === 'keywords' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-black/30 p-3 rounded-xl border border-white/5">
                      <div>
                        <label className="block text-[10px] font-bold text-purple-300 mb-1">Palavras-chave separadas por vírgula:</label>
                        <input
                          type="text"
                          value={step.triggerKeywords || ''}
                          onChange={e => updateStep(idx, { triggerKeywords: e.target.value })}
                          placeholder="sim, pode, claro, quero, funciona"
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-gray-400 mb-1">Se responder outra coisa (vazio = pausa p/ você):</label>
                        <input
                          type="text"
                          value={step.fallbackMessage || ''}
                          onChange={e => updateStep(idx, { fallbackMessage: e.target.value })}
                          placeholder="Opcional: mensagem caso não tenha a palavra-chave"
                          className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </React.Fragment>
            ))}

            <button
              type="button"
              onClick={addStep}
              className="w-full py-3.5 rounded-2xl border-2 border-dashed border-emerald-500/35 hover:border-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-300 font-extrabold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <Plus size={16} /> Adicionar Nova Etapa ao Funil (Etapa {current.steps.length + 1})
            </button>
          </div>

          {/* GATILHOS ESPECÍFICOS / OBJEÇÕES (PREÇO, SEM INTERESSE, JÁ TEM SITE, ETC.) */}
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <Zap size={16} className="text-amber-400" /> Gatilhos de Resposta Específica / Objeções (Opcional)
                </h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Se o cliente perguntar preço ou disser "não tenho interesse" em qualquer etapa, o robô responde exatamente o que você definir aqui.
                </p>
              </div>
              <button
                type="button"
                onClick={addBranchRule}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Plus size={14} /> Novo Gatilho
              </button>
            </div>

            {(!current.branchRules || current.branchRules.length === 0) ? (
              <p className="text-xs text-gray-500 italic">Nenhum gatilho extra adicionado. Clique em "+ Novo Gatilho" se quiser respostas fixas para Preço, Sem Interesse, etc.</p>
            ) : (
              <div className="space-y-3">
                {current.branchRules.map((rule, rIdx) => (
                  <div key={rule.id || rIdx} className="bg-black/40 border border-white/10 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={rule.name}
                        onChange={e => updateBranchRule(rIdx, { name: e.target.value })}
                        placeholder="Nome do gatilho (ex: Perguntou Preço)"
                        className="flex-1 bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-bold text-amber-300"
                      />
                      <button
                        type="button"
                        onClick={() => removeBranchRule(rIdx)}
                        className="p-1.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 mb-1">Se o cliente escrever qualquer uma destas palavras (separe por vírgula):</label>
                      <input
                        type="text"
                        value={rule.keywords}
                        onChange={e => updateBranchRule(rIdx, { keywords: e.target.value })}
                        placeholder="Ex: quanto custa, qual o valor, preço, orçamento"
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 mb-1">Responder exatamente:</label>
                      <textarea
                        rows={2}
                        value={rule.response}
                        onChange={e => updateBranchRule(rIdx, { response: e.target.value })}
                        placeholder="Escreva a resposta exata para este gatilho..."
                        className="w-full bg-black/50 border border-white/10 rounded-lg p-2.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 mb-1">Depois de enviar esta resposta:</label>
                      <select
                        value={rule.afterAction || 'stay_step'}
                        onChange={e => updateBranchRule(rIdx, { afterAction: e.target.value })}
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="stay_step">Manter na etapa atual e continuar o funil na próxima resposta</option>
                        <option value="advance_step">Avançar +1 etapa no funil</option>
                        <option value="handoff">🚨 Transferir conversa para mim ([HANDOFF])</option>
                        <option value="pause_bot">🛑 Encerrar e parar o robô ([PAUSE_BOT])</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* PROTEÇÃO CONTRA BOTS / URA */}
          <div className="bg-[#121216] border border-white/10 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-cyan-400" /> Regra quando cair em Robô / URA da Empresa
            </h3>
            <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={current.botProtection?.ignorePassiveGreeting !== false}
                onChange={e => setCurrent(prev => ({
                  ...prev,
                  botProtection: { ...prev.botProtection, ignorePassiveGreeting: e.target.checked }
                }))}
                className="w-4 h-4 accent-cyan-500 rounded"
              />
              Ignorar em silêncio mensagens automáticas de boas-vindas/ausência ("Bem-vindo, retornaremos assim que possível")
            </label>
            <div>
              <label className="block text-[10px] font-bold uppercase text-gray-400 mb-1">
                Mensagem única enviada quando cair em URA / Assistente Virtual (pede atendente 1x e para se o robô insistir):
              </label>
              <textarea
                rows={2}
                value={current.botProtection?.attendantMessage || ''}
                onChange={e => setCurrent(prev => ({
                  ...prev,
                  botProtection: { ...prev.botProtection, attendantMessage: e.target.value }
                }))}
                className="w-full bg-black/50 border border-white/10 rounded-xl p-2.5 text-xs text-gray-200"
              />
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA: SIMULADOR DE CONVERSA WHATSAPP EM TEMPO REAL */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
          <div className="bg-[#121216] border border-emerald-500/25 rounded-2xl overflow-hidden shadow-xl">
            <div className="bg-gradient-to-r from-emerald-900/40 to-teal-900/30 border-b border-white/10 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <MessageSquare size={18} className="text-emerald-400" />
                <div>
                  <h3 className="text-sm font-extrabold text-white">Simulador do Funil no WhatsApp</h3>
                  <p className="text-[10px] text-emerald-300/80">Teste cada etapa antes de ligar a campanha</p>
                </div>
              </div>
              <button
                type="button"
                onClick={startSimulation}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-xs flex items-center gap-1 transition-all"
              >
                <Play size={13} /> {simMessages.length > 0 ? 'Reiniciar Teste' : 'Testar Etapa 1'}
              </button>
            </div>

            {/* Empresa fictícia para testar as variáveis */}
            <div className="p-3 bg-black/40 border-b border-white/5 grid grid-cols-3 gap-2 text-[11px]">
              <input
                type="text"
                value={simLead.nome}
                onChange={e => setSimLead(prev => ({ ...prev, nome: e.target.value }))}
                placeholder="Empresa teste"
                className="bg-black/60 border border-white/10 rounded px-2 py-1 text-white"
              />
              <input
                type="text"
                value={simLead.nicho}
                onChange={e => setSimLead(prev => ({ ...prev, nicho: e.target.value }))}
                placeholder="Nicho"
                className="bg-black/60 border border-white/10 rounded px-2 py-1 text-white"
              />
              <input
                type="text"
                value={simLead.cidade}
                onChange={e => setSimLead(prev => ({ ...prev, cidade: e.target.value }))}
                placeholder="Cidade"
                className="bg-black/60 border border-white/10 rounded px-2 py-1 text-white"
              />
            </div>

            {/* Área das mensagens */}
            <div className="h-[370px] overflow-y-auto p-4 space-y-3 bg-[#0b141a]">
              {simMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 px-6">
                  <Play size={28} className="text-emerald-500/50 mb-2" />
                  <p className="text-xs font-semibold text-gray-400">
                    Clique em <strong>"Testar Etapa 1"</strong> acima para ver exatamente como cada balão do seu funil será entregue no WhatsApp!
                  </p>
                </div>
              ) : (
                simMessages.map((m, i) => (
                  <div
                    key={i}
                    className={`flex flex-col ${
                      m.role === 'bot' ? 'items-end' : m.role === 'client' ? 'items-start' : 'items-center'
                    }`}
                  >
                    {m.badge && (
                      <span className="text-[9px] font-bold text-emerald-400 mb-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                        {m.badge}
                      </span>
                    )}
                    {m.role === 'system' ? (
                      <div className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200 text-[11px] font-semibold text-center">
                        {m.text}
                      </div>
                    ) : (
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-line leading-relaxed ${
                          m.role === 'bot'
                            ? 'bg-[#005c4b] text-white rounded-tr-none'
                            : 'bg-[#202c33] text-gray-100 rounded-tl-none'
                        }`}
                      >
                        {m.text}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Respostas rápidas de teste + input */}
            {simMessages.length > 0 && (
              <div className="p-3 bg-[#121216] border-t border-white/10 space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {['Pode explicar sim!', 'Pelo Instagram e indicação', 'Quanto custa?', 'Pode ser às 15h', 'Não tenho interesse'].map(sample => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => sendSimReply(sample)}
                      disabled={simEnded}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-gray-300 disabled:opacity-30"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    sendSimReply();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={simInput}
                    onChange={e => setSimInput(e.target.value)}
                    disabled={simEnded}
                    placeholder={simEnded ? 'Simulação concluída (clique em Reiniciar Teste)' : 'Simule a resposta do cliente...'}
                    className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none disabled:opacity-40"
                  />
                  <button
                    type="submit"
                    disabled={simEnded || !simInput.trim()}
                    className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                  >
                    <Send size={15} />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
