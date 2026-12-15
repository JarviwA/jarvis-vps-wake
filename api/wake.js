export default async function handler(req, res) {
  const machine = String(req.query.machine || '').trim();
  const key = String(req.query.key || req.headers['x-api-key'] || '').trim();
  if (!machine || !key) {
    return res.status(400).json({ ok: false, error: 'machine and key query params required' });
  }
  const base = `https://api.instabox.sh/v1/machines/${encodeURIComponent(machine)}`;
  const headers = { 'X-API-Key': key, 'Content-Type': 'application/json' };
  try {
    const infoRes = await fetch(base, { headers, signal: AbortSignal.timeout(10000) });
    const info = await infoRes.json().catch(() => ({}));
    if (info.state !== 'running') {
      const startRes = await fetch(`${base}/start`, {
        method: 'POST',
        headers: { ...headers, 'Idempotency-Key': `wake-${Date.now()}` },
        signal: AbortSignal.timeout(10000),
      });
      const startData = await startRes.json().catch(() => ({}));
      return res.status(200).json({ ok: startRes.ok, machine, prevState: info.state || 'unknown', action: 'start', status: startRes.status, detail: startData });
    }
    const pingRes = await fetch(`${base}/exec`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ cmd: 'echo keepalive' }),
      signal: AbortSignal.timeout(10000),
    });
    return res.status(200).json({ ok: pingRes.ok, machine, prevState: 'running', action: 'keepalive' });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
}
