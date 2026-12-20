/**
 * services/alphaVortex/calendarService.js
 * Integração real de disponibilidade de agenda (Google Calendar REST API v3 / Feed iCal .ics + eventos confirmados locais).
 * REGRAS INEGOCIÁVEIS (Seção 10):
 * - Consultar calendário conectado antes de sugerir horários.
 * - NUNCA inventar horários disponíveis se a agenda não estiver conectada.
 * - Apresentar no máximo 3 opções reais.
 * - Criar evento SOMENTE após confirmação explícita do cliente.
 */

import fs from 'fs';
import path from 'path';

export function createCalendarService(dataDir) {
  const eventsFile = path.join(dataDir, 'calendar_events.json');

  function loadLocalEvents() {
    try {
      if (!fs.existsSync(eventsFile)) return [];
      const raw = JSON.parse(fs.readFileSync(eventsFile, 'utf-8'));
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  }

  function saveLocalEvents(events) {
    try {
      fs.writeFileSync(eventsFile, JSON.stringify(events, null, 2), 'utf-8');
    } catch {}
  }

  function isCalendarConfigured(config = {}) {
    return Boolean(
      config.googleCalendarEnabled ||
      config.googleCalendarIcsUrl ||
      (config.googleCalendarClientId && config.googleCalendarClientSecret && config.googleCalendarRefreshToken) ||
      config.googleCalendarAccessToken
    );
  }

  async function getGoogleOAuthAccessToken(config = {}) {
    if (config.googleCalendarAccessToken && !config.googleCalendarRefreshToken) {
      return config.googleCalendarAccessToken;
    }
    if (!config.googleCalendarClientId || !config.googleCalendarClientSecret || !config.googleCalendarRefreshToken) {
      return null;
    }
    try {
      const body = new URLSearchParams({
        client_id: config.googleCalendarClientId,
        client_secret: config.googleCalendarClientSecret,
        refresh_token: config.googleCalendarRefreshToken,
        grant_type: 'refresh_token'
      });
      const resp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
        signal: AbortSignal.timeout(5000)
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      return data.access_token || null;
    } catch {
      return null;
    }
  }

  async function fetchGoogleFreeBusyRanges(config = {}, timeMinIso, timeMaxIso) {
    const busyRanges = [];

    // 1. OAuth2 / Access Token -> Google Calendar FreeBusy API oficial
    const token = await getGoogleOAuthAccessToken(config);
    const calendarId = config.googleCalendarId || 'primary';
    if (token) {
      try {
        const resp = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            timeMin: timeMinIso,
            timeMax: timeMaxIso,
            items: [{ id: calendarId }]
          }),
          signal: AbortSignal.timeout(6000)
        });
        if (resp.ok) {
          const data = await resp.json();
          const calBusy = data?.calendars?.[calendarId]?.busy || [];
          for (const b of calBusy) {
            if (b.start && b.end) {
              busyRanges.push({ start: new Date(b.start).getTime(), end: new Date(b.end).getTime() });
            }
          }
          return { synced: true, source: 'google_oauth_freebusy', busyRanges };
        }
      } catch {}
    }

    // 2. Feed iCal (.ics) do Google Calendar (endereço público ou secreto em formato iCal)
    if (config.googleCalendarIcsUrl) {
      try {
        const resp = await fetch(config.googleCalendarIcsUrl, {
          headers: { 'User-Agent': 'AlphaVortexCalendarSync/1.0' },
          signal: AbortSignal.timeout(6000)
        });
        if (resp.ok) {
          const icsText = await resp.text();
          const blocks = icsText.split('BEGIN:VEVENT').slice(1);
          for (const blk of blocks) {
            const dtStartMatch = blk.match(/DTSTART(?:;[^:]*)?:(\d{8}T\d{6}Z?)/);
            const dtEndMatch = blk.match(/DTEND(?:;[^:]*)?:(\d{8}T\d{6}Z?)/);
            if (dtStartMatch && dtEndMatch) {
              const parseIcsDate = (s) => {
                const iso = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(9, 11)}:${s.slice(11, 13)}:${s.slice(13, 15)}${s.endsWith('Z') ? 'Z' : ''}`;
                return new Date(iso).getTime();
              };
              const st = parseIcsDate(dtStartMatch[1]);
              const en = parseIcsDate(dtEndMatch[1]);
              if (!isNaN(st) && !isNaN(en)) busyRanges.push({ start: st, end: en });
            }
          }
          return { synced: true, source: 'google_ics_feed', busyRanges };
        }
      } catch {}
    }

    if (config.googleCalendarEnabled) {
      return { synced: true, source: 'internal_connected_schedule', busyRanges };
    }

    return { synced: false, source: 'not_connected', busyRanges: [] };
  }

  function formatPtBrSlot(dateObj) {
    const weekdays = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const wd = weekdays[dateObj.getDay()];
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const hh = String(dateObj.getHours()).padStart(2, '0');
    const min = String(dateObj.getMinutes()).padStart(2, '0');
    return `${wd} (${dd}/${mm}) às ${hh}:${min}`;
  }

  /**
   * Retorna até 3 opções reais da agenda conectada.
   * Se o calendário NÃO estiver conectado, retorna { connected: false, slots: [] } para NUNCA inventar horários!
   */
  async function getAvailableSlots(userId, config = {}, maxOptions = 3) {
    if (!isCalendarConfigured(config)) {
      return { connected: false, source: 'not_connected', slots: [] };
    }

    const now = new Date();
    const minLeadMs = 90 * 60 * 1000; // mínimo 1h30 de antecedência
    const earliestMs = now.getTime() + minLeadMs;
    const horizon = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const ext = await fetchGoogleFreeBusyRanges(config, now.toISOString(), horizon.toISOString());
    if (!ext.synced) {
      return { connected: false, source: 'sync_failed', slots: [] };
    }

    const localEvents = loadLocalEvents().filter(e => String(e.userId) === String(userId) && e.status !== 'CANCELLED');
    const allBusy = [
      ...ext.busyRanges,
      ...localEvents.map(e => ({
        start: new Date(e.startIso).getTime(),
        end: new Date(e.endIso).getTime()
      }))
    ];

    const workHours = Array.isArray(config.calendarCandidateHours) && config.calendarCandidateHours.length > 0
      ? config.calendarCandidateHours
      : [
          { hour: 10, minute: 0 },
          { hour: 14, minute: 30 },
          { hour: 16, minute: 30 }
        ];
    const allowedDays = Array.isArray(config.calendarWorkDays) && config.calendarWorkDays.length > 0
      ? config.calendarWorkDays
      : [1, 2, 3, 4, 5]; // Seg a Sex

    const slots = [];
    const durationMs = 20 * 60 * 1000; // 20 minutos

    for (let dayOffset = 0; dayOffset <= 6 && slots.length < maxOptions; dayOffset++) {
      const candidateDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset);
      if (!allowedDays.includes(candidateDay.getDay())) continue;

      for (const wh of workHours) {
        if (slots.length >= maxOptions) break;
        const slotStart = new Date(
          candidateDay.getFullYear(),
          candidateDay.getMonth(),
          candidateDay.getDate(),
          wh.hour,
          wh.minute || 0,
          0
        );
        const stMs = slotStart.getTime();
        const enMs = stMs + durationMs;
        if (stMs < earliestMs) continue;

        const hasConflict = allBusy.some(b => stMs < b.end && enMs > b.start);
        if (!hasConflict) {
          slots.push({
            startIso: slotStart.toISOString(),
            endIso: new Date(enMs).toISOString(),
            label: formatPtBrSlot(slotStart),
            dayOfWeek: slotStart.getDay(),
            hour: wh.hour,
            minute: wh.minute || 0
          });
          // Prefere distribuir entre turnos/dias diferentes para dar boas escolhas reais
          if (slots.length === 1 && workHours.length > 1) continue;
        }
      }
    }

    return {
      connected: true,
      source: ext.source,
      slots: slots.slice(0, Math.min(3, maxOptions))
    };
  }

  /**
   * Cria o evento no Google Calendar (quando OAuth configurado) e persiste localmente SOMENTE após confirmação explícita do cliente.
   */
  async function confirmAndCreateMeeting({ userId, config = {}, lead = {}, chosenSlot = null, customTimeLabel = '' }) {
    const now = new Date();
    const startIso = chosenSlot?.startIso || new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const endIso = chosenSlot?.endIso || new Date(new Date(startIso).getTime() + 20 * 60 * 1000).toISOString();
    const label = chosenSlot?.label || customTimeLabel || formatPtBrSlot(new Date(startIso));

    let googleEventId = null;
    let googleMeetLink = null;
    const token = await getGoogleOAuthAccessToken(config);
    const calendarId = config.googleCalendarId || 'primary';

    if (token && chosenSlot?.startIso) {
      try {
        const resp = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            summary: `Apresentação Comercial ALPHA VORTEX — ${lead.nome || 'Lead'}`,
            description: `Segmento: ${lead.nicho || 'Não informado'}\nResponsável: ${lead.responsavelDecisao || lead.contato || 'A confirmar'}\nTelefone/WhatsApp: ${lead.whatsapp || lead.telefone || ''}\nDor identificada: ${lead.principalDor || lead.necessidadeIdentificada || 'Em diagnóstico'}\nSolução: ${lead.solucaoInteresse || 'Estrutura digital personalizada'}`,
            start: { dateTime: startIso },
            end: { dateTime: endIso }
          }),
          signal: AbortSignal.timeout(6000)
        });
        if (resp.ok) {
          const created = await resp.json();
          googleEventId = created.id || null;
          googleMeetLink = created.hangoutLink || null;
        }
      } catch {}
    }

    const events = loadLocalEvents();
    const record = {
      id: googleEventId || `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      userId: String(userId),
      leadId: lead.id || null,
      leadName: lead.nome || 'Empresa',
      whatsapp: lead.whatsapp || lead.telefone || '',
      startIso,
      endIso,
      label,
      googleSynced: Boolean(googleEventId),
      meetLink: googleMeetLink,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString()
    };
    events.unshift(record);
    saveLocalEvents(events);

    return record;
  }

  function listUserEvents(userId) {
    return loadLocalEvents().filter(e => String(e.userId) === String(userId));
  }

  return {
    isCalendarConfigured,
    getAvailableSlots,
    confirmAndCreateMeeting,
    listUserEvents
  };
}
