import { NextResponse } from 'next/server';

// Reports whether the FACEIT Data API is reachable from production, without exposing the key.
// unconfigured: no FACEIT_API_KEY; unauthorized: key rejected (401/403 JSON);
// challenged: FACEIT's edge returned a browser challenge page instead of JSON.
export async function GET() {
  const key = process.env.FACEIT_API_KEY?.trim();
  if (!key) return NextResponse.json({ state: 'unconfigured' }, { headers: { 'Cache-Control': 'no-store' } });
  try {
    const response = await fetch('https://open.faceit.com/data/v4/players?nickname=donk666', { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    const type = response.headers.get('content-type') || '';
    const challenged = !type.includes('json') && (response.status === 403 || response.status === 503);
    const state = response.ok ? 'ok' : challenged ? 'challenged' : response.status === 401 || response.status === 403 ? 'unauthorized' : 'error';
    return NextResponse.json({ state, status: response.status }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ state: 'unreachable' }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
