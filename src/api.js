import { state } from './state.js';
import { safeJSONParse } from './utils.js';

export async function fetchJSON(path, options = {}) {
  const headers = options.headers || {};
  if (state.config.password) {
    const token = btoa(`${state.config.username}:${state.config.password}`);
    headers['Authorization'] = `Basic ${token}`;
  }
  const res = await fetch(`${state.config.baseURL}${path}`, { ...options, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

export async function ensureSession(agentName) {
  const targetAgent = agentName || state.currentUser.agent;
  let s = state.agentStates.get(targetAgent);
  if (!s) {
    s = { sessionID: null, cursor: -1 };
    state.agentStates.set(targetAgent, s);
  }

  if (s.sessionID) return s.sessionID;

  const payload = { title: `Session for ${targetAgent}`, directory: '.' };
  const res = await fetchJSON('/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  s.sessionID = res.id || res.sessionID || null;
  return s.sessionID;
}

export async function sendMessageToSession(sessionID, payload) {
  return fetchJSON(`/session/${sessionID}/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function fetchAgents() {
  return fetchJSON('/agent');
}

export async function fetchProviders() {
  return fetchJSON('/provider');
}

export async function fetchConfigProviders() {
    return fetchJSON('/config/providers');
}

export function connectSSE(onMessage, onError) {
  if (state.eventSource) {
    state.eventSource.close();
    state.eventSource = null;
  }
  try {
    const es = new EventSource(`${state.config.baseURL}/event`);
    es.onmessage = onMessage;
    es.onerror = onError;
    state.eventSource = es;
    return es;
  } catch (e) {
    throw e;
  }
}
