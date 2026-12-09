// Armazenamento chave -> JSON e arquivos (imagens dos posts).
// Com DATABASE_URL (Neon/Postgres): tudo no banco, sobrevive ao servidor dormir/reiniciar.
// Sem ele: arquivos locais em data/kv/ (uso no PC).
// Leitura de chave é síncrona (cache em memória carregado no boot); escrita atualiza o cache e grava em segundo plano.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { DATA } from './paths.mjs';

const { DATABASE_URL, PUBLIC_URL } = process.env;
const remote = !!DATABASE_URL;
const pool = remote ? new pg.Pool({ connectionString: DATABASE_URL, max: Number(process.env.PG_POOL_MAX || 3), ssl: /localhost|127\.0\.0\.1/.test(DATABASE_URL) ? false : { rejectUnauthorized: false } }) : null;
const LOCAL = path.join(DATA, 'kv');
const cache = new Map();
let pending = Promise.resolve();

const fileOf = (key) => path.join(LOCAL, encodeURIComponent(key) + '.json');

/** Cria as tabelas (se preciso) e carrega tudo para o cache. Chamar uma vez no início. */
export async function initKV() {
  if (remote) {
    await pool.query(`create table if not exists kv (key text primary key, value jsonb not null, updated_at timestamptz default now());
      create table if not exists files (path text primary key, type text not null, data bytea not null, created_at timestamptz default now());`);
    const { rows } = await pool.query('select key, value from kv');
    for (const r of rows) cache.set(r.key, r.value);
  } else if (fs.existsSync(LOCAL)) {
    for (const f of fs.readdirSync(LOCAL)) cache.set(decodeURIComponent(f.slice(0, -5)), JSON.parse(fs.readFileSync(path.join(LOCAL, f), 'utf8')));
  }
  console.log(`Dados: ${remote ? 'Postgres (Neon)' : 'arquivos locais'} (${cache.size} chaves)`);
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
  pending = pending.then(() => pool.query(
    'insert into kv (key, value, updated_at) values ($1, $2, now()) on conflict (key) do update set value = excluded.value, updated_at = now()',
    [key, JSON.stringify(value)],
  )).catch((e) => console.error('kvSet:', e.message));
}

/** Espera as gravações pendentes (usar antes de encerrar). */
export const kvFlush = async () => { await pending; if (pool) await pool.end(); };

// ---------- arquivos (imagens dos posts) ----------
// O Instagram baixa de <PUBLIC_URL>/f/<caminho>; o servidor lê do banco, então funciona mesmo depois de dormir.
export const storageEnabled = remote && /^https:/.test(PUBLIC_URL || '');

/** Guarda um arquivo no banco e devolve a URL pública. */
export async function uploadPublic(localFile, remotePath) {
  const type = localFile.endsWith('.png') ? 'image/png' : localFile.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg';
  await pool.query(
    'insert into files (path, type, data) values ($1, $2, $3) on conflict (path) do update set type = excluded.type, data = excluded.data',
    [remotePath, type, fs.readFileSync(localFile)],
  );
  return `${PUBLIC_URL}/f/${remotePath}`;
}

/** Guarda um conteúdo em memória (ex.: MP4 recebido do render) e devolve a URL pública. Sem banco, grava em OUT. */
export async function uploadBuffer(buf, remotePath, type) {
  if (!remote) {
    const { OUT } = await import('./paths.mjs');
    const f = path.join(OUT, remotePath);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, buf);
    return `${PUBLIC_URL}/out/${remotePath}`;
  }
  await pool.query(
    'insert into files (path, type, data) values ($1, $2, $3) on conflict (path) do update set type = excluded.type, data = excluded.data',
    [remotePath, type, buf],
  );
  return `${PUBLIC_URL}/f/${remotePath}`;
}

/** Lê um arquivo do banco (para a rota /f/). */
export async function readFile(remotePath) {
  if (!remote) return null;
  const { rows } = await pool.query('select type, data from files where path = $1', [remotePath]);
  return rows[0] ?? null;
}

/** Apaga os arquivos de um post já publicado (economiza espaço no plano grátis). */
export async function deleteFiles(prefix) {
  if (remote) await pool.query('delete from files where path like $1', [prefix.replace(/[%_]/g, '\\$&') + '%']);
}
