export async function fetchStatus() {
  const res = await fetch('/api/status');
  if (!res.ok) throw new Error('Failed to load ShopDesk status');
  return res.json();
}

export async function parseCommand(transcript, language) {
  const res = await fetch('/api/parse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, language }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Parse failed');
  return data;
}

export async function commitAction(action) {
  const res = await fetch('/api/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Commit failed');
  return data;
}

export async function uploadAudioForStt(file, language) {
  const form = new FormData();
  form.append('audio', file);
  form.append('language', language);
  const res = await fetch('/api/stt', { method: 'POST', body: form });
  return res.json();
}

export async function resetDemo() {
  const res = await fetch('/api/reset', { method: 'POST' });
  if (!res.ok) throw new Error('Reset failed');
  return res.json();
}

