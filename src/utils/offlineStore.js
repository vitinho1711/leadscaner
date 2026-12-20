// Cache seguro e fila de sincronização idempotente para modo offline (isolado por usuário)

function getCurrentUserKey() {
  try {
    const raw = localStorage.getItem('sdr_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw.startsWith('{') ? raw : atob(raw));
    return parsed?.id || parsed?.username || null;
  } catch {
    return null;
  }
}

function getCacheKey(suffix) {
  const userKey = getCurrentUserKey();
  if (!userKey) return null;
  return `leadscanner_offline_${userKey}_${suffix}`;
}

export function saveLeadsCache(leads) {
  try {
    const key = getCacheKey('leads');
    if (!key || !Array.isArray(leads)) return;
    const payload = {
      savedAt: Date.now(),
      data: leads.slice(0, 500)
    };
    localStorage.setItem(key, JSON.stringify(payload));
  } catch (err) {
    console.warn('[OfflineStore] Não foi possível salvar cache local:', err?.message);
  }
}

export function loadLeadsCache() {
  try {
    const key = getCacheKey('leads');
    if (!key) return { data: [], savedAt: null };
    const raw = localStorage.getItem(key);
    if (!raw) return { data: [], savedAt: null };
    const parsed = JSON.parse(raw);
    return {
      data: Array.isArray(parsed?.data) ? parsed.data : [],
      savedAt: parsed?.savedAt || null
    };
  } catch {
    return { data: [], savedAt: null };
  }
}

export function getOfflineQueue() {
  try {
    const key = getCacheKey('queue');
    if (!key) return [];
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(queue) {
  try {
    const key = getCacheKey('queue');
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(queue));
    window.dispatchEvent(new CustomEvent('leadscanner:offline-queue-updated', { detail: { count: queue.length } }));
  } catch {}
}

// Fila idempotente: substitui operação anterior do mesmo leadId + type para evitar duplicações
export function enqueueOfflineAction(action) {
  const queue = getOfflineQueue();
  const deduped = queue.filter(
    (item) => !(item.type === action.type && String(item.leadId) === String(action.leadId))
  );
  deduped.push({
    ...action,
    queuedAt: Date.now()
  });
  saveOfflineQueue(deduped);
  return deduped.length;
}

export async function flushOfflineQueue() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { synced: 0, remaining: getOfflineQueue().length };
  const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
  if (!token) return { synced: 0, remaining: 0 };

  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining = [];
  let synced = 0;

  for (const item of queue) {
    try {
      if (item.type === 'status_update') {
        const res = await fetch(`/api/leads/${item.leadId}/status`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ status: item.status })
        });
        if (res.ok) {
          synced++;
        } else if (res.status >= 400 && res.status < 500) {
          // Erro permanente (ex.: lead removido) — descarta para não travar fila
        } else {
          remaining.push(item);
        }
      }
    } catch {
      remaining.push(item);
    }
  }

  saveOfflineQueue(remaining);
  return { synced, remaining: remaining.length };
}

export function clearCurrentUserOfflineData() {
  try {
    const keysToDelete = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('leadscanner_offline_')) {
        keysToDelete.push(k);
      }
    }
    keysToDelete.forEach((k) => localStorage.removeItem(k));
    window.dispatchEvent(new CustomEvent('leadscanner:offline-queue-updated', { detail: { count: 0 } }));
  } catch {}
}

// Limpa cache privado automaticamente ao fazer logout
if (typeof window !== 'undefined') {
  window.addEventListener('leadscanner:logout', clearCurrentUserOfflineData);
}
