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

/** Marca do repositório editada pelo site: copia logo e outros arquivos de brands/<id> para DATA,
 *  senão a cópia em DATA (que passa a valer) fica sem logo. Rodar após gravar o brand.json em DATA. */
export function syncBrandAssets(brand) {
  const repo = path.resolve('brands', brand), dir = brandWriteDir(brand);
  if (!fs.existsSync(repo) || path.resolve(repo) === path.resolve(dir)) return;
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(repo)) if (f !== 'brand.json' && !fs.existsSync(path.join(dir, f))) fs.cpSync(path.join(repo, f), path.join(dir, f), { recursive: true });
}
