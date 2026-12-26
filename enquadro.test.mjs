// node --test enquadro.test.mjs   (precisa de ffmpeg)
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspect, telegramMeta } from './enquadro.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'enqt-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const make = (size, extra = [], t = 4) => {
  const f = path.join(dir, `${Math.random()}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `testsrc2=s=${size}:r=30:d=${t}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', ...extra, f]);
  return fs.readFileSync(f);
};
const moovFirst = (b) => b.indexOf('moov') < b.indexOf('mdat');

test('1080x1920 passa, gera prévia e põe o moov no começo', async () => {
  const raw = make('1080x1920');
  assert.equal(moovFirst(raw), false);
  const r = await inspect(raw);
  assert.deepEqual(r.errors, []);
  assert.ok(r.sheet.length > 1000);
  assert.ok(moovFirst(r.buf));
});
test('arquivo que já está certo segue byte a byte igual', async () => {
  const raw = make('1080x1920', ['-movflags', '+faststart']);
  assert.equal((await inspect(raw)).buf, raw);
});
test('16:9, 720p comprimido e vídeo curto são barrados', async () => {
  assert.match((await inspect(make('1920x1080'))).errors[0], /proporção/);
  assert.match((await inspect(make('720x1280'))).errors[0], /resolução baixa/);
  assert.match((await inspect(make('1080x1920', [], 2))).errors[0], /duração/);
});
test('arquivo corrompido dá erro em vez de passar', () => assert.rejects(inspect(Buffer.from('nada'))));
test('telegramMeta devolve as medidas reais e miniatura vertical dentro do limite do Telegram', async () => {
  const { thumb, ...m } = await telegramMeta(make('1080x1920'));
  assert.deepEqual(m, { width: 1080, height: 1920, duration: 4 });
  const f = path.join(dir, 't.jpg'); fs.writeFileSync(f, thumb);
  assert.equal(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim(), '180,320');
  assert.ok(thumb.length < 200e3);
});
