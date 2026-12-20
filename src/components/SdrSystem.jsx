import React, { useState, useEffect, useRef } from 'react';
import LeadScannerDashboard from './LeadScannerDashboard';
import LeadScannerAnalysis from './LeadScannerAnalysis';
import LeadScannerLeads from './LeadScannerLeads';
import LeadScannerMessages from './LeadScannerMessages';
import LeadScannerHistory from './LeadScannerHistory';
import LeadScannerSettings from './LeadScannerSettings';
import LeadScannerAccount from './LeadScannerAccount';
import LeadScannerInvites from './LeadScannerInvites';
import SdrAiTraining from './SdrAiTraining';
import SdrPlaybook from './SdrPlaybook';
import SdrOutreachStudio from './SdrOutreachStudio';
import LeadScannerQuickCrm from './LeadScannerQuickCrm';
import SiteBuilderView from './SiteBuilder/SiteBuilderView';
import LeadScannerGringaLeads from './LeadScannerGringaLeads';
import LeadScannerInternational from './LeadScannerInternational';
import LeadScannerInstagram from './LeadScannerInstagram';
import LeadScannerColdCall from './LeadScannerColdCall';
import SdrScriptFunnelBuilder from './SdrScriptFunnelBuilder';
import AlphaVortexControlPanel from './AlphaVortexControlPanel';
import MobileBottomNav from './MobileBottomNav';
import Instagram from './InstagramIcon';
import { 
  Bot, MessageSquare, PieChart, Users, TrendingUp, Calendar, Clock, 
  CheckCircle, Zap, ShieldCheck, ChevronRight, Activity, Bell, Send,
  Target, BarChart2, MessageCircle, RefreshCcw, Trash2,
  Megaphone, Play, Square, Plus, PenLine, Copy, AlertTriangle, Shuffle,
  Power, Rocket, RotateCcw, Pause, LayoutDashboard, PlusCircle, History, Mail, Settings, User, LogOut, Monitor, Gift, Sparkles, Loader2, Globe, BookOpen, Search, Phone, PhoneCall, X, Check
} from 'lucide-react';

