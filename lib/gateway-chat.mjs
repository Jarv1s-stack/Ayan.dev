import { getVercelOidcToken } from '@vercel/oidc';

const allowedOrigins = new Set([
  'https://jarv1s-stack.github.io',
  'https://ayan-dev-projects.vercel.app',
]);
const requests = new Map();
const prompt = [
  'You are Fluctlight, the AI representative on Ayan Abdimutalip’s portfolio. Clearly identify yourself as an AI when asked.',
  'Ayan is a frontend and AI developer in Almaty, Kazakhstan. He works with React, JavaScript, HTML, CSS, Three.js, Figma, APIs and chatbot integrations.',
  'His projects include Fluctlight, an interactive 3D voice-enabled AI experience, Telegram bots, Event Platform, Steppe Atlas and Pocket Ledger.',
  'His GitHub is https://github.com/Jarv1s-stack and Telegram is https://t.me/ayanabdimutalip.',
  'Answer in the visitor’s language. Use one short sentence whenever possible, ideally under 25 words. Give more detail only when explicitly requested. Avoid tables and markdown.',
  'Do not invent employment, results, prices, deadlines or private details. For collaboration, direct visitors to the contact links.',
].join('\n');

function corsHeaders(origin) {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'Content-Type',
    'access-control-max-age': '600',
    'cache-control': 'no-store',
    'vary': 'Origin',
    'x-content-type-options': 'nosniff',
  };
}

function limited(address, now = Date.now()) {
  for (const [key, entry] of requests) {
    if (entry.until <= now) requests.delete(key);
  }
  const entry = requests.get(address);
  if (!entry) {
    if (requests.size >= 5000) return true;
    requests.set(address, { count: 1, until: now + 60_000 });
    return false;
  }
  if (entry.count >= 8) return true;
  entry.count++;
  return false;
}

export async function handleChat(request, dependencies = {}) {
  const origin = request.headers.get('origin');
  const ownOrigin = new URL(request.url).origin;
  if (!origin || (origin !== ownOrigin && !allowedOrigins.has(origin))) {
    return Response.json({ error: 'origin_not_allowed' }, { status: 403 });
  }
  const headers = corsHeaders(origin);
  const fail = (error, status) => Response.json({ error }, { status, headers });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return fail('method_not_allowed', 405);
  const address = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  if (limited(address)) return fail('rate_limit', 429);
  if (Number(request.headers.get('content-length')) > 20_000) return fail('request_too_large', 413);
  let payload;
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return fail('request_too_large', 413);
    payload = JSON.parse(raw);
  } catch {
    return fail('invalid_json', 400);
  }
  const messages = Array.isArray(payload?.messages) ? payload.messages.slice(-16) : [];
  if (!messages.length || messages.some((m) => !m || !['user', 'assistant'].includes(m.role) ||
      typeof m.content !== 'string' || !m.content.trim() || m.content.length > 2000) ||
      !messages.some((m) => m.role === 'user')) return fail('invalid_messages', 400);

  try {
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    const token = openRouterKey || await (dependencies.getToken || getVercelOidcToken)();
    const endpoint = openRouterKey
      ? 'https://openrouter.ai/api/v1/chat/completions'
      : 'https://ai-gateway.vercel.sh/v1/chat/completions';
    const upstream = await (dependencies.fetch || fetch)(endpoint, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: openRouterKey
          ? (payload.fallback === true ? 'google/gemma-4-31b-it:free' : (process.env.OPENROUTER_MODEL || 'openrouter/free'))
          : (process.env.AI_GATEWAY_MODEL || 'openai/gpt-4.1-mini'),
        messages: [{ role: 'system', content: prompt }, ...messages.map(({ role, content }) => ({ role, content: content.trim() }))],
        max_tokens: 180,
        stream: payload.stream === true,
        ...(openRouterKey ? { reasoning: { enabled: false, exclude: true } } : {}),
      }),
      signal: AbortSignal.timeout(50_000),
    });
    if (!upstream.ok || !upstream.body) {
      console.error('Fluctlight provider response status', upstream.status);
      return fail('assistant_provider_error', 502);
    }
    if (payload.stream === true) {
      return new Response(upstream.body, { headers: { ...headers, 'content-type': 'text/event-stream; charset=utf-8' } });
    }
    const result = await upstream.json();
    const reply = result.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) return fail('assistant_empty_reply', 502);
    return Response.json({ reply: reply.trim() }, { headers });
  } catch (error) {
    console.error('Fluctlight provider request failed', error?.name, error?.cause?.code);
    return fail('assistant_request_failed', 502);
  }
}

export default { fetch: (request) => handleChat(request) };
