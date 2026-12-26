// node --test instagram.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchRetry, publishReel } from './instagram.mjs';

const real = globalThis.fetch, wait = globalThis.setTimeout;
test.beforeEach(() => { globalThis.setTimeout = (f) => wait(f, 0); });
test.afterEach(() => { globalThis.fetch = real; globalThis.setTimeout = wait; });
const netErr = (code, syscall) => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error(), { code, syscall }) });
const json = (o) => ({ json: async () => o });
const args = { igUserId: '1', token: 'IGx', videoUrl: 'http://x/v.mp4', caption: 'c' };

/** Instagram falso: fail(etapa, nº da chamada) devolve um erro para lançar */
function fake(fail) {
  const n = {};
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url), step = u.includes('media_publish') ? 'publish' : o.method === 'POST' ? 'create' : u.includes('permalink') ? 'link' : 'status';
    n[step] = (n[step] ?? 0) + 1;
    const e = fail(step, n[step]); if (e) throw e;
    return json({ create: { id: 'c' }, status: { status_code: 'FINISHED' }, publish: { id: 'm' }, link: { permalink: 'https://ig/p' } }[step]);
  };
  return n;
}

test('caso de 26/12: rede cai ao consultar o processamento e o reel é postado uma vez', async () => {
  const n = fake((s, i) => s === 'status' && i === 1 && netErr('ETIMEDOUT'));
  assert.equal(await publishReel(args), 'https://ig/p');
  assert.deepEqual(n, { create: 1, status: 2, publish: 1, link: 1 });
});
test('publicar repete só se a conexão nem abriu', async () => {
  let n = fake((s, i) => s === 'publish' && i === 1 && netErr('ETIMEDOUT'));
  await publishReel(args); assert.equal(n.publish, 2);
  n = fake((s) => s === 'publish' && netErr('ECONNRESET', 'read'));
  await assert.rejects(publishReel(args)); assert.equal(n.publish, 1);
});
test('já publicado, mas sem link: não vira falha', async () => {
  fake((s) => s === 'link' && netErr('ECONNRESET'));
  assert.match(await publishReel(args), /publicado/);
});
test('desiste depois de 4 tentativas', async () => {
  const n = fake(() => netErr('ETIMEDOUT'));
  await assert.rejects(fetchRetry('http://x/')); assert.equal(n.status, 4);
});
