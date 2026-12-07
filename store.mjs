// Clientes cadastrados pelo site de convite. Ficam no kv (Supabase ou data/kv), com os tokens, fora do git.
// Os clientes "fixos" continuam em clients.json + .env.
import crypto from 'node:crypto';
import { kvGet, kvSet } from './kv.mjs';

export const loadTenants = () => kvGet('tenants', []);
const saveTenants = (list) => kvSet('tenants', list);

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'cliente';

/** Cria um cliente novo com código de convite. */
export function createTenant(name, existingIds) {
  const list = loadTenants();
  let id = slug(name), n = 2;
  while (existingIds.includes(id) || list.some((t) => t.id === id)) id = `${slug(name)}-${n++}`;
  const t = {
    id, name, brand: id, invite: crypto.randomBytes(9).toString('base64url'),
    telegram_chat_ids: [], ig_user_id: '', ig_username: '', ig_token: '', ig_token_expires: 0,
    auto_daily: false, auto_hour: 9, created: new Date().toISOString(),
  };
  list.push(t); saveTenants(list);
  return t;
}

export const tenantByInvite = (code) => loadTenants().find((t) => t.invite === code);

export function updateTenant(id, patch) {
  const list = loadTenants();
  const t = list.find((x) => x.id === id);
  if (!t) return null;
  Object.assign(t, patch); saveTenants(list);
  return t;
}
