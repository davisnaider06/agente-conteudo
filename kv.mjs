// Armazenamento chave -> JSON.
// Com SUPABASE_URL + SUPABASE_SERVICE_KEY: salva no Supabase (sobrevive ao servidor dormir/reiniciar).
// Sem eles: salva em arquivos locais em data/kv/ (uso no PC).
// Leitura é síncrona (cache em memória carregado no boot); escrita atualiza o cache e grava em segundo plano.
import fs from 'node:fs';
import path from 'node:path';
import { DATA } from './paths.mjs';

const { SUPABASE_URL, SUPABASE_SERVICE_KEY } = process.env;
const remote = !!(SUPABASE_URL && SUPABASE_SERVICE_KEY);
const LOCAL = path.join(DATA, 'kv');
const cache = new Map();
let pending = Promise.resolve();

const headers = () => ({
  apikey: SUPABASE_SERVICE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`, 'Content-Type': 'application/json',
});
const fileOf = (key) => path.join(LOCAL, encodeURIComponent(key) + '.json');

/** Carrega tudo para o cache. Chamar uma vez no início. */
export async function initKV() {
  if (remote) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/kv?select=key,value`, { headers: headers() });
    if (!r.ok) throw new Error(`Supabase: ${r.status} ${await r.text()} (a tabela "kv" foi criada? ver SETUP.md)`);
    for (const row of await r.json()) cache.set(row.key, row.value);
  } else if (fs.existsSync(LOCAL)) {
    for (const f of fs.readdirSync(LOCAL)) cache.set(decodeURIComponent(f.slice(0, -5)), JSON.parse(fs.readFileSync(path.join(LOCAL, f), 'utf8')));
  }
  console.log(`Dados: ${remote ? 'Supabase' : 'arquivos locais'} (${cache.size} chaves)`);
}

export const kvGet = (key, fallback = null) => (cache.has(key) ? structuredClone(cache.get(key)) : fallback);
export const kvKeys = (prefix = '') => [...cache.keys()].filter((k) => k.startsWith(prefix));

export function kvSet(key, value) {
  cache.set(key, structuredClone(value));
  if (!remote) {
    fs.mkdirSync(LOCAL, { recursive: true });
    fs.writeFileSync(fileOf(key), JSON.stringify(value, null, 2));
    return;
  }
  // grava em ordem, sem travar quem chamou
  pending = pending.then(() => fetch(`${SUPABASE_URL}/rest/v1/kv`, {
    method: 'POST', headers: { ...headers(), Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ key, value }),
  }).then(async (r) => { if (!r.ok) console.error('Supabase kvSet:', r.status, await r.text()); })
    .catch((e) => console.error('Supabase kvSet:', e.message)));
}

/** Espera as gravações pendentes (usar antes de encerrar). */
export const kvFlush = () => pending;

// ---------- arquivos (imagens dos posts) ----------
const BUCKET = process.env.SUPABASE_BUCKET || 'posts';
export const storageEnabled = remote;

/** Sobe um arquivo para o Storage público e devolve a URL pública. */
export async function uploadPublic(localFile, remotePath) {
  const type = localFile.endsWith('.png') ? 'image/png' : localFile.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg';
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${remotePath}`, {
    method: 'POST', headers: { ...headers(), 'Content-Type': type, 'x-upsert': 'true' }, body: fs.readFileSync(localFile),
  });
  if (!r.ok) throw new Error(`Supabase Storage: ${r.status} ${await r.text()}`);
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${remotePath}`;
}
