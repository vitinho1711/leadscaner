import React, { useState } from 'react';
import Instagram from './InstagramIcon';
import {
  LayoutDashboard,
  Search,
  Activity,
  Bot,
  Menu,
  X,
  Send,
  Megaphone,
  PhoneCall,
  Target,
  MessageSquare,
  History,
  Mail,
  Globe,
  Monitor,
  BookOpen,
  Zap,
  Gift,
  Settings,
  User,
  LogOut
} from 'lucide-react';

export default function MobileBottomNav({ activeTab, setActiveTab, userRole, handleLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const primaryTabs = [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { id: 'nova_analise', label: 'Buscar', icon: Search },
    { id: 'leads_qualificados', label: 'Leads', icon: Activity },
    { id: 'sales_ai_panel', label: 'Sales AI', icon: Bot },
  ];

  const drawerTabs = [
    { id: 'crm_rapido', label: 'CRM 1-Clique', icon: Send, accent: 'text-emerald-400' },
    { id: 'campanhas', label: 'Campanhas', icon: Megaphone, accent: 'text-emerald-400' },
    { id: 'instagram_scanner', label: 'Instagram', icon: Instagram, accent: 'text-pink-400' },
    { id: 'cold_call', label: 'Cold Call', icon: PhoneCall, accent: 'text-cyan-400' },
    { id: 'funil_scripts', label: 'Funil Scripts', icon: Target, accent: 'text-emerald-400' },
    { id: 'chat', label: 'Conversa IA', icon: MessageSquare, accent: 'text-blue-400' },
    { id: 'historico', label: 'Histórico', icon: History, accent: 'text-purple-400' },
    { id: 'mensagens', label: 'Mensagens', icon: Mail, accent: 'text-purple-400' },
    { id: 'prospeccao_internacional', label: 'Leads Gringa', icon: Globe, accent: 'text-blue-400' },
    { id: 'gringa_crm', label: 'CRM Gringa', icon: Activity, accent: 'text-emerald-400' },
    { id: 'prompts_site', label: 'Treinamento IA', icon: Monitor, accent: 'text-purple-400' },
    { id: 'playbook_sdr', label: 'Playbook SDR', icon: BookOpen, accent: 'text-amber-400' },
    { id: 'captura', label: 'Captura IA', icon: Zap, accent: 'text-blue-400' },
    ...(userRole === 'admin' ? [{ id: 'convites', label: 'Convites', icon: Gift, accent: 'text-amber-400' }] : []),
    { id: 'configuracoes', label: 'Configurações', icon: Settings, accent: 'text-gray-300' },
    { id: 'conta', label: 'Minha Conta', icon: User, accent: 'text-gray-300' },
  ];

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0f111a]/95 backdrop-blur-xl border-t border-white/10 px-2 pt-1.5"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        aria-label="Navegação Principal Mobile"
      >
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {primaryTabs.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => {
                  setActiveTab(id);
                  setMenuOpen(false);
                }}
                className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-all active:scale-95 ${
                  isActive
                    ? 'text-purple-300 bg-purple-600/20 border border-purple-500/30 font-bold'
                    : 'text-gray-400 hover:text-white border border-transparent'
                }`}
              >
                <Icon size={20} />
                <span className="text-[10px] mt-0.5 leading-none">{label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMenuOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-all active:scale-95 ${
              menuOpen
                ? 'text-white bg-white/15 border border-white/25 font-bold'
                : 'text-gray-400 hover:text-white border border-transparent'
            }`}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
            <span className="text-[10px] mt-0.5 leading-none">Mais</span>
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full max-h-[82dvh] bg-[#111320] border-t border-white/15 rounded-t-3xl p-4 overflow-y-auto"
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
                  <Bot size={16} className="text-white" />
                </div>
                <span className="font-bold text-white text-sm">Menu Lead Scanner</span>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                className="p-2 rounded-xl bg-white/5 text-gray-300"
                aria-label="Fechar menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {drawerTabs.map(({ id, label, icon: Icon, accent }) => (
                <button
                  key={id}
                  onClick={() => {
                    setActiveTab(id);
                    setMenuOpen(false);
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-xl text-left text-xs font-semibold min-h-[48px] border transition-all active:scale-[0.98] ${
                    activeTab === id
                      ? 'bg-purple-600/25 border-purple-500/40 text-white'
                      : 'bg-white/[0.04] border-white/10 text-gray-200'
                  }`}
                >
                  <Icon size={17} className={`${accent} shrink-0`} />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                setMenuOpen(false);
                handleLogout();
              }}
              className="mt-4 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 text-xs font-bold min-h-[44px]"
            >
              <LogOut size={15} /> Sair da Conta
            </button>
          </div>
        </div>
      )}
    </>
  );
}
