// Agenda de postagem por plano do cliente. Horários em Brasília (UTC-3, sem horário de verão desde 2019).
const BRT = -3 * 3600e3;
export const PLANS = {
  diario: { label: '1 por dia', days: [0, 1, 2, 3, 4, 5, 6] },
  '3x': { label: '3 por semana (seg, qua, sex)', days: [1, 3, 5] },
  semanal: { label: '1 por semana (terça)', days: [2] },
  hoje: { label: 'horários avulsos de hoje', days: [] }, // plan.slots = [ms, ...] (teste)
};
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Próximo horário do plano estritamente depois de afterMs (ms UTC). */
export function nextSlot(plan, afterMs) {
  if (plan.slots?.length) return plan.slots.find((s) => s > afterMs) ?? null;
  const p = PLANS[plan.freq];
  if (!p) return null;
  const [h, m] = String(plan.time || '12:00').split(':').map(Number);
  const local = new Date(afterMs + BRT);
  for (let d = 0; d <= 14; d++) {
    const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d));
    if (!p.days.includes(day.getUTCDay())) continue;
    const slot = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m || 0) - BRT;
    if (slot > afterMs) return slot;
  }
  return null;
}

/** "qua 10/12 às 12:00" */
export function fmtSlot(ms) {
  const d = new Date(ms + BRT);
  const p = (n) => String(n).padStart(2, '0');
  return `${WD[d.getUTCDay()]} ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} às ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export const parseTime = (s) => (/^([01]?\d|2[0-3])(:[0-5]\d)?h?$/i.test(s || '') ? (() => { const [h, m = '00'] = s.replace(/h$/i, '').split(':'); return `${h.padStart(2, '0')}:${m}`; })() : null);

export const STYLES = ['historia', 'mascote', 'tech', 'creme', 'motion'];
/** Estilo do post no horário slot quando o plano alterna estilos (plan.styles). Fixo por dia: 3x + [historia, tech, mascote] = seg história, qua motion, sex mascote. */
export function styleForSlot(plan, slot) {
  const st = plan?.styles, p = PLANS[plan?.freq];
  if (!st?.length || !p) return null;
  if (plan.slots?.length) return st[Math.max(plan.slots.indexOf(slot), 0) % st.length];
  const n = Math.floor((slot + BRT) / 86400e3); // dias desde 1/1/1970 (quinta)
  const week = Math.floor((n + 4) / 7), pos = p.days.indexOf(new Date(slot + BRT).getUTCDay());
  return st[(week * p.days.length + Math.max(pos, 0)) % st.length];
}

/** "HH:MM" de hoje (Brasília) em ms UTC. */
export function todayAt(time, now = Date.now()) {
  const [h, m] = time.split(':').map(Number);
  const d = new Date(now + BRT);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m) - BRT;
}
