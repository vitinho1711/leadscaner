import React, { useState } from 'react';
import {
  MessageSquare,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Trash2,
  MapPin,
  Flame,
  Globe
} from 'lucide-react';

const QUICK_STATUSES = [
  { value: 'NOVO', label: 'Novo', activeCls: 'bg-blue-600 text-white border-blue-400' },
  { value: 'CHAMADO', label: 'Contatado', activeCls: 'bg-amber-500 text-slate-950 border-amber-300' },
  { value: 'RESPONDIDO', label: 'Respondeu', activeCls: 'bg-purple-600 text-white border-purple-400' },
  { value: 'NEGOCIANDO', label: 'Negociando', activeCls: 'bg-cyan-500 text-slate-950 border-cyan-300' },
  { value: 'FECHADO', label: 'Fechado', activeCls: 'bg-emerald-500 text-slate-950 border-emerald-300' }
];

function formatWhatsAppUrl(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  const withCountry = digits.startsWith('55') || digits.length > 11 ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}`;
}

export default function MobileLeadCards({
  leads,
  loading,
  onStatusChange,
  onDelete,
  onOpenOutreach,
  onOpenBuilder
}) {
  const [copiedId, setCopiedId] = useState(null);

  const handleCopyPhone = async (lead) => {
    const phone = lead.whatsapp || lead.telefone || '';
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(lead.id);
      setTimeout(() => setCopiedId((prev) => (prev === lead.id ? null : prev)), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = phone;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedId(lead.id);
      setTimeout(() => setCopiedId((prev) => (prev === lead.id ? null : prev)), 2000);
    }
  };

  if (loading && leads.length === 0) {
    return (
      <div className="md:hidden py-10 text-center text-gray-400 text-sm">
        Carregando leads...
      </div>
    );
  }

  if (leads.length === 0) {
    return (
      <div className="md:hidden py-10 text-center text-gray-400 text-sm bg-[#121216] border border-white/10 rounded-2xl p-6">
        Nenhum lead encontrado para este filtro.
      </div>
    );
  }

  return (
    <div className="md:hidden space-y-3">
      {leads.map((lead) => {
        const phone = lead.whatsapp || lead.telefone || '';
        const waUrl = formatWhatsAppUrl(phone);
        const siteUrl = lead.site || lead.website || '';
        const hasExternalSite = Boolean(siteUrl && /^https?:\/\//i.test(siteUrl));
        const currentStatus = (lead.status || 'NOVO').toUpperCase();
        const isCopied = copiedId === lead.id;

        return (
          <div
            key={lead.id}
            className="bg-[#12131c] border border-white/10 rounded-2xl p-4 shadow-lg space-y-3"
          >
            {/* Cabeçalho do Lead */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-white leading-tight truncate">
                  {lead.nome || 'Empresa sem nome'}
                </h3>
                <div className="flex items-center flex-wrap gap-1.5 mt-1 text-xs text-gray-400">
                  {lead.segmento && (
                    <span className="px-2 py-0.5 rounded-md bg-white/5 text-gray-300 border border-white/10">
                      {lead.segmento}
                    </span>
                  )}
                  {lead.cidade && (
                    <span className="flex items-center gap-0.5 text-gray-400">
                      <MapPin size={12} /> {lead.cidade}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                {!hasExternalSite ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35">
                    Sem Site
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
                    Com Site
                  </span>
                )}
                {Number(lead.score) > 0 && (
                  <span className="flex items-center gap-0.5 text-[11px] font-bold text-orange-300">
                    <Flame size={12} /> {lead.score} pts
                  </span>
                )}
              </div>
            </div>

            {/* Telefone em destaque */}
            {phone && (
              <div className="flex items-center justify-between bg-black/40 border border-white/5 rounded-xl px-3 py-2">
                <span className="text-sm font-mono text-gray-200 truncate">{phone}</span>
                <button
                  onClick={() => handleCopyPhone(lead)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold min-h-[36px] transition-all active:scale-95 ${
                    isCopied
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-white/10 text-white'
                  }`}
                >
                  {isCopied ? <Check size={14} /> : <Copy size={14} />}
                  {isCopied ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
            )}

            {/* Botões Principais (Operação com 1 mão) */}
            <div className="grid grid-cols-2 gap-2">
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    if (currentStatus === 'NOVO') onStatusChange(lead.id, 'CHAMADO');
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold text-sm shadow-lg shadow-emerald-900/30 transition-all"
                >
                  <MessageSquare size={18} /> Chamar no WhatsApp
                </a>
              ) : (
                <div className="col-span-2 flex items-center justify-center min-h-[44px] rounded-xl bg-white/5 text-gray-500 text-xs">
                  Sem WhatsApp cadastrado
                </div>
              )}

              {hasExternalSite && (
                <a
                  href={siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-300 font-semibold text-xs active:scale-[0.98]"
                >
                  <Globe size={15} /> Abrir Site <ExternalLink size={12} />
                </a>
              )}

              <button
                onClick={() => onOpenOutreach(lead)}
                className={`${hasExternalSite ? '' : 'col-span-2'} flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-purple-600/20 border border-purple-500/35 text-purple-200 font-semibold text-xs active:scale-[0.98]`}
              >
                <Sparkles size={15} /> Abordagem IA
              </button>
            </div>

            {/* Ação rápida de Status (1 toque) */}
            <div className="pt-1">
              <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold mb-1.5">
                Status rápido
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_STATUSES.map((st) => {
                  const active = currentStatus === st.value;
                  return (
                    <button
                      key={st.value}
                      onClick={() => onStatusChange(lead.id, st.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border min-h-[34px] transition-all active:scale-95 ${
                        active
                          ? st.activeCls
                          : 'bg-white/[0.04] text-gray-300 border-white/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rodapé do Card (Site Builder + Excluir) */}
            <div className="flex items-center justify-between pt-2 border-t border-white/5">
              <button
                onClick={() => onOpenBuilder(lead)}
                className="text-xs font-semibold text-purple-300 hover:text-purple-200 py-1.5"
              >
                ✨ Site / Proposta PDF
              </button>
              <button
                onClick={() => onDelete(lead.id)}
                className="flex items-center gap-1 text-xs text-red-400/80 hover:text-red-300 py-1.5 px-2"
                aria-label="Excluir lead"
              >
                <Trash2 size={14} /> Excluir
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
