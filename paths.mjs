// Caminhos centralizados. No servidor, tudo que muda (marcas cadastradas, imagens, roteiros)
// fica em DATA_DIR, que é o disco persistente do Render.
import fs from 'node:fs';
import path from 'node:path';

export const DATA = path.resolve(process.env.DATA_DIR || 'data');
export const OUT = path.resolve(process.env.OUT_DIR || 'out');
export const CONTENT = path.resolve(process.env.CONTENT_DIR || 'content');

/** Marca cadastrada pelo site (data/brands) tem prioridade sobre as do repositório (brands/). */
export function brandDir(brand) {
  const user = path.join(DATA, 'brands', brand);
  return fs.existsSync(path.join(user, 'brand.json')) ? user : path.resolve('brands', brand);
}
export const brandWriteDir = (brand) => path.join(DATA, 'brands', brand);
export const hasBrand = (brand) => fs.existsSync(path.join(brandDir(brand), 'brand.json'));
