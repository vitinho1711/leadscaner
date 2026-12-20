import React, { useState } from 'react';
import { Phone, QrCode, Copy, Check, RefreshCcw, CheckCircle2, Smartphone } from 'lucide-react';

export default function WhatsAppPhoneConnect({
  waData,
  isReconnecting = false,
  onReconnect,
  onDisconnect,
  compact = false
}) {
  const [mode, setMode] = useState('phone'); // 'phone' como padrão (ideal para celular/PWA)
  const [phone, setPhone] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [loadingCode, setLoadingCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const handleRequestCode = async (e) => {
    if (e) e.preventDefault();
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length < 10) {
      setErrorMsg('Digite o número completo com DDD (ex: 31 99999-8888).');
      return;
    }

    setLoadingCode(true);
    setErrorMsg('');
    setPairingCode('');

    try {
      const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
      const res = await fetch('/api/whatsapp/pairing-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ phone: cleaned })
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setErrorMsg(json.error || 'Não foi possível gerar o código agora. Tente novamente.');
      } else if (json.alreadyConnected) {
        setPairingCode('');
      } else if (json.code) {
        setPairingCode(json.code);
      }
    } catch {
      setErrorMsg('Erro de conexão com o servidor ao solicitar o código.');
    } finally {
      setLoadingCode(false);
    }
  };

  const handleCopyCode = async () => {
    if (!pairingCode) return;
    try {
      await navigator.clipboard.writeText(pairingCode.replace('-', ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  if (waData?.status === 'CONNECTING') {
    return (
      <div className="text-center space-y-4 py-6 w-full max-w-sm mx-auto">
        <div className="w-16 h-16 bg-emerald-500/15 rounded-full flex items-center justify-center mx-auto border border-emerald-500/30 text-emerald-400">
          <RefreshCcw size={28} className="animate-spin" />
        </div>
        <div>
          <h4 className="font-bold text-lg text-white">Código confirmado! Sincronizando...</h4>
          <p className="text-xs text-emerald-300/80 mt-1">
            Aguarde alguns segundos enquanto o WhatsApp finaliza a conexão segura.
          </p>
        </div>
        {onDisconnect && (
          <button
            onClick={onDisconnect}
            className="px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white bg-white/5 border border-white/10 rounded-xl"
          >
            Cancelar / Reiniciar
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full ${compact ? 'max-w-sm' : 'max-w-md'} mx-auto space-y-4`}>
      {/* Seletor de Modo: Número de Telefone (padrão) vs QR Code */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
        <button
          type="button"
          onClick={() => { setMode('phone'); setErrorMsg(''); }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold transition-all ${
            mode === 'phone'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <Phone size={14} /> Por Número
        </button>
        <button
          type="button"
          onClick={() => { setMode('qr'); setErrorMsg(''); }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold transition-all ${
            mode === 'qr'
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-900/40'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <QrCode size={14} /> Por QR Code
        </button>
      </div>

      {mode === 'phone' ? (
        <div className="space-y-4 text-left bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Smartphone size={20} />
            </div>
            <div>
              <h4 className="font-bold text-sm text-white">Conectar com seu Número de WhatsApp</h4>
              <p className="text-xs text-gray-400 mt-0.5 leading-relaxed">
                Digite seu número com DDD. O WhatsApp enviará uma notificação direto no seu celular para você digitar o código de confirmação.
              </p>
            </div>
          </div>

          <form onSubmit={handleRequestCode} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-300 mb-1.5">
                Número do WhatsApp (com DDD)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ex: 31 99999-8888"
                className="w-full min-h-[48px] bg-black/60 border border-white/15 rounded-xl px-4 py-3 text-base text-white placeholder-gray-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loadingCode || !phone.trim()}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-emerald-900/30 transition-all"
            >
              {loadingCode ? (
                <>
                  <RefreshCcw size={16} className="animate-spin" />
                  Enviando solicitação para o WhatsApp...
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  Enviar Código no meu WhatsApp
                </>
              )}
            </button>
          </form>

          {loadingCode && (
            <p className="text-[11px] text-emerald-300/80 text-center">
              Preparando sessão segura e enviando a notificação de pareamento... (pode levar 10 a 20 segundos na primeira vez).
            </p>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
              {errorMsg}
            </div>
          )}

          {pairingCode && (
            <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-center space-y-3">
              <p className="text-[11px] uppercase tracking-wider font-extrabold text-emerald-300">
                Código de Confirmação Gerado
              </p>
              <div className="text-3xl font-mono font-black tracking-[0.2em] text-white select-all">
                {pairingCode}
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold min-h-[38px]"
              >
                {copied ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
                {copied ? 'Código copiado!' : 'Copiar Código'}
              </button>
              <div className="text-[11px] text-gray-200 text-left bg-black/35 rounded-xl p-3 space-y-1 leading-relaxed">
                <p><strong>1.</strong> Toque na <strong>notificação que chegou no seu WhatsApp</strong>.</p>
                <p><strong>2.</strong> Se não aparecer, abra o WhatsApp &gt; <strong>Dispositivos conectados</strong> &gt; <strong>Conectar aparelho</strong> &gt; <strong>Conectar com número de telefone</strong>.</p>
                <p><strong>3.</strong> Digite o código <strong>{pairingCode}</strong> para conectar automaticamente.</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center space-y-4 bg-white/[0.03] border border-white/10 rounded-2xl p-4 sm:p-5">
          {waData?.status === 'QR_READY' && waData?.qr ? (
            <>
              <div className="bg-white p-3.5 rounded-2xl inline-block shadow-xl">
                <img src={waData.qr} alt="QR Code WhatsApp" className="w-56 h-56 mx-auto object-contain" />
              </div>
              <p className="text-xs text-gray-300">
                Abra o WhatsApp &gt; <strong>Dispositivos Conectados</strong> &gt; <strong>Conectar um aparelho</strong>.
              </p>
              {onReconnect && (
                <button
                  type="button"
                  onClick={() => onReconnect(true)}
                  disabled={isReconnecting}
                  className="px-4 py-2 text-xs font-bold text-gray-300 hover:text-white bg-white/5 border border-white/10 rounded-xl"
                >
                  🔄 Gerar Novo QR Code
                </button>
              )}
            </>
          ) : (waData?.status === 'STARTING' || isReconnecting) ? (
            <div className="py-8 space-y-3">
              <RefreshCcw size={30} className="animate-spin text-purple-400 mx-auto" />
              <p className="text-sm font-bold text-white">Gerando QR Code...</p>
              <p className="text-xs text-gray-400">Aguarde de 10 a 20 segundos.</p>
            </div>
          ) : (
            <div className="py-6 space-y-3">
              <p className="text-xs text-gray-400">Clique abaixo para iniciar a sessão e exibir o QR Code.</p>
              {onReconnect && (
                <button
                  type="button"
                  onClick={() => onReconnect(true)}
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold"
                >
                  Gerar QR Code
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
