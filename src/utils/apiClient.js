// Frontend API client for CareCycle authentication, cloud sync, backup, and Web Push

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function registerAccount({ email, password, name }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { email, password, name },
  });
}

export function loginAccount({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function fetchCloudState(token) {
  return apiRequest('/api/sync', { method: 'GET', token });
}

export function saveCloudState(token, payload) {
  return apiRequest('/api/sync', {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function fetchVapidPublicKey() {
  return apiRequest('/api/push/vapid-public-key', { method: 'GET' });
}

export function subscribeDeviceForPush(token, subscription, timezoneOffsetMinutes) {
  return apiRequest('/api/push/subscribe', {
    method: 'POST',
    token,
    body: { subscription, timezoneOffsetMinutes },
  });
}

export function sendTestBackgroundPush(token) {
  return apiRequest('/api/push/test', {
    method: 'POST',
    token,
  });
}

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replaceAll('-', '+').replaceAll('_', '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

