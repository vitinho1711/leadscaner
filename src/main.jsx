import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const originalFetch = window.fetch;
const BACKEND_RENDER_URL = 'https://leadscaner.onrender.com';

// Só ativa fallback direto para o Render quando o frontend está hospedado na Vercel.
// Em localhost, túneis Cloudflare (*.trycloudflare.com) ou VPS própria, NUNCA redireciona /api para o Render
// para evitar conflito de sessão/QR Code entre dois servidores diferentes!
function shouldUseRenderFallback() {
  try {
    const host = (window.location.hostname || '').toLowerCase();
    return host.endsWith('.vercel.app');
  } catch (e) {
    return false;
  }
}

window.fetch = async function (resource, config) {
  const token = localStorage.getItem('sdr_jwt_token') || localStorage.getItem('token');
  config = config || {};
  config.headers = config.headers || {};

  // Inject token automatically for API calls
  if (token) {
    if (config.headers instanceof Headers) {
      if (!config.headers.has('Authorization')) {
        config.headers.set('Authorization', `Bearer ${token}`);
      }
    } else if (!config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await originalFetch(resource, config);
  } catch (netErr) {
    // If request to Vercel proxy failed and it is an /api call, try direct Render backend!
    if (shouldUseRenderFallback() && typeof resource === 'string' && resource.startsWith('/api/')) {
      try {
        console.warn(`[Proxy Fallback] Tentando conexão direta com backend Render para ${resource}...`);
        const directUrl = `${BACKEND_RENDER_URL}${resource}`;
        response = await originalFetch(directUrl, config);
      } catch (fallbackErr) {
        throw netErr;
      }
    } else {
      throw netErr;
    }
  }

  // If Vercel returns 429 Too Many Requests, 502 Bad Gateway, 503 or 504 Gateway Timeout, retry directly on Render
  if (shouldUseRenderFallback() && response && [429, 502, 503, 504].includes(response.status) && typeof resource === 'string' && resource.startsWith('/api/')) {
    try {
      console.warn(`[Proxy Fallback ${response.status}] Tentando reconectar direto no Render: ${resource}...`);
      const directUrl = `${BACKEND_RENDER_URL}${resource}`;
      const retryResponse = await originalFetch(directUrl, config);
      if (retryResponse.ok || retryResponse.status < 400) {
        return retryResponse;
      }
    } catch (e) {
      // Continue with original response if direct also fails
    }
  }

  // Handle genuine unauthenticated sessions (only for protected endpoints, not login/register/limits)
  if (response && response.status === 401) {
    const urlStr = typeof resource === 'string' ? resource : (resource?.url || '');
    const isAuthRoute = urlStr.includes('/api/auth/') || urlStr.includes('/login') || urlStr.includes('/register');
    if (!isAuthRoute && token) {
      console.warn('[Auth] Sessão inválida ou expirada detectada.');
      // Do not hard reload to avoid disrupting current form fills
    }
  }

  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Registro seguro do Service Worker (PWA) com detecção de nova versão
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        if (registration.waiting) {
          window.dispatchEvent(new CustomEvent('sw:update-available', { detail: registration }));
        }
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('sw:update-available', { detail: registration }));
            }
          });
        });
      })
      .catch((err) => {
        console.warn('[PWA] Falha ao registrar Service Worker:', err?.message || err);
      });

    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  });
}
