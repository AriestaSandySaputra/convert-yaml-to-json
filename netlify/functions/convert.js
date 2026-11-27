import { parseConfig } from '../../src/parser.js';

const MAX_BYTES = 2 * 1024 * 1024;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });

// POST /api/convert  body: { text: string, options?: { typeCast?: boolean, duplicate?: 'first'|'last' } }
export default async (req) => {
  if (req.method !== 'POST') {
    return json({ error: 'Gunakan metode POST.' }, 405);
  }

  let payload;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BYTES) return json({ error: 'Input terlalu besar (maks 2 MB).' }, 413);
    payload = JSON.parse(raw || '{}');
  } catch {
    return json({ error: 'Body harus berupa JSON yang valid.' }, 400);
  }

  const { text, options } = payload;
  if (typeof text !== 'string') {
    return json({ error: 'Field "text" wajib berupa string.' }, 400);
  }

  try {
    return json(parseConfig(text, options));
  } catch (err) {
    return json({ error: err.message }, 500);
  }
};

export const config = { path: '/api/convert' };
