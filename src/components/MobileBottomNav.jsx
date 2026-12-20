import React, { useState } from 'react';
import Instagram from './InstagramIcon';
import {
  LayoutDashboard,
  PlusCircle,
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
  const [drawerOpen, setDrawerOpen] = useState(false);

  const tabSections = [
    {
      title: 'Principal',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, accent: 'text-purple-400' },
        { id: 'nova_analise', label: 'Nova Análise', icon: PlusCircle, accent: 'text-purple-400' },
        { id: 'instagram_scanner', label: 'Instagram Scanner', icon: Instagram, accent: 'text-pink-400' },
        { id: 'cold_call', label: 'Central de Cold Call', icon: PhoneCall, accent: 'text-cyan-400' },
        { id: 'leads_qualificados', label: 'Leads Qualificados', icon: Activity, accent: 'text-purple-400' },
        { id: 'crm_rapido', label: 'CRM Disparo Rápido', icon: Send, accent: 'text-emerald-400' },
        { id: 'prospeccao_internacional', label: 'Leads da Gringa', icon: Globe, accent: 'text-blue-400' },
        { id: 'gringa_crm', label: 'CRM Gringa', icon: Activity, accent: 'text-emerald-400' },
        { id: 'historico', label: 'Histórico', icon: History, accent: 'text-purple-400' },
        { id: 'mensagens', label: 'Mensagens', icon: Mail, accent: 'text-purple-400' },
      ]
    },
    {
      title: 'Ferramentas SDR',
      items: [
        { id: 'chat', label: 'Conversa IA', icon: MessageSquare, accent: 'text-blue-400' },
        { id: 'sales_ai_panel', label: 'Painel Sales AI', icon: Bot, accent: 'text-purple-300' },
        { id: 'funil_scripts', label: 'Funil de Scripts', icon: Target, accent: 'text-emerald-400' },
        { id: 'campanhas', label: 'Campanhas Automáticas', icon: Megaphone, accent: 'text-emerald-400' },
        { id: 'prompts_site', label: 'Treinamento IA', icon: Monitor, accent: 'text-purple-400' },
        { id: 'playbook_sdr', label: 'Playbook SDR 2026', icon: BookOpen, accent: 'text-amber-400' },
        { id: 'captura', label: 'Captura Inteligente', icon: Zap, accent: 'text-blue-400' },
        ...(userRole === 'admin' ? [{ id: 'convites', label: 'Convites', icon: Gift, accent: 'text-amber-400' }] : []),
      ]
    },
    {
      title: 'Sistema',
      items: [
        { id: 'configuracoes', label: 'Configurações', icon: Settings, accent: 'text-gray-300' },
        { id: 'conta', label: 'Minha Conta', icon: User, accent: 'text-gray-300' },
      ]
    }
  ];

  const allItems = tabSections.flatMap((s) => s.items);
  const currentTabLabel = allItems.find((i) => i.id === activeTab)?.label || 'Lead Scanner';

  return (
    <>
      {/* Botão flutuante/barra lateral compacta no topo esquerdo (somente Mobile) */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-[55] pointer-events-none flex items-center px-3 h-14">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Abrir menu de abas"
          className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl bg-[#161826]/95 border border-white/15 text-white shadow-lg active:scale-95 transition-transform"
        >
          <Menu size={20} className="text-purple-300" />
          <span className="text-xs font-bold max-w-[140px] truncate">{currentTabLabel}</span>
        </button>
      </div>

      {/* Gaveta Lateral Esquerda (Side Drawer Mobile) */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-72 max-w-[82vw] h-full bg-[#0f111a] border-r border-white/10 shadow-2xl flex flex-col"
            style={{
              paddingTop: 'env(safe-area-inset-top)',
              paddingBottom: 'max(1rem, env(safe-area-inset-bottom))'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Topo do Drawer */}
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center shadow-lg">
                  <Bot size={18} className="text-white" />
                </div>
                <span className="font-bold text-white text-base">Lead Scanner</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu"
                className="p-2 rounded-xl bg-white/5 text-gray-300 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Lista de Abas */}
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
              {tabSections.map((section) => (
                <div key={section.title}>
                  <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    {section.title}
                  </p>
                  <div className="space-y-1">
                    {section.items.map(({ id, label, icon: Icon, accent }) => {
                      const isActive = activeTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setActiveTab(id);
                            setDrawerOpen(false);
                          }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98] ${
                            isActive
                              ? 'bg-gradient-to-r from-purple-600/25 to-blue-600/25 text-white border border-purple-500/35 font-bold'
                              : 'text-gray-300 hover:bg-white/5 border border-transparent'
                          }`}
                        >
                          <Icon size={18} className={`${accent} shrink-0`} />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Rodapé Sair */}
            <div className="px-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  handleLogout();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 text-xs font-bold"
              >
                <LogOut size={15} /> Sair da Conta
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