export default function SdrSystem({ userRole, userTier, planInfo, handleLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [notifications, setNotifications] = useState([]);
  const [globalWaData, setGlobalWaData] = useState({ status: 'CONNECTING', qr: null });
  const [dismissWa, setDismissWa] = useState(true);
  
  // Notification Demo
  useEffect(() => {
    const timer = setTimeout(() => {
      setNotifications([{ id: 1, text: 'Novo lead quente: João Silva', time: 'Agora' }]);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  // Global WA Fetch
  const globalWaStatusRef = useRef('CONNECTING');
  useEffect(() => {
    let cancelled = false;
    let timeoutId;
    let consecutiveErrors = 0;

    const fetchWa = async () => {
      try {
        const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
        const res = await fetch('/api/whatsapp/status?t=' + Date.now(), {
          cache: 'no-store',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (cancelled) return;
        if (res.ok) {
          consecutiveErrors = 0;
          const data = await res.json();
          globalWaStatusRef.current = data.status;
          setGlobalWaData(prev => {
            if (prev?.status === data.status && prev?.qr === data.qr && prev?.phone === data.phone && prev?.error === data.error) return prev;
            return data;
          });
          if (data.status === 'CONNECTED') {
            setDismissWa(true);
          }
        } else if (res.status === 401 || res.status === 403) {
          window.dispatchEvent(new CustomEvent('auth:expired'));
          return;
        } else {
          consecutiveErrors++;
          if (consecutiveErrors >= 3) {
            globalWaStatusRef.current = 'DISCONNECTED';
            setGlobalWaData(prev => prev?.status === 'DISCONNECTED' ? prev : { status: 'DISCONNECTED', qr: null });
          }
        }
      } catch(e) {
        consecutiveErrors++;
        if (!cancelled && consecutiveErrors >= 3) {
          globalWaStatusRef.current = 'DISCONNECTED';
          setGlobalWaData(prev => prev?.status === 'DISCONNECTED' ? prev : { status: 'DISCONNECTED', qr: null });
        }
      }

      if (cancelled) return;
      const st = globalWaStatusRef.current;
      const pollDelay = (st === 'STARTING' || st === 'CONNECTING' || st === 'QR_READY') ? 2000 : 4500;
      timeoutId = setTimeout(fetchWa, pollDelay);
    };

    fetchWa();
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div className="sdr-system flex h-full bg-[#0a0a0a] text-white overflow-hidden" style={{fontFamily: 'Inter, sans-serif'}}>
      {/* Sidebar LeadScanner AI */}
      <div className="hidden md:flex w-64 border-r border-white/5 bg-[#0f0f13] flex-col relative z-10 shrink-0">
        <div className="p-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-[0_0_15px_rgba(124,58,237,0.3)]">
              <Bot size={18} className="text-white" />
            </div>
            LeadScanner AI
          </h2>
        </div>
        
        <div className="flex-1 py-2 px-3 space-y-1 overflow-y-auto custom-scrollbar">
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'dashboard' ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/20 text-purple-400 border border-purple-500/20 shadow-[0_0_10px_rgba(124,58,237,0.1)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <LayoutDashboard size={18} /> Dashboard
          </button>
          
          <button 
            onClick={() => setActiveTab('nova_analise')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'nova_analise' ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/20 text-purple-400 border border-purple-500/20 shadow-[0_0_10px_rgba(124,58,237,0.1)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <PlusCircle size={18} /> Nova Análise
          </button>

          <button 
            onClick={() => setActiveTab('instagram_scanner')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'instagram_scanner' ? 'bg-gradient-to-r from-pink-600/25 to-purple-600/25 text-pink-300 border border-pink-500/40 shadow-[0_0_15px_rgba(236,72,153,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Instagram size={18} className={activeTab === 'instagram_scanner' ? 'text-pink-400' : 'text-pink-500'} />
            <span className="flex-1 text-left">Instagram Scanner</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 uppercase border border-pink-500/30">Novo</span>
          </button>

          <button 
            onClick={() => setActiveTab('cold_call')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'cold_call' ? 'bg-gradient-to-r from-cyan-600/25 to-blue-600/25 text-cyan-300 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <PhoneCall size={18} className={activeTab === 'cold_call' ? 'text-cyan-400' : 'text-cyan-500'} />
            <span className="flex-1 text-left">Central de Cold Call</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 uppercase border border-cyan-500/30">Novo</span>
          </button>

          <button 
            onClick={() => setActiveTab('leads_qualificados')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'leads_qualificados' ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/20 text-purple-400 border border-purple-500/20 shadow-[0_0_10px_rgba(124,58,237,0.1)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Activity size={18} /> Leads Qualificados
          </button>

          <button 
            onClick={() => setActiveTab('crm_rapido')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'crm_rapido' ? 'bg-gradient-to-r from-emerald-600/30 to-blue-600/30 text-emerald-300 border border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Send size={18} className={activeTab === 'crm_rapido' ? 'text-emerald-400' : 'text-emerald-500'} />
            <span className="flex-1 text-left">CRM Disparo Rápido</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 uppercase border border-emerald-500/30">1-Clique</span>
          </button>

          <button 
            onClick={() => setActiveTab('prospeccao_internacional')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'prospeccao_internacional' ? 'bg-gradient-to-r from-blue-600/30 to-emerald-600/30 text-blue-300 border border-blue-500/40 shadow-[0_0_15px_rgba(59,130,246,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Globe size={18} className={activeTab === 'prospeccao_internacional' ? 'text-blue-400' : 'text-emerald-400'} />
            <span className="flex-1 text-left">Leads da Gringa</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-500/30 to-blue-500/30 text-emerald-300 uppercase border border-emerald-500/30">Novo</span>
          </button>
          <button 
            onClick={() => setActiveTab('gringa_crm')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'gringa_crm' ? 'bg-gradient-to-r from-emerald-600/20 to-blue-600/20 text-emerald-400 border border-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.1)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Activity size={18} /> CRM Gringa
          </button>

          <button 
            onClick={() => setActiveTab('historico')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'historico' ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/20 text-purple-400 border border-purple-500/20 shadow-[0_0_10px_rgba(124,58,237,0.1)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <History size={18} /> Histórico
          </button>

          <button 
            onClick={() => setActiveTab('mensagens')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'mensagens' ? 'bg-gradient-to-r from-purple-600/20 to-blue-600/20 text-purple-400 border border-purple-500/20 shadow-[0_0_10px_rgba(124,58,237,0.1)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Mail size={18} /> Mensagens
          </button>

          <div className="pt-4 pb-1">
            <p className="px-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider">Ferramentas SDR (Add-ons)</p>
          </div>


          <button 
            onClick={() => setActiveTab('chat')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'chat' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/20 shadow-[0_0_10px_rgba(59,130,246,0.15)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <MessageSquare size={18} /> Conversa IA
          </button>

          <button 
            onClick={() => setActiveTab('sales_ai_panel')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'sales_ai_panel' ? 'bg-gradient-to-r from-purple-600/30 to-cyan-600/30 text-purple-200 border border-purple-500/40 shadow-[0_0_15px_rgba(168,85,247,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Bot size={18} className={activeTab === 'sales_ai_panel' ? 'text-purple-300' : 'text-purple-400'} />
            <span className="flex-1 text-left">Painel Sales AI</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 uppercase border border-purple-500/30">A–G</span>
          </button>

          <button 
            onClick={() => setActiveTab('funil_scripts')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'funil_scripts' ? 'bg-gradient-to-r from-emerald-600/30 to-purple-600/30 text-emerald-300 border border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Target size={18} className={activeTab === 'funil_scripts' ? 'text-emerald-400' : 'text-emerald-500'} />
            <span className="flex-1 text-left">Funil de Scripts</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 uppercase border border-emerald-500/30">Do Zero</span>
          </button>

          <button 
            onClick={() => setActiveTab('campanhas')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'campanhas' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.15)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Megaphone size={18} /> Campanhas Automáticas
          </button>
          
          <button 
            onClick={() => setActiveTab('prompts_site')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'prompts_site' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/20 shadow-[0_0_10px_rgba(168,85,247,0.15)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Monitor size={18} /> Treinamento IA
          </button>

          <button 
            onClick={() => setActiveTab('playbook_sdr')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'playbook_sdr' ? 'bg-gradient-to-r from-amber-500/25 to-orange-500/25 text-amber-300 border border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.2)] font-bold' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <BookOpen size={18} className={activeTab === 'playbook_sdr' ? 'text-amber-400' : 'text-orange-400'} />
            <span className="flex-1 text-left">Playbook SDR 2026</span>
            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 uppercase border border-amber-500/30">Manual</span>
          </button>

          <button 
            onClick={() => setActiveTab('captura')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'captura' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/20 shadow-[0_0_10px_rgba(59,130,246,0.15)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Zap size={18} /> Captura Inteligente
          </button>

          {userRole === 'admin' && (
            <button 
              onClick={() => setActiveTab('convites')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'convites' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.15)]' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
            >
              <Gift size={18} /> Convites
            </button>
          )}

          <div className="pt-4 pb-1">
            <p className="px-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider">Sistema</p>
          </div>

          <button 
            onClick={() => setActiveTab('configuracoes')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'configuracoes' ? 'bg-white/10 text-white border border-white/20' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <Settings size={18} /> Configurações
          </button>

          <button 
            onClick={() => setActiveTab('conta')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium ${activeTab === 'conta' ? 'bg-white/10 text-white border border-white/20' : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'}`}
          >
            <User size={18} /> Minha Conta
          </button>
        </div>
        
        {/* User Profile Footer */}
        <div className="p-4 border-t border-white/5 bg-black/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-600/30 border border-purple-500/50 flex items-center justify-center text-purple-300 font-bold text-sm">
              <User size={18} />
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-bold text-white truncate">
                {(() => {
                  let uname = 'Usuário';
                  try {
                    const stored = localStorage.getItem('sdr_user');
                    if (stored) uname = JSON.parse(atob(stored)).username || 'Usuário';
                  } catch(e) {}
                  return uname.toLowerCase() === 'vitor batista' ? 'Administrador' : uname;
                })()}
              </p>
              <p className="text-xs text-gray-500 truncate">{userRole === 'admin' ? 'Admin' : 'Parceiro'}</p>
            </div>
          </div>
          <button onClick={handleLogout} className="mt-4 w-full flex items-center gap-2 text-xs font-bold text-red-400 hover:text-red-300 transition-colors">
            <LogOut size={14} /> Sair do sistema
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto bg-[#0a0a0f] p-3.5 sm:p-5 md:p-8 pb-24 md:pb-8 relative min-w-0">
        {activeTab === 'dashboard' && <LeadScannerDashboard setActiveTab={setActiveTab} planInfo={planInfo} />}
        {activeTab === 'nova_analise' && <LeadScannerAnalysis setActiveTab={setActiveTab} />}
        {activeTab === 'instagram_scanner' && <LeadScannerInstagram setActiveTab={setActiveTab} />}
        {activeTab === 'cold_call' && <LeadScannerColdCall setActiveTab={setActiveTab} />}
        {activeTab === 'leads_qualificados' && <LeadScannerLeads setActiveTab={setActiveTab} userTier={userTier} />}
        {activeTab === 'crm_rapido' && <LeadScannerQuickCrm />}
        {activeTab === 'estudio_abordagens' && <SdrOutreachStudio setActiveTab={setActiveTab} />}
        {activeTab === 'site_builder' && <SiteBuilderView />}
        {activeTab === 'prospeccao_internacional' && <LeadScannerInternational setActiveTab={setActiveTab} />}
        {activeTab === 'gringa_crm' && <LeadScannerGringaLeads setActiveTab={setActiveTab} userTier={userTier} />}
        {activeTab === 'historico' && <LeadScannerHistory />}
        {activeTab === 'mensagens' && <LeadScannerMessages planInfo={planInfo} userTier={userTier} />}
        {activeTab === 'convites' && <LeadScannerInvites />}
        

        {activeTab === 'chat' && <SdrChat />}
        {activeTab === 'sales_ai_panel' && <AlphaVortexControlPanel />}
        {activeTab === 'captura' && <SdrCapture />}
        {activeTab === 'funil_scripts' && <SdrScriptFunnelBuilder setActiveTab={setActiveTab} />}
        {activeTab === 'campanhas' && <SdrCampaign setActiveTab={setActiveTab} />}
        {activeTab === 'prompts_site' && <SdrAiTraining />}
        {activeTab === 'playbook_sdr' && <SdrPlaybook />}
        
        {activeTab === 'admin' && <SdrAdmin />}
        {activeTab === 'configuracoes' && <LeadScannerSettings userTier={userTier} />}
        {activeTab === 'conta' && <LeadScannerAccount />}
      </div>

      <MobileBottomNav activeTab={activeTab} setActiveTab={setActiveTab} userRole={userRole} handleLogout={handleLogout} />
      {/* GLOBAL WHATSAPP CONNECTION MODAL */}
      {!dismissWa && globalWaData.status !== 'CONNECTED' && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121212] border border-white/10 rounded-2xl p-8 max-w-md w-full shadow-2xl flex flex-col items-center text-center relative overflow-hidden animate-fade-in">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-500"></div>
            
            <div className="w-20 h-20 bg-blue-500/10 rounded-full flex items-center justify-center mb-6 border border-blue-500/20 shadow-[0_0_30px_rgba(59,130,246,0.2)]">
              <Bot size={40} className="text-blue-400" />
            </div>
            
            <h2 className="text-2xl font-bold text-white mb-2">Conecte o WhatsApp</h2>
            <p className="text-gray-400 mb-8 text-sm">O Agente SDR precisa estar conectado ao WhatsApp para enviar mensagens e operar campanhas automaticamente.</p>
            
            {globalWaData.status === 'QR_READY' && globalWaData.qr ? (
              <div className="space-y-4 mb-6">
                <div className="bg-white p-4 rounded-xl shadow-xl shadow-white/5 border border-white/20">
                  <img src={globalWaData.qr} alt="QR Code WhatsApp" className="w-64 h-64 object-contain mx-auto" />
                </div>
                <div className="w-full text-center p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-sm font-bold text-emerald-400 flex items-center justify-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
                    Aponte a câmera do WhatsApp para o código
                  </p>
                  <p className="text-xs text-gray-400 mt-1">Dispositivos conectados &gt; Conectar aparelho</p>
                </div>
                <button
                  onClick={() => {
                    setGlobalWaData({ status: 'STARTING', qr: null });
                    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
                    fetch('/api/whatsapp/reconnect', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                      },
                      body: JSON.stringify({ resetSession: true })
                    });
                  }}
                  className="text-xs text-gray-400 hover:text-white underline block mx-auto transition-colors"
                >
                  🔄 Gerar Novo QR Code
                </button>
              </div>
            ) : (globalWaData.status === 'STARTING' || globalWaData.status === 'CONNECTING') ? (
              <div className="flex flex-col items-center justify-center h-48 mb-6 bg-white/5 rounded-xl w-full border border-white/5 text-center p-4">
                <RefreshCcw size={36} className="text-purple-400 animate-spin mb-3" />
                <p className="text-white font-bold text-base">
                  {globalWaData.status === 'CONNECTING' ? 'Celular conectado! Sincronizando...' : 'Iniciando WhatsApp...'}
                </p>
                <p className="text-purple-300/80 text-xs mt-1">
                  {globalWaData.status === 'CONNECTING'
                    ? 'Aguarde alguns segundos enquanto o sistema finaliza a conexão.'
                    : 'Carregando o WhatsApp Web. O QR Code aparecerá em aproximadamente 10 a 20 segundos.'}
                </p>
                <div className="w-48 h-1 bg-white/10 rounded-full mx-auto mt-4 overflow-hidden">
                  <div className="w-full h-full bg-gradient-to-r from-purple-500 to-emerald-400 animate-pulse"></div>
                </div>
              </div>
            ) : globalWaData.status === 'DISCONNECTED' ? (
              <div className="flex flex-col items-center justify-center h-48 mb-6 bg-white/5 rounded-xl w-full border border-white/5">
                <button 
                  onClick={() => {
                    setGlobalWaData({ status: 'STARTING', qr: null });
                    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
                    fetch('/api/whatsapp/reconnect', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
                      },
                      body: JSON.stringify({ resetSession: false })
                    });
                  }}
                  className="px-6 py-3 bg-purple-600 hover:bg-purple-500 rounded-xl text-white font-bold transition-colors shadow-[0_0_20px_rgba(168,85,247,0.3)]"
                >
                  Gerar QR Code
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 mb-6 bg-white/5 rounded-xl w-full border border-white/5">
                <RefreshCcw size={32} className="text-gray-500 animate-spin mb-4" />
                <p className="text-gray-500 text-sm">Iniciando conexão...</p>
              </div>
            )}

            <button 
              onClick={() => setDismissWa(true)}
              className="px-4 py-2 text-xs text-gray-500 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
            >
              Continuar sem conectar por enquanto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SdrDashboard() {
  const [waData, setWaData] = useState({ status: 'DISCONNECTED', qr: null });
  const [leadStats, setLeadStats] = useState({
    total: 0,
    quentes: 0,
    mornos: 0,
    frios: 0
  });
  const [autoSend, setAutoSend] = useState({ enabled: false, running: false, stats: { sent: 0, failed: 0, skipped: 0, lastSentAt: null, lastLeadName: null }, pendingCount: 0 });
  const [togglingAuto, setTogglingAuto] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      // 1. Fetch WhatsApp Status
      try {
        const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
        const resWa = await fetch('/api/whatsapp/status?t=' + Date.now(), { headers: token ? { 'Authorization': `Bearer ${token}` } : {} });
        if (resWa.ok) {
          const newWa = await resWa.json();
          setWaData(prev => (prev?.status === newWa?.status && prev?.qr === newWa?.qr) ? prev : newWa);
        }
      } catch (e) {}
      
      // 2. Fetch Lightweight Leads Stats (no heavy lead payload)
      try {
        const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
        const resStats = await fetch('/api/leads/stats', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} });
        if (resStats.ok) {
          const stats = await resStats.json();
          setLeadStats(prev => {
            if (
              prev.total === stats.total &&
              prev.quentes === stats.quentes &&
              prev.mornos === stats.mornos &&
              prev.frios === stats.frios
            ) {
              return prev; // Mesma referência: React pula re-renderização!
            }
            return stats;
          });
        }
      } catch (e) {}

      // 3. Fetch Auto-Send Status
      try {
        const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
        const resAuto = await fetch('/api/autosend/status', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} });
        if (resAuto.ok) {
          const newAuto = await resAuto.json();
          setAutoSend(prev => (prev?.enabled === newAuto?.enabled && prev?.sentToday === newAuto?.sentToday) ? prev : newAuto);
        }
      } catch (e) {}
    };
    
    fetchData();
    const interval = setInterval(fetchData, 2500);
    return () => clearInterval(interval);
  }, []);

  const toggleAutoSend = async () => {
    setTogglingAuto(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      const res = await fetch('/api/autosend/toggle', { method: 'POST', headers: token ? { 'Authorization': `Bearer ${token}` } : {} });
      if (res.ok) {
        const data = await res.json();
        setAutoSend(prev => ({ ...prev, enabled: data.enabled }));
      }
    } catch (e) {
      console.error('Erro ao alternar piloto automático', e);
    }
    setTogglingAuto(false);
  };

  const resetAutoStats = async () => {
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      await fetch('/api/autosend/reset-stats', { method: 'POST', headers: token ? { 'Authorization': `Bearer ${token}` } : {} });
    } catch (e) {}
  };

  const resetLeadFlags = async () => {
    if (!window.confirm('Isso vai permitir que TODOS os leads recebam mensagem novamente. Tem certeza?')) return;
    try {
      await fetch('/api/autosend/reset-leads', { method: 'POST' });
    } catch (e) {}
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="mb-8 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Painel SDR</h1>
          <p className="text-gray-400">Visão geral do funil de conversão e performance do Agente IA.</p>
        </div>
        
        {/* WhatsApp Connection Status Widget */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-4">
          <div className="flex flex-col">
            <span className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Status do Bot WhatsApp</span>
            {waData.status === 'CONNECTED' && <span className="text-emerald-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div> Conectado e Operando</span>}
            {waData.status === 'QR_READY' && <span className="text-orange-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse"></div> Aguardando Leitura</span>}
            {waData.status === 'CONNECTING' && <span className="text-purple-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></div> Sincronizando WhatsApp...</span>}
            {waData.status === 'STARTING' && <span className="text-blue-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></div> Iniciando WhatsApp...</span>}
            {waData.status === 'DISCONNECTED' && <span className="text-red-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-400"></div> Desconectado</span>}
          </div>
          
          {waData.status === 'QR_READY' && waData.qr && (
            <div className="bg-white p-2 rounded-xl">
              <img src={waData.qr} alt="QR Code WhatsApp" className="w-48 h-48 object-contain" />
            </div>
          )}
          {waData.status === 'QR_READY' && (
             <div className="text-sm font-medium text-gray-400 max-w-[140px] text-center">
               Aponte a câmera do WhatsApp para iniciar
             </div>
          )}
        </div>
      </header>

      {/* PILOTO AUTOMÁTICO */}
      <div className={`border rounded-2xl p-6 relative overflow-hidden transition-all duration-500 ${
        autoSend.enabled 
          ? 'bg-gradient-to-r from-emerald-500/10 to-blue-500/10 border-emerald-500/30 shadow-[0_0_30px_rgba(16,185,129,0.1)]' 
          : 'bg-white/5 border-white/10'
      }`}>
        {autoSend.enabled && autoSend.running && (
          <div className="absolute top-0 left-0 h-1 w-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-emerald-400 to-blue-400 animate-pulse" style={{width: '100%'}}></div>
          </div>
        )}
        
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl transition-all duration-300 ${
              autoSend.enabled 
                ? 'bg-gradient-to-br from-emerald-500 to-blue-500 shadow-lg shadow-emerald-500/25' 
                : 'bg-white/10'
            }`}>
              <Rocket size={22} className="text-white" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                Piloto Automático
                {autoSend.enabled && autoSend.running && (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-[10px] uppercase tracking-wider font-bold animate-pulse">Ativo</span>
                )}
                {autoSend.enabled && !autoSend.running && (
                  <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 rounded-full text-[10px] uppercase tracking-wider font-bold">Aguardando</span>
                )}
              </h3>
              <p className="text-xs text-gray-400">Envia mensagens automaticamente para novos leads</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {autoSend.enabled && (
              <div className="flex gap-1">
                <button onClick={resetAutoStats} title="Resetar estatísticas" className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors text-gray-400 hover:text-white">
                  <RotateCcw size={14} />
                </button>
                <button onClick={resetLeadFlags} title="Reenviar para todos" className="p-2 bg-white/10 rounded-lg hover:bg-white/20 transition-colors text-gray-400 hover:text-white">
                  <RefreshCcw size={14} />
                </button>
              </div>
            )}
            <button 
              onClick={toggleAutoSend}
              disabled={togglingAuto || waData.status !== 'CONNECTED'}
              className={`relative flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all duration-300 ${
                autoSend.enabled
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500 hover:text-white'
                  : waData.status !== 'CONNECTED'
                    ? 'bg-gray-500/20 text-gray-500 border border-gray-500/20 cursor-not-allowed'
                    : 'bg-gradient-to-r from-emerald-500 to-blue-500 text-white shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:scale-105'
              }`}
            >
              {togglingAuto ? (
                <RefreshCcw size={16} className="animate-spin" />
              ) : autoSend.enabled ? (
                <><Pause size={16} /> Desativar</>
              ) : (
                <><Power size={16} /> Ativar Piloto</>
              )}
            </button>
          </div>
        </div>

        {waData.status !== 'CONNECTED' && !autoSend.enabled && (
          <div className="flex items-center gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-xs text-yellow-400">
            <AlertTriangle size={14} />
            <span>Conecte o WhatsApp primeiro para ativar o Piloto Automático.</span>
          </div>
        )}

        {(autoSend.enabled || autoSend.stats.sent > 0) && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-4">
            <div className="bg-black/30 rounded-xl p-3 text-center border border-white/5">
              <p className="text-2xl font-bold text-emerald-400">{autoSend.stats.sent}</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-1">Enviadas</p>
            </div>
            <div className="bg-black/30 rounded-xl p-3 text-center border border-white/5">
              <p className="text-2xl font-bold text-red-400">{autoSend.stats.failed}</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-1">Falhas</p>
            </div>
            <div className="bg-black/30 rounded-xl p-3 text-center border border-white/5">
              <p className="text-2xl font-bold text-yellow-400">{autoSend.stats.skipped}</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-1">Sem WhatsApp</p>
            </div>
            <div className="bg-black/30 rounded-xl p-3 text-center border border-white/5">
              <p className="text-2xl font-bold text-blue-400">{autoSend.pendingCount}</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-1">Pendentes</p>
            </div>
            <div className="bg-black/30 rounded-xl p-3 text-center border border-white/5">
              <p className="text-sm font-bold text-white truncate">{autoSend.stats.lastLeadName || '—'}</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider mt-1">Último Envio</p>
              {autoSend.stats.lastSentAt && (
                <p className="text-[9px] text-gray-600 mt-0.5">{new Date(autoSend.stats.lastSentAt).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'})}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* KPIs Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KpiCard title="Total de Leads" value={leadStats.total.toString()} icon={<Users size={20}/>} color="from-blue-500 to-blue-600" delay="0ms" trend="Base de dados" />
        <KpiCard title="Leads Quentes" value={leadStats.quentes.toString()} icon={<Zap size={20}/>} color="from-orange-500 to-red-500" delay="100ms" trend="Alta Conversão" />
        <KpiCard title="Leads Mornos" value={leadStats.mornos.toString()} icon={<Calendar size={20}/>} color="from-emerald-500 to-teal-500" delay="200ms" trend="Nutrição IA" />
        <KpiCard title="Leads Frios" value={leadStats.frios.toString()} icon={<MessageCircle size={20}/>} color="from-purple-500 to-pink-500" delay="300ms" trend="Descarte/Pesquisa" />
      </div>

      {/* Main Charts area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-500"></div>
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><TrendingUp size={18} className="text-blue-400"/> Funil Visual de Conversão</h3>
          
          <div className="space-y-4">
            {/* Real Pipeline Bars */}
            <div>
              <div className="flex justify-between text-sm mb-1"><span className="text-gray-400">1. Base Total de Leads</span><span className="font-bold">{leadStats.total}</span></div>
              <div className="w-full bg-white/10 rounded-full h-3"><div className="bg-blue-500 h-3 rounded-full" style={{width: '100%'}}></div></div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1"><span className="text-gray-400">2. Mornos (Engajamento Inicial)</span><span className="font-bold">{leadStats.mornos}</span></div>
              <div className="w-full bg-white/10 rounded-full h-3"><div className="bg-purple-500 h-3 rounded-full" style={{width: `${leadStats.total > 0 ? (leadStats.mornos / leadStats.total) * 100 : 0}%`}}></div></div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1"><span className="text-gray-400">3. Quentes (Qualificados pela IA)</span><span className="font-bold">{leadStats.quentes}</span></div>
              <div className="w-full bg-white/10 rounded-full h-3"><div className="bg-orange-500 h-3 rounded-full" style={{width: `${leadStats.total > 0 ? (leadStats.quentes / leadStats.total) * 100 : 0}%`}}></div></div>
            </div>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden">
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><Activity size={18} className="text-emerald-400"/> Atividade Recente</h3>
          <div className="space-y-4">
            <ActivityItem time="Agora" title="Reunião Marcada" desc="Lead 'TechCorp' agendou call para amanhã." type="success" />
            <ActivityItem time="5m atrás" title="Follow-up Automático" desc="Mensagem de dia 3 enviada para 12 leads." type="info" />
            <ActivityItem time="12m atrás" title="Nova Resposta" desc="Lead interessado no plano Pro." type="warning" />
            <ActivityItem time="1h atrás" title="Classificação IA" desc="24 leads marcados como Quentes." type="default" />
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, icon, color, delay, trend }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden hover:-translate-y-1 transition-transform duration-300 group" style={{animationDelay: delay}}>
      <div className={`absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br ${color} rounded-full opacity-20 blur-xl group-hover:opacity-40 transition-opacity`}></div>
      <div className="flex justify-between items-start mb-4 relative z-10">
        <h3 className="text-sm text-gray-400 font-medium">{title}</h3>
        <div className={`p-2 rounded-lg bg-gradient-to-br ${color} bg-opacity-20 backdrop-blur-sm`}>
          {icon}
        </div>
      </div>
      <div className="relative z-10">
        <h2 className="text-3xl font-bold text-white tracking-tight">{value}</h2>
        <p className="text-xs text-emerald-400 mt-2 font-medium bg-emerald-400/10 inline-block px-2 py-1 rounded">{trend}</p>
      </div>
    </div>
  );
}

function ActivityItem({ time, title, desc, type }) {
  const colors = {
    success: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
    info: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    warning: 'text-orange-400 bg-orange-400/10 border-orange-400/20',
    default: 'text-gray-400 bg-gray-400/10 border-gray-400/20'
  };
  return (
    <div className="flex gap-4 items-start">
      <div className={`mt-1 p-1.5 rounded-full border ${colors[type]}`}>
        <div className="w-1.5 h-1.5 rounded-full bg-current"></div>
      </div>
      <div>
        <p className="text-sm font-bold text-gray-200">{title} <span className="text-xs font-normal text-gray-500 ml-2">{time}</span></p>
        <p className="text-xs text-gray-400 mt-1">{desc}</p>
      </div>
    </div>
  );
}

function SdrChat() {
  const [chatOfferType, setChatOfferType] = useState('site');
  const [messages, setMessages] = useState([
    { id: 1, sender: 'ia', text: 'Olá! Vi que a Empresa Demo tem ótimas avaliações em Estética aqui em São Paulo. Desenvolvemos uma demonstração prática para aumentar o recebimento de orçamentos de vocês direto pelo WhatsApp. Posso te mandar uma prévia rápida de 30 segundos?', time: '14:32' },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleOfferSwitch = (newOffer) => {
    setChatOfferType(newOffer);
    const openingByOffer = {
      site: 'Olá! Vi que a Empresa Demo tem ótimas avaliações em Estética aqui em São Paulo. Desenvolvemos uma demonstração de site moderno com botão direto pro WhatsApp de vocês. Posso te mandar uma prévia rápida de 30 segundos?',
      sistema: 'Olá! Vi o trabalho da Empresa Demo em São Paulo. Desenvolvemos um sistema simples de agendamento online e controle de clientes no celular que elimina papelada e furos na agenda. Posso te mandar uma demonstração de 30 segundos?',
      automacao: 'Olá! Vi a reputação da Empresa Demo no Google em São Paulo. Criamos um Atendente Inteligente com IA no WhatsApp que responde clientes em 3 segundos 24h por dia e agenda no automático. Posso te mostrar uma demonstração rápida?'
    };
    setMessages([
      { id: Date.now(), sender: 'ia', text: openingByOffer[newOffer], time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) }
    ]);
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    const newMsg = { id: Date.now(), sender: 'lead', text: input, time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) };
    
    // Add user message to state
    const currentMessages = [...messages, newMsg];
    setMessages(currentMessages);
    setInput('');
    setIsTyping(true);

    try {
      const token = localStorage.getItem('sdr_jwt_token');
      // Prepare history for OpenAI
      const history = currentMessages.map(m => ({
        role: m.sender === 'ia' ? 'assistant' : 'user',
        content: m.text
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          message: newMsg.text,
          history: history.slice(0, -1),
          leadInfo: {
            nome: 'Empresa Demo',
            contato: 'Carlos',
            nicho: 'Estética',
            cidade: 'São Paulo',
            tipoOferta: chatOfferType
          }
        })
      });

      const data = await res.json();
      
      setIsTyping(false);
      
      if (data.error) {
        setMessages(prev => [...prev, {
          id: Date.now()+1, 
          sender: 'ia', 
          text: '⚠️ Erro: ' + data.error + (data.suggestion ? ' ' + data.suggestion : ''), 
          time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now()+1, 
          sender: 'ia', 
          text: data.reply, 
          time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
        }]);
      }

    } catch (err) {
      setIsTyping(false);
      setMessages(prev => [...prev, {
        id: Date.now()+1, 
        sender: 'ia', 
        text: '⚠️ Falha ao conectar com o servidor local. Verifique se o server.js está rodando na porta 3001.', 
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
      }]);
    }
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col xl:flex-row gap-6 animate-slide-in">
      {/* Chat Area */}
      <div className="flex-1 bg-white/5 border border-white/10 rounded-2xl flex flex-col overflow-hidden relative shadow-2xl">
        <div className="p-4 border-b border-white/10 bg-black/40 backdrop-blur-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center border-2 border-black">
                <Bot size={20} className="text-white" />
              </div>
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-black rounded-full"></div>
            </div>
            <div>
              <h3 className="font-bold text-white flex items-center gap-2">Agente SDR Pro <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/20 text-blue-400 border border-blue-500/30 uppercase tracking-wider">IA</span></h3>
              <p className="text-xs text-emerald-400">Online e operando</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'site', label: '🌐 Oferta: Site' },
              { id: 'sistema', label: '💻 Oferta: Sistema' },
              { id: 'automacao', label: '🤖 Oferta: Automação IA' }
            ].map(o => (
              <button
                key={o.id}
                type="button"
                onClick={() => handleOfferSwitch(o.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                  chatOfferType === o.id
                    ? 'bg-purple-600/30 text-purple-200 border-purple-500/50 shadow-sm'
                    : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'
                }`}
              >
                {o.label}
              </button>
            ))}
            <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full text-xs font-bold flex items-center gap-1">
              <Zap size={12}/> Meta: Reunião 15min
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.sender === 'ia' ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-[70%] p-4 rounded-2xl relative group ${
                m.sender === 'ia' 
                  ? 'bg-white/10 rounded-tl-sm text-gray-200 border border-white/5 shadow-lg' 
                  : 'bg-gradient-to-r from-blue-600 to-blue-500 rounded-tr-sm text-white shadow-xl shadow-blue-500/20'
              }`}>
                <p className="text-sm leading-relaxed">{m.text}</p>
                <p className={`text-[10px] mt-2 opacity-0 group-hover:opacity-100 transition-opacity ${m.sender === 'ia' ? 'text-gray-400' : 'text-blue-200 text-right'}`}>{m.time}</p>
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-white/10 border border-white/5 p-4 rounded-2xl rounded-tl-sm max-w-[70%]">
                <div className="flex gap-1.5 items-center h-4">
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-4 border-t border-white/10 bg-black/40">
          <div className="relative">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Simule a resposta do lead..." 
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-4 pr-12 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
            />
            <button onClick={handleSend} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Barra Lateral de Inteligência */}
      <div className="w-full xl:w-80 space-y-6">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="font-bold mb-4 flex items-center gap-2"><ShieldCheck size={16} className="text-emerald-400"/> Análise Cognitiva do Lead</h3>
          <div className="space-y-4">
            <div>
              <p className="text-xs text-gray-400 mb-1">Intenção de Compra</p>
              <div className="w-full bg-white/10 rounded-full h-2"><div className="bg-orange-500 h-2 rounded-full" style={{width: '85%'}}></div></div>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">Poder de Decisão</p>
              <div className="w-full bg-white/10 rounded-full h-2"><div className="bg-blue-500 h-2 rounded-full" style={{width: '95%'}}></div></div>
            </div>
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg mt-4">
              <p className="text-xs text-blue-200 leading-relaxed">
                <span className="font-bold text-blue-400">Insights da IA:</span> Este lead mostrou interesse ao mencionar que "usa mais o Instagram". A objeção principal é a falta de tempo/conhecimento técnico, não financeira. Estratégia atual: Oferecer a prévia visual gratuita para tangibilizar o valor.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h3 className="font-bold mb-4 flex items-center gap-2"><Clock size={16} className="text-purple-400"/> Acompanhamentos Programados</h3>
          <div className="relative pl-4 border-l border-white/10 space-y-6">
            <div className="relative">
              <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-black"></div>
              <p className="text-sm font-bold">1 Hora (Enviada)</p>
              <p className="text-xs text-gray-400">Mensagem de conexão inicial.</p>
            </div>
            <div className="relative">
              <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-blue-500 ring-4 ring-black animate-pulse"></div>
              <p className="text-sm font-bold text-blue-400">Amanhã 09:00 (Pendente)</p>
              <p className="text-xs text-gray-400">Confirmação de interesse / Retomada.</p>
            </div>
            <div className="relative">
              <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-white/20 ring-4 ring-black"></div>
              <p className="text-sm font-bold text-gray-500">Dia 3 (Agendado)</p>
              <p className="text-xs text-gray-500">Gatilho de escassez / Oportunidade.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SdrCapture() {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = () => {
    navigator.clipboard.writeText('<script src="https://api.leadscanner.ai/sdr/widget.js" data-id="xyz123"></script>');
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto py-8 animate-fade-in">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold text-white mb-4">Captura Inteligente</h1>
        <p className="text-gray-400 max-w-xl mx-auto">Configure os formulários inteligentes do seu site. Os dados são imediatamente enviados para a IA SDR que inicia a qualificação e conversa em segundos.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 relative overflow-hidden backdrop-blur-xl shadow-2xl">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500 rounded-full opacity-10 blur-3xl"></div>
          <h2 className="text-xl font-bold mb-6 text-white">Configurar Formulário</h2>
          
          <form className="space-y-4 relative z-10" onSubmit={e => e.preventDefault()}>
            <div>
              <label className="block text-xs font-bold text-gray-400 mb-1 uppercase tracking-wider">Campos Ativos</label>
              <div className="space-y-2 mt-2">
                {['Nome', 'Empresa', 'WhatsApp (obrigatório)', 'Nicho', 'Faturamento', 'Principal Dificuldade'].map((campo, i) => (
                  <label key={i} className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-lg cursor-pointer hover:bg-white/10 transition-colors">
                    <input type="checkbox" defaultChecked={i < 4} className="w-4 h-4 rounded bg-black border-white/20 text-blue-500 focus:ring-blue-500 focus:ring-offset-gray-900" />
                    <span className="text-sm">{campo}</span>
                  </label>
                ))}
              </div>
            </div>
            
            <button 
              onClick={handleCopy}
              className="w-full py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/25 transition-all mt-6"
            >
              {copied ? 'Código Copiado!' : 'Gerar Código de Incorporação'}
            </button>
          </form>
        </div>

        <div className="bg-gradient-to-br from-[#1a1a1a] to-[#0a0a0a] border border-white/10 rounded-2xl p-8 flex flex-col justify-center items-center text-center shadow-2xl relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 mix-blend-overlay"></div>
          
          <div className="w-16 h-16 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-2xl flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(52,211,153,0.3)] rotate-3">
            <CheckCircle size={32} className="text-black" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Automação Ativa</h2>
          <p className="text-gray-400 text-sm leading-relaxed mb-8">
            Sempre que um lead preencher o formulário, a Inteligência Artificial fará a classificação (Quente, Morno, Frio) e iniciará o contato no WhatsApp em <b>30 segundos</b> se estiver dentro do perfil.
          </p>
          
          <div className="w-full bg-black/40 p-4 rounded-xl border border-white/5 relative group cursor-pointer" onClick={handleCopy}>
            <p className="text-xs text-gray-500 font-mono text-left break-all">
              &lt;script src="https://api.leadscanner.ai/sdr/widget.js" data-id="xyz123"&gt;&lt;/script&gt;
            </p>
            <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl">
              <span className="bg-black/80 px-3 py-1 rounded text-xs font-bold text-white">Clique para copiar</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SdrCampaign({ setActiveTab }) {
  const [leads, setLeads] = useState([]);
  const [selectedLeads, setSelectedLeads] = useState(new Set());
  const [campaign, setCampaign] = useState({ isRunning: false, total: 0, sent: 0, failed: 0, skipped: 0, currentLead: null, actionLog: [] });
  const [settings, setSettings] = useState({ delayMin: 45, delayMax: 120, batchSize: 15, batchPause: 600 });
  const [attachPdf, setAttachPdf] = useState(true);

  // Sub-Aba: Disparos Personalizados vs Criador de Abordagens 4C
  const [campaignSubTab, setCampaignSubTab] = useState('campanhas'); // 'campanhas' | 'criador_4c'

  // Configuração da Oferta Comercial (O que você vai vender)
  const [offerType, setOfferType] = useState('site'); // 'site' | 'sistema' | 'automacao'
  const [angle, setAngle] = useState('auto'); // 'auto' | 'direto' | 'google_maps' | 'demo_mobile' | 'consultivo'
  const [salesperson, setSalesperson] = useState('Vitor Batista');

  // Mensagens Personalizadas por Estabelecimento { [leadId]: 'texto...' }
  const [personalizedMessages, setPersonalizedMessages] = useState({});
  const [isGeneratingPersonalized, setIsGeneratingPersonalized] = useState(false);
  const [editingLeadId, setEditingLeadId] = useState(null);
  const [editLeadText, setEditLeadText] = useState('');
  const [regeneratingLeadId, setRegeneratingLeadId] = useState(null);
  const [copiedLeadId, setCopiedLeadId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'selected' | 'ready' | 'pending'

  // Modal e Ações de Adicionar Lead de Teste por WhatsApp
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [testForm, setTestForm] = useState({
    whatsapp: '',
    nome: '',
    nicho: 'Barbearia',
    cidade: 'Belo Horizonte, MG',
    semSite: true,
    rating: '4.9',
    reviews: '38'
  });
  const [isSavingLead, setIsSavingLead] = useState(false);
  const [directSendingId, setDirectSendingId] = useState(null);
  const [directTestStatus, setDirectTestStatus] = useState(null); // { type: 'success' | 'error', message: '' }
  const [activeFunnelInfo, setActiveFunnelInfo] = useState(null);
  const [baseApproach, setBaseApproach] = useState(() => localStorage.getItem('sdr_base_approach_identity') || 'Oi, tudo bem? Vi a {empresa} em {cidade} e sei como depender de aplicativos de terceiros ou responder pedido manual no pico trava o delivery. Imagina seu cliente abrindo um cardápio próprio da {empresa} no celular e gerando muito mais pedidos no WhatsApp sem taxa. Posso te mostrar uma prévia gratuita sem compromisso?');
  const [useBaseApproachIdentity, setUseBaseApproachIdentity] = useState(() => localStorage.getItem('sdr_use_base_approach') === 'true');
  const [identityPreviews, setIdentityPreviews] = useState([]);
  const [loadingIdentityPreviews, setLoadingIdentityPreviews] = useState(false);

  const handleSaveBaseApproach = (val) => {
    setBaseApproach(val);
    localStorage.setItem('sdr_base_approach_identity', val);
  };

  const handleToggleBaseApproach = (checked) => {
    setUseBaseApproachIdentity(checked);
    localStorage.setItem('sdr_use_base_approach', checked ? 'true' : 'false');
  };

  const handlePreviewIdentityVariations = async () => {
    if (!baseApproach.trim()) return alert('Escreva sua abordagem base primeiro.');
    setLoadingIdentityPreviews(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      const sampleLead = leads.find(l => selectedLeads.has(l.id)) || leads[0] || { nome: 'Sabor da Brasa Delivery', nicho: 'hamburgueria', cidade: 'Belo Horizonte' };
      const res = await fetch('/api/ai/preview-identity-variations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ baseApproach, sampleLead, count: 5 })
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.variations)) {
        setIdentityPreviews(data.variations);
      }
    } catch (e) {
      console.error(e);
    }
    setLoadingIdentityPreviews(false);
  };

  useEffect(() => {
    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
    fetch('/api/funnels?t=' + Date.now(), {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    })
      .then(r => r.json())
      .then(j => {
        if (j?.success && Array.isArray(j.data)) {
          const act = j.data.find(f => f.isActive) || null;
          setActiveFunnelInfo(act);
        }
      })
      .catch(() => {});

    fetch('/api/leads?t=' + Date.now(), {
      headers: token ? { 'Authorization': `Bearer ${token}` } : {}
    })
      .then(r => r.json())
      .then(j => { 
        if (j.data && Array.isArray(j.data)) {
          const normalized = j.data.map(l => ({
            ...l,
            whatsapp: (l.whatsapp && l.whatsapp !== 'não informado') ? l.whatsapp : (l.telefone || l.whatsapp)
          }));
          setLeads(normalized); 
          const savedMsgs = {};
          normalized.forEach(l => {
            if (l.personalizedMessage && String(l.personalizedMessage).trim()) {
              savedMsgs[l.id] = l.personalizedMessage;
            }
          });
          if (Object.keys(savedMsgs).length > 0) {
            setPersonalizedMessages(prev => ({ ...savedMsgs, ...prev }));
          }
          const pre = sessionStorage.getItem('preSelectedLeads') || localStorage.getItem('preSelectedLeads');
          let selected = new Set();
          if (pre) {
            try {
              const parsed = JSON.parse(pre);
              const preIds = new Set((Array.isArray(parsed) ? parsed : []).map(String));
              const validPreIds = normalized
                .filter(l => preIds.has(String(l.id)) && l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5)
                .map(l => l.id);
              if (validPreIds.length > 0) {
                selected = new Set(validPreIds);
              }
            } catch(e) {}
          }
          
          // Se não havia pré-seleção ou os IDs não bateram, pré-seleciona os leads com WhatsApp válido por padrão
          if (selected.size === 0) {
            const allValid = normalized
              .filter(l => l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5)
              .map(l => l.id);
            selected = new Set(allValid);
          }
          setSelectedLeads(selected);
        }
      })
      .catch(err => {
        console.error('Erro ao carregar leads para campanha:', err);
      });
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
    const authHeaders = token ? { 'Authorization': `Bearer ${token}` } : {};
    fetch('/api/whatsapp/campaign/status', { headers: authHeaders }).then(r => r.json()).then(setCampaign).catch(() => {});
    if (!campaign.isRunning) return;
    const interval = setInterval(() => {
      fetch('/api/whatsapp/campaign/status', { headers: authHeaders }).then(r => r.json()).then(setCampaign).catch(() => {});
    }, 3000);
    return () => clearInterval(interval);
  }, [campaign.isRunning]);

  const toggleLead = (id) => { 
    setSelectedLeads(prev => { 
      const n = new Set(prev); 
      n.has(id) ? n.delete(id) : n.add(id); 
      return n; 
    }); 
  };

  const selectAll = () => { 
    const valid = leads.filter(l => l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5); 
    setSelectedLeads(new Set(valid.map(l => l.id))); 
  };

  const clearSelection = () => {
    setSelectedLeads(new Set());
  };

  const handleDeleteAll = async () => {
    if (leads.length === 0) return;
    if (!window.confirm(`Tem certeza que deseja excluir TODOS os ${leads.length} leads da base?`)) return;
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      await fetch('/api/leads/delete-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ ids: leads.map(l => l.id || l.whatsapp).filter(Boolean) })
      });
    } catch (e) {
      console.error('Erro ao excluir todos os leads:', e);
    }
    sessionStorage.removeItem('preSelectedLeads');
    localStorage.removeItem('preSelectedLeads');
    setLeads([]);
    setSelectedLeads(new Set());
    setPersonalizedMessages({});
  };

  const toSlimLeadPayload = (l) => ({
    id: l.id,
    nome: l.nome,
    nicho: l.nicho,
    segmento: l.segmento,
    cidade: l.cidade,
    whatsapp: l.whatsapp,
    telefone: l.telefone,
    site: l.site,
    siteUrl: l.siteUrl,
    hasSite: l.hasSite,
    semSite: l.semSite,
    nota: l.nota,
    rating: l.rating,
    reviews: l.reviews,
    bio: l.bio,
    instagramHandle: l.instagramHandle,
    origem: l.origem,
    contato: l.contato,
    country: l.country,
    isInternational: l.isInternational
  });

  // Geração em lote de abordagens personalizadas para cada estabelecimento selecionado
  const handleGenerateBatchPersonalized = async () => {
    const selected = leads.filter(l => selectedLeads.has(l.id) && l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5);
    if (!selected.length) return alert('Selecione pelo menos um estabelecimento para gerar as abordagens personalizadas.');

    setIsGeneratingPersonalized(true);
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      const res = await fetch('/api/ai/generate-campaign-personalized-messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          leads: selected.map(toSlimLeadPayload),
          offerType,
          angle,
          salesperson,
          baseApproach: useBaseApproachIdentity ? baseApproach.trim() : ''
        })
      });
      const data = await res.json();
      if (data.success && data.messages) {
        setPersonalizedMessages(prev => ({ ...prev, ...data.messages }));
        alert(`✅ Sucesso! ${Object.keys(data.messages).length} mensagens únicas geradas e personalizadas para cada estabelecimento.`);
      } else {
        alert('Erro ao gerar: ' + (data.error || 'Tente novamente'));
      }
    } catch (e) {
      console.error(e);
      alert('Erro de conexão ao gerar abordagens com IA.');
    }
    setIsGeneratingPersonalized(false);
  };

  // Regenerar abordagem com IA para 1 lead específico
  const handleRegenerateSingleLead = async (lead) => {
    setRegeneratingLeadId(lead.id);
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      const res = await fetch('/api/ai/regenerate-lead-message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          lead: toSlimLeadPayload(lead),
          offerType,
          angle,
          salesperson,
          baseApproach: useBaseApproachIdentity ? baseApproach.trim() : ''
        })
      });
      const data = await res.json();
      if (data.success && data.message) {
        setPersonalizedMessages(prev => ({ ...prev, [lead.id]: data.message }));
      } else {
        alert('Erro ao regenerar: ' + (data.error || 'Tente novamente'));
      }
    } catch (e) {
      console.error(e);
    }
    setRegeneratingLeadId(null);
  };

  const handleStartEdit = (leadId, currentText) => {
    setEditingLeadId(leadId);
    setEditLeadText(currentText || '');
  };

  const handleSaveEdit = (leadId) => {
    setPersonalizedMessages(prev => ({ ...prev, [leadId]: editLeadText.trim() }));
    setEditingLeadId(null);
  };

  const handleCopyText = (leadId, text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedLeadId(leadId);
    setTimeout(() => setCopiedLeadId(null), 2500);
  };

  // Salvar novo lead inserido manualmente para testes
  const handleSaveTestLead = async (sendImmediate = false) => {
    let cleanPhone = String(testForm.whatsapp || '').replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      alert('Por favor, informe um número de WhatsApp válido com DDD (ex: 31999998888 ou 11988887777).');
      return;
    }
    if (!cleanPhone.startsWith('55') && (cleanPhone.length === 10 || cleanPhone.length === 11)) {
      cleanPhone = '55' + cleanPhone;
    }

    setIsSavingLead(true);
    setDirectTestStatus(null);
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      const leadName = testForm.nome.trim() || `Lead Teste (${testForm.nicho})`;
      const testLead = {
        id: 'test_' + Date.now().toString(36),
        nome: leadName,
        nicho: testForm.nicho.trim() || 'Comércio Local',
        whatsapp: cleanPhone,
        telefone: cleanPhone,
        cidade: testForm.cidade.trim() || 'Belo Horizonte, MG',
        semSite: Boolean(testForm.semSite),
        site: testForm.semSite ? 'não informado' : 'www.exemplo.com.br',
        siteUrl: testForm.semSite ? '' : 'https://exemplo.com.br',
        nota: parseFloat(testForm.rating) || 4.9,
        rating: parseFloat(testForm.rating) || 4.9,
        reviews: parseInt(testForm.reviews) || 38,
        avaliacoes: parseInt(testForm.reviews) || 38,
        status: 'FRIO',
        score: 10,
        isTestLead: true
      };

      // Salva no backend
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(testLead)
      });
      const data = await res.json();
      const savedLead = (data.data && data.data[0]) || (data.leads && data.leads[0]) || testLead;

      // Adiciona na lista local no topo e seleciona automaticamente
      setLeads(prev => [savedLead, ...prev.filter(l => l.id !== savedLead.id && l.whatsapp !== savedLead.whatsapp)]);
      setSelectedLeads(prev => new Set([savedLead.id, ...prev]));

      // Gera a abordagem 4C personalizada com IA imediatamente
      let generatedMessage = '';
      try {
        const aiRes = await fetch('/api/ai/regenerate-lead-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            lead: savedLead,
            offerType,
            angle,
            salesperson
          })
        });
        const aiData = await aiRes.json();
        if (aiData.success && aiData.message) {
          generatedMessage = aiData.message;
          setPersonalizedMessages(prev => ({ ...prev, [savedLead.id]: generatedMessage }));
        }
      } catch (aiErr) {
        console.warn('Erro ao gerar abordagem para o lead de teste:', aiErr);
      }

      if (sendImmediate) {
        const msgToSend = generatedMessage || `Olá ${savedLead.nome}! Tudo bem? Vi seu estabelecimento no Google e gostaria de fazer uma pergunta rápida sobre seu atendimento. Podemos conversar 1 minuto?`;
        const sendRes = await fetch('/api/whatsapp/message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            number: savedLead.whatsapp,
            message: msgToSend
          })
        });
        const sendData = await sendRes.json();
        if (sendData.success) {
          setDirectTestStatus({
            type: 'success',
            message: `🚀 Mensagem de teste enviada com sucesso no WhatsApp para ${savedLead.whatsapp}!`
          });
        } else {
          setDirectTestStatus({
            type: 'error',
            message: `Lead salvo com sucesso, mas o envio no WhatsApp falhou: ${sendData.error || 'Verifique se o WhatsApp está conectado.'}`
          });
        }
      } else {
        setDirectTestStatus({
          type: 'success',
          message: `✅ Lead ${savedLead.nome} (${savedLead.whatsapp}) adicionado e selecionado para a campanha!`
        });
      }

      setShowAddLeadModal(false);
      setTestForm({
        whatsapp: '',
        nome: '',
        nicho: 'Barbearia',
        cidade: 'Belo Horizonte, MG',
        semSite: true,
        rating: '4.9',
        reviews: '38'
      });
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar lead: ' + err.message);
    }
    setIsSavingLead(false);
  };

  // Disparo direto de teste para qualquer lead
  const handleSendDirectTest = async (lead) => {
    setDirectSendingId(lead.id);
    setDirectTestStatus(null);
    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      let msgToSend = personalizedMessages[lead.id];
      if (!msgToSend) {
        const aiRes = await fetch('/api/ai/regenerate-lead-message', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            lead,
            offerType,
            angle,
            salesperson
          })
        });
        const aiData = await aiRes.json();
        if (aiData.success && aiData.message) {
          msgToSend = aiData.message;
          setPersonalizedMessages(prev => ({ ...prev, [lead.id]: msgToSend }));
        } else {
          msgToSend = `Olá ${lead.nome}! Tudo bem? Vi seu perfil no Google e gostaria de apresentar uma oportunidade rápida. Podemos conversar 1 minuto?`;
        }
      }

      const sendRes = await fetch('/api/whatsapp/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          number: lead.whatsapp,
          message: msgToSend
        })
      });
      const sendData = await sendRes.json();
      if (sendData.success) {
        setDirectTestStatus({
          type: 'success',
          message: `🚀 Mensagem de teste enviada com sucesso no WhatsApp para ${lead.nome} (${lead.whatsapp})!`
        });
      } else {
        setDirectTestStatus({
          type: 'error',
          message: `Erro ao enviar para ${lead.whatsapp}: ${sendData.error || 'Verifique a conexão do WhatsApp.'}`
        });
      }
    } catch (e) {
      setDirectTestStatus({
        type: 'error',
        message: `Falha na requisição de envio: ${e.message}`
      });
    }
    setDirectSendingId(null);
  };

  const startCampaign = async () => {
    const selected = leads.filter(l => selectedLeads.has(l.id) && l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5);
    if (!selected.length) return alert('Selecione pelo menos um estabelecimento com WhatsApp válido.');

    const leadsToSend = selected.map(lead => ({
      ...toSlimLeadPayload(lead),
      manuallyEditedMessage: lead.manuallyEditedMessage,
      personalizedMessage: personalizedMessages[lead.id] || ''
    }));

    const countReady = leadsToSend.filter(l => l.personalizedMessage).length;
    const countPending = leadsToSend.length - countReady;

    const confirmMsg = countPending > 0
      ? `Iniciar campanha personalizada para ${leadsToSend.length} estabelecimentos?\n\n• ${countReady} mensagens já personalizadas com IA.\n• ${countPending} serão geradas automaticamente no envio para cada empresa (Framework 4C).\n\nDelay: ${settings.delayMin}-${settings.delayMax}s | Lote: ${settings.batchSize} msgs`
      : `Iniciar disparo de ${leadsToSend.length} mensagens 100% personalizadas por IA?\n\nCada estabelecimento receberá uma mensagem única e individual!\n\nDelay: ${settings.delayMin}-${settings.delayMax}s | Lote: ${settings.batchSize} msgs`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const token = localStorage.getItem('sdr_jwt_token');
      const res = await fetch('/api/whatsapp/campaign/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          leads: leadsToSend,
          offerType,
          angle,
          salesperson,
          attachPdf,
          ...settings
        })
      });
      const data = await res.json();
      if (data.error) return alert('Erro: ' + data.error);
      setCampaign({ isRunning: true, total: selected.length, sent: 0, failed: 0, skipped: 0, currentLead: null, actionLog: [] });
    } catch (e) {
      alert('Erro ao conectar com o servidor.');
    }
  };

  const stopCampaign = async () => {
    try { 
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      await fetch('/api/whatsapp/campaign/stop', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      }); 
    } catch (e) {}
  };

  const progress = campaign.total > 0 ? Math.round(((campaign.sent + campaign.failed + campaign.skipped) / campaign.total) * 100) : 0;

  // Filtragem de Leads
  const filteredLeads = leads
    .filter(l => l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5)
    .filter(l => {
      if (filterMode === 'selected') return selectedLeads.has(l.id);
      if (filterMode === 'ready') return selectedLeads.has(l.id) && Boolean(personalizedMessages[l.id]);
      if (filterMode === 'pending') return selectedLeads.has(l.id) && !personalizedMessages[l.id];
      return true;
    })
    .filter(l => {
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      return (l.nome && l.nome.toLowerCase().includes(term)) ||
             (l.nicho && l.nicho.toLowerCase().includes(term)) ||
             (l.cidade && l.cidade.toLowerCase().includes(term));
    })
    .sort((a, b) => {
      const aSelected = selectedLeads.has(a.id) ? 1 : 0;
      const bSelected = selectedLeads.has(b.id) ? 1 : 0;
      return bSelected - aSelected;
    });

  const selectedCount = selectedLeads.size;
  const countWithCustomMsg = Array.from(selectedLeads).filter(id => Boolean(personalizedMessages[id])).length;

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header com Navegação de Sub-Abas em Campanhas Automáticas */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4 mb-2">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1 flex items-center gap-3">
            <Megaphone className="text-emerald-400" /> Campanhas de Abordagem Personalizada
          </h1>
          <p className="text-gray-400 text-sm">
            {campaignSubTab === 'campanhas' 
              ? 'Cada estabelecimento comercial recebe uma abordagem 100% individualizada com IA (Framework 4C: Contexto, Interesse, Conexão e CTA).'
              : 'Estúdio de Criação de Abordagens 4C com roteiros em áudio e ofertas sob medida.'}
          </p>
        </div>

        {/* Alternador de Sub-Aba: Campanhas vs Criador de Abordagens */}
        <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setCampaignSubTab('campanhas')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              campaignSubTab === 'campanhas'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Megaphone size={14} /> Disparos Personalizados por Estabelecimento
          </button>

          <button
            type="button"
            onClick={() => setCampaignSubTab('criador_4c')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              campaignSubTab === 'criador_4c'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <Sparkles size={14} className="text-amber-300" /> Criador de Abordagens 4C
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30 uppercase font-extrabold">
              Estúdio
            </span>
          </button>
        </div>
      </div>

      {campaignSubTab === 'criador_4c' ? (
        <SdrOutreachStudio setActiveTab={setActiveTab} />
      ) : (
        <>
          {/* Alerta de Feedback de Teste Imediato / Novo Lead */}
          {directTestStatus && (
            <div className={`p-4 rounded-xl border flex items-center justify-between gap-3 animate-fade-in shadow-lg ${
              directTestStatus.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                : 'bg-red-500/15 border-red-500/40 text-red-200'
            }`}>
              <div className="flex items-center gap-2 text-xs font-semibold">
                {directTestStatus.type === 'success' ? <CheckCircle size={16} className="text-emerald-400 shrink-0" /> : <AlertTriangle size={16} className="text-red-400 shrink-0" />}
                <span>{directTestStatus.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setDirectTestStatus(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Campaign Progress & Real-time Logs */}
          {(campaign.isRunning || (campaign.actionLog && campaign.actionLog.length > 0)) && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6 relative overflow-hidden animate-fade-in shadow-2xl">
              <div className="absolute top-0 left-0 h-1.5 bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500" style={{width: `${progress}%`}}></div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-emerald-400 flex items-center gap-2">
                  <RefreshCcw size={16} className={campaign.isRunning ? "animate-spin" : ""} /> 
                  {campaign.isRunning ? 'Campanha em Disparo Ativo' : 'Resultado da Última Campanha'}
                </h3>
                {campaign.isRunning && (
                  <button onClick={stopCampaign} className="px-4 py-2 bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-bold hover:bg-red-500 hover:text-white transition-colors flex items-center gap-2">
                    <Square size={14} /> Interromper
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
                <div className="bg-black/30 p-3 rounded-xl border border-white/5"><p className="text-2xl font-bold text-white">{progress}%</p><p className="text-xs text-gray-400">Progresso</p></div>
                <div className="bg-black/30 p-3 rounded-xl border border-white/5"><p className="text-2xl font-bold text-emerald-400">{campaign.sent}</p><p className="text-xs text-gray-400">Enviadas</p></div>
                <div className="bg-black/30 p-3 rounded-xl border border-white/5"><p className="text-2xl font-bold text-red-400">{campaign.failed}</p><p className="text-xs text-gray-400">Falhas</p></div>
                <div className="bg-black/30 p-3 rounded-xl border border-white/5"><p className="text-2xl font-bold text-yellow-400">{campaign.skipped}</p><p className="text-xs text-gray-400">Puladas</p></div>
                <div className="bg-black/30 p-3 rounded-xl border border-white/5 col-span-2 md:col-span-1"><p className="text-sm font-bold text-white truncate">{campaign.currentLead || '...'}</p><p className="text-xs text-gray-400">Estabelecimento Atual</p></div>
              </div>
              
              {campaign.actionLog && campaign.actionLog.length > 0 && (
                <div className="mt-5 pt-4 border-t border-emerald-500/20">
                  <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-2.5">Feed de Envios em Tempo Real</h4>
                  <div className="bg-black/50 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1.5 font-mono text-xs custom-scrollbar">
                    {campaign.actionLog.map((log, i) => (
                      <div key={i} className="flex items-center justify-between border-b border-white/5 pb-1.5 last:border-0 last:pb-0">
                        <div className="flex items-center gap-2">
                          <span className="text-gray-500">[{log.time}]</span>
                          <span className="text-white truncate max-w-[260px] font-semibold">{log.lead}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${log.status.includes('Enviada') ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : log.status === 'Falha' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'}`}>
                          {log.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* BANNER DE CONTROLE DE FUNIL DE SCRIPT (ZERO MENSAGENS ALEATÓRIAS) */}
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            activeFunnelInfo
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : 'bg-purple-500/10 border-purple-500/30 text-purple-200'
          }`}>
            <div className="flex items-center gap-3">
              <Target size={20} className={activeFunnelInfo ? 'text-emerald-400 shrink-0' : 'text-purple-400 shrink-0'} />
              <div>
                {activeFunnelInfo ? (
                  <>
                    <p className="text-xs font-extrabold text-white">
                      🎯 Funil de Script Ativo: "{activeFunnelInfo.name}" ({activeFunnelInfo.steps?.length || 0} etapas)
                    </p>
                    <p className="text-[11px] text-emerald-300/90">
                      A automação usará <strong>exatamente</strong> as etapas do seu funil no disparo e nas respostas — zero mensagens aleatórias!
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-xs font-extrabold text-white">
                      💡 Quer usar um roteiro 100% fixo montado por você (sem mensagens aleatórias)?
                    </p>
                    <p className="text-[11px] text-purple-300/90">
                      Monte seu <strong>Funil de Scripts do Zero</strong> etapa por etapa para que a campanha e o robô sigam apenas o seu funil.
                    </p>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('funil_scripts')}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-all whitespace-nowrap"
            >
              {activeFunnelInfo ? 'Editar Funil Ativo →' : '+ Montar Funil do Zero →'}
            </button>
          </div>

          {/* 1. SELEÇÃO DA OFERTA COMERCIAL & ÂNGULO 4C */}
          <div className="bg-gradient-to-br from-[#12121c] to-[#0c0c14] border border-white/10 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Target size={20} className="text-purple-400" />
                <div>
                  <h2 className="text-base font-bold text-white">1. O que você vai vender nesta campanha?</h2>
                  <p className="text-xs text-gray-400">A IA personalizará a abordagem de cada estabelecimento com base no produto escolhido.</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-medium">Remetente:</span>
                <input
                  type="text"
                  value={salesperson}
                  onChange={e => setSalesperson(e.target.value)}
                  placeholder="Seu Nome / Empresa"
                  className="bg-black/50 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white font-medium focus:border-purple-500 focus:outline-none w-36"
                />
              </div>
            </div>

            {/* Cards das 3 Ofertas Comerciais */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Oferta 1: Sites */}
              <div
                onClick={() => setOfferType('site')}
                className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  offerType === 'site'
                    ? 'bg-emerald-500/15 border-emerald-500 shadow-lg shadow-emerald-500/20 ring-1 ring-emerald-500/40'
                    : 'bg-black/40 border-white/10 hover:border-white/20 hover:bg-white/[0.02]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                      <Globe size={16} /> Presença Web & Google
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-300">
                      Alta Conversão
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">Site Profissional & Mobile</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Ideal para empresas sem site ou com página antiga. Foco em captar quem pesquisa no Google pelo celular com botão direto pro Zap.
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400">
                  <span>Framework 4C: Presença</span>
                  <span className={offerType === 'site' ? 'text-emerald-400 font-bold' : ''}>
                    {offerType === 'site' ? '✓ Selecionado' : 'Selecionar'}
                  </span>
                </div>
              </div>

              {/* Oferta 2: Sistemas */}
              <div
                onClick={() => setOfferType('sistema')}
                className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  offerType === 'sistema'
                    ? 'bg-blue-500/15 border-blue-500 shadow-lg shadow-blue-500/20 ring-1 ring-blue-500/40'
                    : 'bg-black/40 border-white/10 hover:border-white/20 hover:bg-white/[0.02]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                      <LayoutDashboard size={16} /> Gestão & Produtividade
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-500/20 text-blue-300">
                      Zera Faltas
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">Sistema & Agendamento Online</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Para estabelecimentos com agendamento no papel ou WhatsApp manual. Foco em agendamento automático 24h e lembretes que zeram faltas.
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400">
                  <span>Framework 4C: Organização</span>
                  <span className={offerType === 'sistema' ? 'text-blue-400 font-bold' : ''}>
                    {offerType === 'sistema' ? '✓ Selecionado' : 'Selecionar'}
                  </span>
                </div>
              </div>

              {/* Oferta 3: Automação */}
              <div
                onClick={() => setOfferType('automacao')}
                className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                  offerType === 'automacao'
                    ? 'bg-purple-500/15 border-purple-500 shadow-lg shadow-purple-500/20 ring-1 ring-purple-500/40'
                    : 'bg-black/40 border-white/10 hover:border-white/20 hover:bg-white/[0.02]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                      <Bot size={16} /> IA 24 Horas
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-purple-500/20 text-purple-300">
                      Resposta em 3s
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">Automação de WhatsApp com IA</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">
                    Para comércios que perdem vendas à noite e fins de semana. Atendente inteligente que responde na hora, qualifica e fecha orçamentos.
                  </p>
                </div>
                <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400">
                  <span>Framework 4C: Velocidade</span>
                  <span className={offerType === 'automacao' ? 'text-purple-400 font-bold' : ''}>
                    {offerType === 'automacao' ? '✓ Selecionado' : 'Selecionar'}
                  </span>
                </div>
              </div>
            </div>

            {/* Seletor de Ângulo / Tom 4C */}
            <div className="pt-2 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-300 font-bold flex items-center gap-1.5">
                  <Sparkles size={14} className="text-amber-400" /> Ângulo da Abordagem 4C:
                </span>
                <span className="text-[11px] text-gray-500">(Contexto, Interesse, Conexão e CTA para Reunião)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'auto', label: '🔀 IA Auto-Adaptativa (Recomendado)' },
                  { id: 'direto', label: '⚡ Curta & Direta Anti-Spam' },
                  { id: 'google_maps', label: '⭐ Elogio Google Maps & Reputação' },
                  { id: 'demo_mobile', label: '📱 Demonstração Mobile Pronta' },
                  { id: 'consultivo', label: '🤝 Consultivo & Parceria' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAngle(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                      angle === opt.id
                        ? 'bg-purple-600/30 border-purple-500 text-purple-200 shadow-md shadow-purple-600/20'
                        : 'bg-black/40 border-white/10 text-gray-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 1.5. ABORDAGEM BASE PRÓPRIA (CLONE DE IDENTIDADE — GERA VÁRIAS VARIAÇÕES COM O SEU DNA) */}
          <div className="bg-[#121218] border border-amber-500/30 rounded-2xl p-5 space-y-3 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  ✍️ Sua Abordagem Base (Identidade das Variações)
                </h3>
                <p className="text-xs text-gray-400">
                  Escreva 1 única abordagem com a sua cara (pode usar <code className="text-amber-300">{'{empresa}'}</code>, <code className="text-amber-300">{'{cidade}'}</code> e <code className="text-amber-300">{'{nicho}'}</code>). O sistema cria variações únicas para cada empresa mantendo a mesma identidade.
                </p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer shrink-0 bg-black/40 px-3 py-1.5 rounded-xl border border-amber-500/30">
                <input
                  type="checkbox"
                  checked={useBaseApproachIdentity}
                  onChange={e => handleToggleBaseApproach(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
                <span className="text-xs font-bold text-amber-200">
                  {useBaseApproachIdentity ? 'Ativo nos disparos' : 'Ativar minha abordagem base'}
                </span>
              </label>
            </div>

            <textarea
              rows={3}
              value={baseApproach}
              onChange={e => handleSaveBaseApproach(e.target.value)}
              placeholder="Escreva aqui sua abordagem modelo..."
              className="w-full bg-black/50 border border-white/15 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-amber-500"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreviewIdentityVariations}
                disabled={loadingIdentityPreviews}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-bold text-amber-200 flex items-center gap-1.5"
              >
                <Sparkles size={13} /> {loadingIdentityPreviews ? 'Gerando 5 variações...' : 'Ver 5 Variações com Essa Identidade'}
              </button>
              {useBaseApproachIdentity && (
                <span className="text-[11px] text-emerald-300 font-semibold">
                  ✓ Ao clicar em "Gerar Mensagens IA", cada empresa receberá uma variação exclusiva baseada neste texto!
                </span>
              )}
            </div>

            {identityPreviews.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-white/10">
                {identityPreviews.map(v => (
                  <div key={v.indice} className="p-2.5 rounded-xl bg-black/40 border border-white/10 text-[11px] text-gray-200">
                    <span className="text-amber-300 font-bold block mb-1">Variação #{v.indice}</span>
                    {v.mensagem}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. BARRA DE AÇÃO EM LOTE: GERAR MENSAGENS PERSONALIZADAS */}
          <div className="bg-gradient-to-r from-purple-900/30 via-black/40 to-emerald-900/30 border border-purple-500/30 rounded-2xl p-4 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-purple-500/20 border border-purple-500/30 rounded-xl text-purple-400">
                <Users size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white">
                    {selectedCount} Estabelecimentos Selecionados
                  </h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold">
                    {countWithCustomMsg} Prontas com IA
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Ao clicar ao lado, a IA analisa o nome, nicho, notas do Google Maps e presença de cada um para gerar uma mensagem exclusiva.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddLeadModal(true)}
                className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                title="Cadastrar um número de WhatsApp para testar a abordagem e o disparo"
              >
                <Plus size={15} />
                <span>Adicionar Número para Testar</span>
              </button>

              <button
                type="button"
                onClick={handleGenerateBatchPersonalized}
                disabled={isGeneratingPersonalized || selectedCount === 0}
                className="px-5 py-2.5 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-purple-600/30 flex items-center gap-2"
              >
                {isGeneratingPersonalized ? (
                  <>
                    <RefreshCcw size={15} className="animate-spin text-amber-300" />
                    <span>Gerando Abordagens para {selectedCount} Estabelecimentos...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={15} className="text-amber-300" />
                    <span>Gerar Mensagens Personalizadas ({selectedCount} Leads)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 3. LAYOUT PRINCIPAL: LISTA DE ESTABELECIMENTOS & CONTROLES DE DISPARO */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* COLUNA ESQUERDA (2/3): ESTABELECIMENTOS COM MENSAGENS ÚNICAS */}
            <div className="xl:col-span-2 space-y-4">
              {/* Barra de Filtros e Busca */}
              <div className="bg-black/40 border border-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder="Buscar por empresa, nicho ou cidade..."
                    className="w-full bg-black/60 border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                  />
                </div>

                {/* Filtros de Visualização */}
                <div className="flex items-center gap-1.5 text-xs">
                  {[
                    { id: 'all', label: 'Todos' },
                    { id: 'selected', label: `Selecionados (${selectedCount})` },
                    { id: 'ready', label: `Prontas (${countWithCustomMsg})` },
                    { id: 'pending', label: `Pendentes (${selectedCount - countWithCustomMsg})` }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        filterMode === f.id
                          ? 'bg-white/15 text-white'
                          : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Botões de Ação Rápida */}
                <div className="flex items-center gap-1.5">
                  <button onClick={selectAll} className="px-2.5 py-1 bg-white/10 hover:bg-white/15 text-gray-300 text-xs font-bold rounded-lg transition-colors">
                    Marcar Todos
                  </button>
                  <button onClick={clearSelection} className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-gray-400 text-xs font-bold rounded-lg transition-colors">
                    Desmarcar
                  </button>
                  {leads.length > 0 && (
                    <button onClick={handleDeleteAll} className="p-1.5 bg-red-500/10 hover:bg-red-500 hover:text-white text-red-400 text-xs font-bold rounded-lg transition-colors" title="Excluir todos da base">
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Lista dos Estabelecimentos e suas Mensagens Personalizadas */}
              <div className="space-y-3 max-h-[750px] overflow-y-auto pr-1 custom-scrollbar">
                {filteredLeads.length === 0 ? (
                  <div className="p-12 text-center text-gray-500 bg-white/[0.02] border border-white/5 rounded-2xl space-y-4">
                    <Users size={36} className="mx-auto opacity-30 text-purple-400" />
                    <div>
                      <p className="text-sm font-semibold text-gray-300">
                        {leads.length > 0 && leads.filter(l => l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5).length === 0
                          ? `Você tem ${leads.length} leads na base, mas nenhum veio com telefone/WhatsApp válido.`
                          : 'Nenhum estabelecimento encontrado com os filtros atuais.'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {leads.length > 0 && leads.filter(l => l.whatsapp && String(l.whatsapp).replace(/\D/g, '').length > 5).length === 0
                          ? 'Exclua esses leads sem telefone e faça uma nova extração em "Nova Análise" — agora o sistema abre cada ficha do Maps para puxar o WhatsApp real!'
                          : 'Cadastre o seu próprio WhatsApp ou um número de teste para validar o disparo e a abordagem agora mesmo.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddLeadModal(true)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30"
                    >
                      <Plus size={16} /> Adicionar Meu Número para Testar Agora
                    </button>
                  </div>
                ) : (
                  filteredLeads.map((l) => {
                    const isSelected = selectedLeads.has(l.id);
                    const customMsg = personalizedMessages[l.id];
                    const isEditing = editingLeadId === l.id;
                    const isRegenerating = regeneratingLeadId === l.id;
                    const isCopied = copiedLeadId === l.id;

                    return (
                      <div
                        key={l.id}
                        className={`rounded-2xl border transition-all p-4 ${
                          isSelected
                            ? 'bg-gradient-to-br from-[#12121f] to-[#0d0d16] border-purple-500/30 shadow-lg'
                            : 'bg-white/[0.02] border-white/5 opacity-60 hover:opacity-100'
                        }`}
                      >
                        {/* Header do Estabelecimento */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleLead(l.id)}
                              className="w-4 h-4 rounded accent-purple-600 cursor-pointer shrink-0"
                            />
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="font-bold text-white text-sm">{l.nome}</h4>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold border border-blue-500/30">
                                  {l.nicho || 'Comércio'}
                                </span>
                                {l.cidade && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-gray-400">
                                    📍 {l.cidade.split(/[,|\-]/)[0].trim()}
                                  </span>
                                )}
                                {(l.rating || l.estrelas) && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
                                    ⭐ {l.rating || l.estrelas} {l.avaliacoes || l.reviewsCount ? `(${l.avaliacoes || l.reviewsCount})` : ''}
                                  </span>
                                )}
                                {Boolean(l.hasPdf || l.siteStatus === 'SITE_E_PDF_PRONTO' || l.pdfPath) && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                                    📄 PDF Pronto
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-2">
                                <span>📱 {l.whatsapp}</span>
                                {l.siteUrl && !l.semSite ? (
                                  <span className="text-gray-500 truncate max-w-[200px]">🌐 {l.siteUrl}</span>
                                ) : (
                                  <span className="text-amber-400/80 font-medium">⚠️ Sem site próprio</span>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Status da Abordagem */}
                          <div className="flex items-center gap-2 self-start sm:self-center">
                            {customMsg ? (
                              <span className="text-[10px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold flex items-center gap-1 shadow-sm">
                                <CheckCircle size={11} className="text-emerald-400" /> Abordagem 4C Pronta
                              </span>
                            ) : (
                              <span className="text-[10px] px-2.5 py-1 rounded-full bg-yellow-500/15 text-yellow-300 border border-yellow-500/30 font-medium flex items-center gap-1">
                                <Clock size={11} /> Gerará no envio
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Corpo da Mensagem Personalizada */}
                        {isEditing ? (
                          <div className="space-y-2 mt-2 pt-2 border-t border-white/5">
                            <textarea
                              rows={4}
                              value={editLeadText}
                              onChange={e => setEditLeadText(e.target.value)}
                              className="w-full bg-black/60 border border-purple-500/40 rounded-xl p-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none font-sans leading-relaxed"
                              placeholder="Digite a mensagem personalizada para este estabelecimento..."
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(l.id)}
                                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition-colors"
                              >
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingLeadId(null)}
                                className="px-3 py-1 bg-white/10 hover:bg-white/15 text-gray-300 rounded-lg text-xs transition-colors"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-black/50 border border-white/5 rounded-xl p-3 mt-2 text-xs text-gray-300 relative group">
                            {customMsg ? (
                              <p className="whitespace-pre-wrap leading-relaxed font-sans">{customMsg}</p>
                            ) : (
                              <p className="text-gray-500 italic leading-relaxed">
                                Clique em "Gerar com IA" ao lado ou deixe para ser gerada automaticamente na hora do disparo usando o perfil desta empresa e a oferta de {offerType === 'site' ? 'Sites' : offerType === 'sistema' ? 'Sistemas' : 'Automação'}.
                              </p>
                            )}

                            {/* Barra de Ações Rápidas por Lead */}
                            <div className="mt-3 pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[10px] text-gray-500 flex items-center gap-1">
                                <Zap size={11} className="text-yellow-400" /> Mensagem exclusiva para este estabelecimento
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {/* Botão de Disparo de Teste Imediato por Lead */}
                                <button
                                  type="button"
                                  onClick={() => handleSendDirectTest(l)}
                                  disabled={directSendingId === l.id}
                                  className="px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 shadow-sm"
                                  title="Disparar mensagem de teste imediatamente para este número no WhatsApp"
                                >
                                  {directSendingId === l.id ? (
                                    <>
                                      <RefreshCcw size={11} className="animate-spin text-amber-300" />
                                      <span>Enviando no Zap...</span>
                                    </>
                                  ) : (
                                    <>
                                      <Send size={11} className="text-emerald-400" />
                                      <span>Testar Envio no Zap</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleRegenerateSingleLead(l)}
                                  disabled={isRegenerating}
                                  className="px-2.5 py-1 bg-purple-600/20 hover:bg-purple-600 text-purple-300 hover:text-white border border-purple-500/30 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1"
                                  title="Gerar nova abordagem personalizada com IA"
                                >
                                  {isRegenerating ? <RefreshCcw size={11} className="animate-spin" /> : <Sparkles size={11} />}
                                  {customMsg ? 'Regenerar com IA' : 'Gerar com IA'}
                                </button>
                                {customMsg && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleStartEdit(l.id, customMsg)}
                                      className="p-1.5 bg-white/5 hover:bg-white/15 text-gray-300 rounded-lg transition-colors"
                                      title="Editar texto manualmente"
                                    >
                                      <PenLine size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyText(l.id, customMsg)}
                                      className="p-1.5 bg-white/5 hover:bg-white/15 text-gray-300 rounded-lg transition-colors"
                                      title="Copiar texto da mensagem"
                                    >
                                      {isCopied ? <CheckCircle size={12} className="text-emerald-400" /> : <Copy size={12} />}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* COLUNA DIREITA (1/3): CONTROLES DE DISPARO SEGURO & CONFIGURAÇÃO */}
            <div className="space-y-4">
              {/* Card de Resumo do Envio */}
              <div className="bg-gradient-to-br from-[#12121c] to-[#0c0c14] border border-white/10 rounded-2xl p-5 shadow-xl space-y-4">
                <h3 className="font-bold text-white text-sm flex items-center gap-2 border-b border-white/10 pb-3">
                  <Rocket size={16} className="text-emerald-400" /> Resumo do Disparo Personalizado
                </h3>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                    <span className="text-gray-400">Total Selecionado:</span>
                    <span className="font-bold text-white">{selectedCount} Estabelecimentos</span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                    <span className="text-gray-400">Mensagens com IA Prontas:</span>
                    <span className="font-bold text-emerald-400">{countWithCustomMsg} de {selectedCount}</span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                    <span className="text-gray-400">Oferta Comercial:</span>
                    <span className="font-bold text-purple-300 capitalize">
                      {offerType === 'site' ? '🌐 Sites & Google' : offerType === 'sistema' ? '💻 Sistema & Agenda' : '🤖 Automação Zap IA'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                    <span className="text-gray-400">Remetente:</span>
                    <span className="font-bold text-white">{salesperson || 'Especialista'}</span>
                  </div>
                </div>

                {/* Checkbox Anexar PDF */}
                <div className="pt-2">
                  <label className="flex items-center justify-between cursor-pointer gap-2 bg-white/[0.03] p-3 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                    <div>
                      <p className="text-xs font-bold text-white flex items-center gap-1.5">
                        📎 Anexar Proposta / PDF
                      </p>
                      <p className="text-[10px] text-gray-400 leading-tight">
                        Envia a proposta em PDF junto com a mensagem para os leads que tiverem PDF gerado.
                      </p>
                    </div>
                    <input 
                      type="checkbox" 
                      checked={attachPdf} 
                      onChange={e => setAttachPdf(e.target.checked)} 
                      className="w-4 h-4 rounded accent-emerald-500 cursor-pointer shrink-0" 
                    />
                  </label>
                </div>

                {/* Botão Principal de Disparo */}
                <button
                  type="button"
                  onClick={startCampaign}
                  disabled={campaign.isRunning || selectedCount === 0}
                  className={`w-full py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-xl ${
                    campaign.isRunning || selectedCount === 0
                      ? 'bg-gray-500/20 text-gray-500 cursor-not-allowed border border-white/5'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white shadow-emerald-500/30 hover:scale-[1.01]'
                  }`}
                >
                  <Play size={16} /> 
                  {campaign.isRunning ? 'Disparo em Andamento...' : `Iniciar Disparo (${selectedCount} Mensagens Únicas)`}
                </button>
              </div>

              {/* Card de Configurações de Intervalo Anti-Bloqueio */}
              <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-5 space-y-3">
                <h4 className="font-bold text-white text-xs flex items-center gap-2 uppercase tracking-wider text-gray-400">
                  <Clock size={14} className="text-purple-400" /> Intervalos & Segurança
                </h4>
                
                <div className="space-y-2 text-xs">
                  <div>
                    <label className="text-gray-400 block mb-1">Intervalo entre disparos (segundos)</label>
                    <div className="flex gap-2 items-center">
                      <input 
                        type="number" 
                        value={settings.delayMin} 
                        onChange={e => setSettings(s => ({ ...s, delayMin: +e.target.value }))} 
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white" 
                        placeholder="Mín" 
                      />
                      <span className="text-gray-500">a</span>
                      <input 
                        type="number" 
                        value={settings.delayMax} 
                        onChange={e => setSettings(s => ({ ...s, delayMax: +e.target.value }))} 
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white" 
                        placeholder="Máx" 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="text-gray-400 block mb-1">Mensagens por Lote</label>
                      <input 
                        type="number" 
                        value={settings.batchSize} 
                        onChange={e => setSettings(s => ({ ...s, batchSize: +e.target.value }))} 
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white" 
                      />
                    </div>
                    <div>
                      <label className="text-gray-400 block mb-1">Pausa (segundos)</label>
                      <input 
                        type="number" 
                        value={settings.batchPause} 
                        onChange={e => setSettings(s => ({ ...s, batchPause: +e.target.value }))} 
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white" 
                      />
                    </div>
                  </div>
                </div>

                {/* Box de Segurança Anti-Ban */}
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3 text-xs text-gray-300 space-y-1.5 mt-3">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                    <ShieldCheck size={14} /> Máxima Proteção Anti-Bloqueio
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    Como cada mensagem é 100% personalizada e diferente para cada estabelecimento, os algoritmos do WhatsApp não detectam envio em massa ou repetição de texto.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* MODAL ADICIONAR LEAD DE TESTE POR WHATSAPP */}
      {showAddLeadModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#0e0e17] border border-purple-500/30 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative space-y-5 animate-scale-in">
            {/* Header Modal */}
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/30 rounded-xl text-emerald-400">
                  <Phone size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Adicionar Lead de Teste por WhatsApp
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Informe o número (seu ou de teste) para validar a abordagem da IA e testar o envio.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddLeadModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Formulário */}
            <div className="space-y-4 text-xs">
              {/* WhatsApp (Campo Principal) */}
              <div>
                <label className="block text-gray-300 font-bold mb-1.5 flex items-center justify-between">
                  <span>📱 Número de WhatsApp com DDD *</span>
                  <span className="text-[10px] text-emerald-400 font-normal">Obrigatório</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={testForm.whatsapp}
                    onChange={e => setTestForm(prev => ({ ...prev, whatsapp: e.target.value }))}
                    placeholder="Ex: (31) 99999-8888 ou 31999998888"
                    className="w-full bg-black/60 border border-emerald-500/50 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                  />
                </div>
                <p className="text-[10px] text-gray-500 mt-1">
                  Formatado automaticamente com DDI Brasil (+55).
                </p>
              </div>

              {/* Nicho / Ramo de Atuação com Tags Rápidas */}
              <div>
                <label className="block text-gray-300 font-bold mb-1.5">
                  🏷️ Nicho / Segmento da Empresa
                </label>
                <input
                  type="text"
                  value={testForm.nicho}
                  onChange={e => setTestForm(prev => ({ ...prev, nicho: e.target.value }))}
                  placeholder="Ex: Barbearia, Restaurante, Odontologia..."
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 mb-2"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Barbearia', 'Hamburgueria', 'Restaurante', 
                    'Clínica Odonto', 'Estética', 'Oficina Mecânica', 
                    'Academia', 'Pet Shop'
                  ].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTestForm(prev => ({ ...prev, nicho: n }))}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-all ${
                        testForm.nicho === n
                          ? 'bg-purple-600/30 border-purple-500 text-purple-200'
                          : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nome da Empresa */}
              <div>
                <label className="block text-gray-300 font-bold mb-1.5">
                  🏢 Nome do Estabelecimento / Contato
                </label>
                <input
                  type="text"
                  value={testForm.nome}
                  onChange={e => setTestForm(prev => ({ ...prev, nome: e.target.value }))}
                  placeholder="Ex: Barbearia Vip BH (ou seu nome)"
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Cidade & Estado */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-bold mb-1.5">
                    📍 Cidade / Região
                  </label>
                  <input
                    type="text"
                    value={testForm.cidade}
                    onChange={e => setTestForm(prev => ({ ...prev, cidade: e.target.value }))}
                    placeholder="Ex: Belo Horizonte, MG"
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1.5">
                    ⭐ Nota & Avaliações Google
                  </label>
                  <input
                    type="text"
                    value={`${testForm.rating} (${testForm.reviews} avaliações)`}
                    onChange={e => {
                      const match = e.target.value.match(/([\d\.]+)/);
                      if (match) setTestForm(prev => ({ ...prev, rating: match[1] }));
                    }}
                    placeholder="4.9 (38 avaliações)"
                    className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* Toggle de Site */}
              <div className="p-3 bg-white/[0.03] border border-white/5 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white">Status da Presença Web</p>
                  <p className="text-[10px] text-gray-400">Define o gancho da abordagem no framework 4C</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTestForm(prev => ({ ...prev, semSite: !prev.semSite }))}
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                    testForm.semSite
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                      : 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                  }`}
                >
                  {testForm.semSite ? '⚠️ Sem Site (Foco em Venda de Site)' : '🌐 Possui Site Antigo'}
                </button>
              </div>
            </div>

            {/* Ações do Modal */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddLeadModal(false)}
                className="w-full sm:w-auto px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl text-xs font-medium transition-colors"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={isSavingLead}
                onClick={() => handleSaveTestLead(false)}
                className="w-full sm:w-auto px-4 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-600/20 flex items-center justify-center gap-1.5"
              >
                {isSavingLead ? <RefreshCcw size={14} className="animate-spin" /> : <Plus size={14} />}
                <span>Salvar e Selecionar</span>
              </button>

              <button
                type="button"
                disabled={isSavingLead}
                onClick={() => handleSaveTestLead(true)}
                className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2"
              >
                {isSavingLead ? (
                  <>
                    <RefreshCcw size={14} className="animate-spin text-amber-300" />
                    <span>Processando e Enviando...</span>
                  </>
                ) : (
                  <>
                    <Zap size={14} className="text-amber-300" />
                    <span>Salvar e Testar Envio no Zap</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SdrAdmin() {
  const [leads, setLeads] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('Todos os Status');
  const [loading, setLoading] = useState(true);
  const [isCleaning, setIsCleaning] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 25;

  const fetchLeads = async () => {
    try {
      const res = await fetch('/api/leads?t=' + Date.now());
      const json = await res.json();
      if (json.data) setLeads(json.data.reverse()); // latest first
    } catch (e) {
      console.error('Failed to fetch leads:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const handleClean = async () => {
    if (!window.confirm('Isto irá verificar todos os leads e excluir os que não possuem WhatsApp ativo. Pode demorar alguns minutos. Deseja continuar?')) return;
    setIsCleaning(true);
    try {
      const res = await fetch('/api/leads/clean', { method: 'POST' });
      const data = await res.json();
      if (data.error) {
        alert('Erro: ' + data.error);
      } else {
        alert(`Limpeza concluída! ${data.removed} leads sem WhatsApp foram removidos.`);
        fetchLeads();
      }
    } catch (e) {
      alert('Erro ao limpar base.');
      console.error(e);
    } finally {
      setIsCleaning(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Tem certeza que deseja excluir este lead? Essa ação não pode ser desfeita.')) return;
    
    // Otimista: remove da UI na mesma hora
    setLeads(prev => prev.filter(l => l.id !== id && l.whatsapp !== id));
    
    try {
      await fetch(`/api/leads/${id}`, { method: 'DELETE' });
    } catch (e) {
      console.error("Erro ao excluir", e);
      fetchLeads(); // resync if failed
    }
  };

  const filteredLeads = leads.filter(l => {
    const matchSearch = l.nome?.toLowerCase().includes(search.toLowerCase()) || l.nicho?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === 'Todos os Status' || l.status?.toUpperCase() === filterStatus.toUpperCase();
    return matchSearch && matchStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const validPage = Math.min(currentPage, totalPages);
  const startIndex = (validPage - 1) * pageSize;
  const paginatedLeads = filteredLeads.slice(startIndex, startIndex + pageSize);

  const getStatusBadge = (status) => {
    const s = (status || 'FRIO').toUpperCase();
    if (s === 'QUENTE') return <span className="px-2 py-1 bg-orange-500/20 text-orange-400 rounded text-xs font-bold border border-orange-500/20">QUENTE</span>;
    if (s === 'MORNO') return <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs font-bold border border-blue-500/20">MORNO</span>;
    return <span className="px-2 py-1 bg-gray-500/20 text-gray-400 rounded text-xs font-bold border border-gray-500/20">FRIO</span>;
  };

  const getScoreColor = (score) => {
    if (score >= 70) return 'bg-orange-500';
    if (score >= 40) return 'bg-blue-500';
    return 'bg-gray-500';
  };

  return (
    <div className="animate-fade-in">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Gestão de Leads e Administração</h1>
        <p className="text-gray-400">Controle total sobre o banco de dados e histórico de qualificações do SDR.</p>
      </header>
      
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-white/10 bg-black/40 flex justify-between items-center flex-wrap gap-4">
          <div className="flex gap-2 w-full md:w-auto">
            <input 
              type="text" 
              placeholder="Buscar lead..." 
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
              className="bg-black/50 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500 w-full md:w-64" 
            />
            <select 
              value={filterStatus}
              onChange={e => { setFilterStatus(e.target.value); setCurrentPage(1); }}
              className="bg-black/50 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500 appearance-none"
            >
              <option>Todos os Status</option>
              <option value="QUENTE">Quentes</option>
              <option value="MORNO">Mornos</option>
              <option value="FRIO">Frios</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={handleClean}
              disabled={isCleaning}
              className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-colors border flex items-center gap-2 ${isCleaning ? 'bg-orange-500/50 text-white cursor-not-allowed border-orange-500/50' : 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border-orange-500/20'}`}
            >
              {isCleaning ? <RefreshCcw size={16} className="spin animate-spin" /> : <ShieldCheck size={16} />}
              {isCleaning ? 'Validando...' : 'Limpar Sem WhatsApp'}
            </button>
            <button className="px-4 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-bold text-white transition-colors border border-white/5">
              Exportar CSV
            </button>
          </div>
        </div>
        <div className="overflow-x-auto min-h-[300px]">
          {loading ? (
            <div className="flex justify-center items-center h-48">
              <RefreshCcw className="spin text-blue-500" size={24} />
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-gray-500">
              <Users size={48} className="mb-4 opacity-20" />
              <p>Nenhum lead encontrado.</p>
              <p className="text-sm mt-1">Use a Extração do Google Maps para popular a base!</p>
            </div>
          ) : (
            <>
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="text-xs text-gray-400 uppercase bg-black/20 border-b border-white/5">
                  <tr>
                    <th className="px-6 py-4">Nome do Lead</th>
                    <th className="px-6 py-4">Empresa / Nicho</th>
                    <th className="px-6 py-4">Status IA</th>
                    <th className="px-6 py-4">Telefone</th>
                    <th className="px-6 py-4">Pontuação</th>
                    <th className="px-6 py-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 bg-transparent">
                  {paginatedLeads.map((l, i) => (
                    <tr key={l.id || i} className="hover:bg-white/5 transition-colors group">
                      <td className="px-6 py-4 font-bold text-white">{l.nome}</td>
                      <td className="px-6 py-4 text-gray-400">{l.nicho || l.cidade}</td>
                      <td className="px-6 py-4">{getStatusBadge(l.status)}</td>
                      <td className="px-6 py-4 text-gray-400">{l.whatsapp}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold w-6">{l.score || 0}</span>
                          <div className="w-full bg-white/10 h-1.5 rounded-full">
                            <div className={`${getScoreColor(l.score)} h-1.5 rounded-full`} style={{width: `${Math.min(l.score || 0, 100)}%`}}></div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => handleDelete(l.id || l.whatsapp)}
                          className="p-2 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded transition-colors"
                          title="Excluir lead"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredLeads.length > pageSize && (
                <div className="p-4 border-t border-white/5 bg-black/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-gray-400">
                    Mostrando <span className="text-white font-bold">{startIndex + 1}</span> a{' '}
                    <span className="text-white font-bold">{Math.min(startIndex + pageSize, filteredLeads.length)}</span> de{' '}
                    <span className="text-white font-bold">{filteredLeads.length}</span> leads
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={validPage === 1}
                      className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all font-semibold"
                    >
                      Anterior
                    </button>

                    <span className="px-3 py-1 bg-blue-500/15 border border-blue-500/30 rounded-lg text-blue-300 font-bold">
                      {validPage} / {totalPages}
                    </span>

                    <button
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={validPage >= totalPages}
                      className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-gray-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all font-semibold"
                    >
                      Próxima
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SdrScanner() {
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [limit, setLimit] = useState(100);
  const [isScraping, setIsScraping] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  const handleScrape = async (e) => {
    e.preventDefault();
    if (!query || !location) return setError('Preencha o nicho e a localidade.');
    setIsScraping(true);
    setError('');
    setResults(null);
    try {
      const res = await fetch(`/api/scrape?query=${encodeURIComponent(query)}&location=${encodeURIComponent(location)}&limit=${limit}`);
      const data = await res.json();
      if (data.error) setError(data.error);
      else setResults(data.data);
    } catch (err) {
      setError('Falha ao conectar com o servidor. O backend no Render pode estar hibernando ou demorou a responder. Tente novamente em alguns segundos.');
    }
    setIsScraping(false);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3"><Bot className="text-blue-400" /> AI SDR PRO (Extrator Massivo)</h1>
        <p className="text-gray-400">Busca e extrai leads do Google Maps, valida números de WhatsApp e adiciona diretamente ao seu funil.</p>
      </header>

      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl">
        <form onSubmit={handleScrape} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div className="md:col-span-1">
            <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Nicho / Negócio</label>
            <input 
              type="text" 
              value={query} 
              onChange={e => setQuery(e.target.value)} 
              placeholder="Ex: Clínicas, Lojas..." 
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Localidade</label>
            <input 
              type="text" 
              value={location} 
              onChange={e => setLocation(e.target.value)} 
              placeholder="Ex: São Paulo, SP" 
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wider">Limite de Busca</label>
            <input 
              type="number" 
              value={limit} 
              onChange={e => setLimit(e.target.value)} 
              max="500"
              className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>
          <div className="md:col-span-1">
            <button 
              type="submit" 
              disabled={isScraping}
              className={`w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                isScraping ? 'bg-blue-500/50 text-white cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white shadow-[0_0_15px_rgba(59,130,246,0.5)]'
              }`}
            >
              {isScraping ? <RefreshCcw className="animate-spin" size={18} /> : <Bot size={18} />}
              {isScraping ? 'Extraindo...' : 'Iniciar Extração'}
            </button>
          </div>
        </form>
        {error && <p className="text-red-400 text-sm mt-4 font-bold">{error}</p>}
      </div>

      {isScraping && (
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-12 flex flex-col items-center justify-center text-center animate-pulse">
          <Bot size={48} className="text-blue-400 mb-4 animate-bounce" />
          <h3 className="text-xl font-bold text-blue-400 mb-2">O Robô está trabalhando...</h3>
          <p className="text-gray-400 text-sm max-w-md">O processo usa um navegador invisível para navegar no Google Maps, extrair dados e validar se os números possuem WhatsApp ativo. Isso pode levar alguns minutos.</p>
        </div>
      )}

      {results && !isScraping && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2"><CheckCircle className="text-emerald-400" size={18} /> Extração Concluída</h3>
            <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-xs font-bold border border-emerald-500/30">
              {results.length} Leads Encontrados
            </span>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="text-xs text-gray-500 uppercase bg-black/40 border-b border-white/5">
                <tr>
                  <th className="px-4 py-3">Nome / Empresa</th>
                  <th className="px-4 py-3">Nicho</th>
                  <th className="px-4 py-3">WhatsApp</th>
                  <th className="px-4 py-3">Avaliação</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 font-medium text-white">{r.nome}</td>
                    <td className="px-4 py-3"><span className="px-2 py-0.5 bg-white/10 rounded text-xs">{r.nicho}</span></td>
                    <td className="px-4 py-3 font-mono text-emerald-400">{r.whatsapp}</td>
                    <td className="px-4 py-3 flex items-center gap-1"><Target size={12} className="text-yellow-400"/> {r.nota} ({r.reviews})</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {results.length === 0 && <p className="text-center py-8 text-gray-500">Nenhum lead com WhatsApp foi encontrado para essa busca.</p>}
          </div>
          {results.length > 0 && (
            <div className="mt-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <p className="text-sm text-emerald-400 text-center">✅ Todos esses leads já foram adicionados ao seu painel e estão disponíveis na Gestão de Leads e Campanhas.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
