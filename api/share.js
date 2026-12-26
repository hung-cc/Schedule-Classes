import { put, get } from '@vercel/blob';
import { randomInt } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
const MAX = 100000;

function valid(kind, data) {
  if (kind === 'tt') return data && typeof data.code === 'string' && data.code.startsWith('TT1.') && data.code.length < MAX;
  if (kind === 'grad') return data && Array.isArray(data.done) && data.done.length <= 400;
  return false;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') body = JSON.parse(body);
      const kind = body && body.kind;
      if (!valid(kind, body.data)) return res.status(400).json({ error: 'bad request' });
      const json = JSON.stringify({ kind, data: body.data, t: Date.now() });
      if (json.length > MAX) return res.status(413).json({ error: 'too large' });
      for (let i = 0; i < 5; i++) {
        const code = makeCode();
        try {
          await put(`share/${code}.json`, json, { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false });
          return res.status(200).json({ code });
        } catch (e) {
          if (!/exist/i.test(String(e && e.message))) throw e;
        }
      }
      return res.status(503).json({ error: 'try again' });
    }
    if (req.method === 'GET') {
      const code = String(req.query.c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) return res.status(400).json({ error: 'bad code' });
      const r = await get(`share/${code}.json`, { access: 'private', useCache: false });
      if (!r) return res.status(404).json({ error: 'not found' });
      const text = await new Response(r.stream).text();
      res.setHeader('Content-Type', 'application/json');
      return res.status(200).send(text);
    }
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(500).json({ error: 'server' });
  }
}
