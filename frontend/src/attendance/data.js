import { useState, useEffect } from 'react';
import client from '../api/client';
export * from '../../../backend/attendance/engine.mjs';
export const dateText = (d) =>
  d
    ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '—';
export const rate = (v) => (v == null ? '—' : v + '%');
export async function api(action, params) {
  try {
    return (
      await client.post('/attendance/' + action, params, action === 'report' ? { responseType: 'blob' } : {})
    ).data;
  } catch (e) {
    if (e.response?.data instanceof Blob) {
      const detail = await e.response.data.text();
      let message;
      try {
        message = JSON.parse(detail).error;
      } catch {
        message = 'Report unavailable. Check your period and filters.';
      }
      throw Error(message);
    }
    throw Error(e.response?.data?.error || e.message || 'Please retry.');
  }
}
export function useLoad(action, params, revision = 0) {
  const key = JSON.stringify(params);
  const [result, set] = useState({});
  const id = action + key + revision;
  useEffect(() => {
    if (!action) return;
    let live = true;
    const timer = setTimeout(
      () =>
        api(action, JSON.parse(key))
          .then((data) => live && set({ data, id }))
          .catch((e) => live && set({ error: e.message, id })),
      action === 'summary' ? 220 : 0,
    );
    return () => {
      clearTimeout(timer);
      live = false;
    };
  }, [id, key, action]);
  return result.id === id ? result : {};
}
