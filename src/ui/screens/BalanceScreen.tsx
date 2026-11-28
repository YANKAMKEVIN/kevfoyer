import { useMemo, useState } from 'preact/hooks';
import type { Category, Member } from '../../domain/types';
import { addDays, fromISO } from '../../domain/dates';
import { inWindow, insight, loads, weeklyHistory, type MemberLoad } from '../../domain/balance';
import { CATEGORY_INFO } from '../../data/templates';
import { useStore } from '../store';
import { Segmented } from '../components/Segmented';
import { Avatar } from '../components/Avatar';
import { IconBrain } from '../components/icons';

const PERIODS = [
  { value: '7', label: '7 jours' },
  { value: '30', label: '30 jours' },
  { value: '90', label: '3 mois' },
] as const;

function StackBar({ members, values, label }: { members: readonly Member[]; values: (m: Member) => number; label: string }) {
  const total = members.reduce((n, m) => n + values(m), 0);
  return (
    <div class="stack" role="img" aria-label={`${label} : ${members.map((m) => `${m.name} ${total ? Math.round((values(m) / total) * 100) : 0} %`).join(', ')}`}>
      {total === 0 ? <i class="empty-bar" /> : members.map((m) => (values(m) > 0 ? <i key={m.id} class={`c${m.color}`} style={{ flex: values(m) }} /> : null))}
    </div>
  );
}

function WeeksChart({ members, weeks }: { members: readonly Member[]; weeks: ReturnType<typeof weeklyHistory> }) {
  const max = Math.max(4, ...weeks.map((w) => Object.values(w.points).reduce((a, b) => a + b, 0)));
  const W = 320;
  const H = 120;
  const bw = W / weeks.length;
  return (
    <svg class="weeks-chart" viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label="Points par semaine sur 8 semaines">
      {weeks.map((w, i) => {
        let y = H;
        return (
          <g key={w.weekOf}>
            {members.map((m) => {
              const h = ((w.points[m.id] ?? 0) / max) * (H - 6);
              y -= h;
              return h > 0 ? <rect key={m.id} x={i * bw + 6} y={y} width={bw - 12} height={Math.max(0, h - 1.5)} rx={3} class={`bar c${m.color}`} /> : null;
            })}
            <text x={i * bw + bw / 2} y={H + 14} text-anchor="middle" class="axis">
              {fromISO(w.weekOf).getDate()}/{fromISO(w.weekOf).getMonth() + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Équilibre : qui porte quoi, comparé à la part visée, charge mentale comprise. */
export function BalanceScreen() {
  const { state, today } = useStore();
  const [period, setPeriod] = useState<'7' | '30' | '90'>('30');
  const from = addDays(today, -(Number(period) - 1));
  const { members } = state;
  const ls = useMemo(() => loads(members, state.log, from, today), [members, state.log, from, today]);
  const byId = new Map<string, MemberLoad>(ls.map((l) => [l.memberId, l]));
  const weeks = useMemo(() => weeklyHistory(members, state.log, today, 8), [members, state.log, today]);
  const window = inWindow(state.log, from, today);
  const total = ls.reduce((n, l) => n + l.points, 0);
  const created = (m: Member) => state.tasks.filter((t) => t.createdBy === m.id).length;
  const favourite = (m: Member): Category | null => {
    const counts = new Map<Category, number>();
    for (const c of window) if (c.by === m.id) counts.set(c.category, (counts.get(c.category) ?? 0) + c.points);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };

  return (
    <>
      <header class="screen-head">
        <div>
          <p class="kicker">Équilibre</p>
          <h1>Qui fait quoi ?</h1>
        </div>
      </header>
      <Segmented label="Période" value={period} options={PERIODS} onChange={setPeriod} />

      <blockquote class="insight">{insight(members, ls)}</blockquote>

      <section class="card" aria-labelledby="h-parts">
        <h2 class="section-title tight" id="h-parts">
          Les parts <small>{total} points</small>
        </h2>
        <span class="stack-label">Réalisé</span>
        <StackBar members={members} values={(m) => byId.get(m.id)?.points ?? 0} label="Réalisé" />
        <span class="stack-label">Visé (selon les disponibilités)</span>
        <StackBar members={members} values={(m) => m.availability} label="Visé" />
        <ul class="member-loads">
          {members.map((m) => {
            const l = byId.get(m.id)!;
            const gap = Math.round((l.share - l.target) * 100);
            const fav = favourite(m);
            return (
              <li key={m.id}>
                <Avatar member={m} size="lg" />
                <div class="ml-text">
                  <b>{m.name}</b>
                  <span class="muted small">
                    {l.count} tâche{l.count > 1 ? 's' : ''} · {fav ? `${CATEGORY_INFO[fav].emoji} surtout ${CATEGORY_INFO[fav].label.toLowerCase()}` : 'pas encore de tâche'}
                  </span>
                </div>
                <div class="ml-num">
                  <b>{Math.round(l.share * 100)} %</b>
                  {total > 0 && <span class={`gap ${gap > 8 ? 'over' : gap < -8 ? 'under' : 'fair'}`}>{gap > 8 ? `+${gap} % / visé` : gap < -8 ? `−${-gap} % / visé` : 'juste part'}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section class="card mental" aria-labelledby="h-mental">
        <h2 class="section-title tight" id="h-mental">
          <span>
            <IconBrain class="inline-icon" /> Charge mentale
          </span>
          <small>qui y pense ?</small>
        </h2>
        <p class="muted small">Prévoir les menus, prendre les rendez-vous, penser aux échéances : le travail invisible, rendu visible.</p>
        <StackBar members={members} values={(m) => byId.get(m.id)?.mentalPoints ?? 0} label="Charge mentale" />
        <ul class="mental-list">
          {members.map((m) => (
            <li key={m.id}>
              <Avatar member={m} size="sm" />
              <span>{m.name}</span>
              <span class="muted small">
                {byId.get(m.id)?.mentalPoints ?? 0} pts anticipés · {created(m)} tâche{created(m) > 1 ? 's' : ''} créée{created(m) > 1 ? 's' : ''}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section class="card" aria-labelledby="h-histo">
        <h2 class="section-title tight" id="h-histo">
          8 dernières semaines
        </h2>
        <WeeksChart members={members} weeks={weeks} />
        <div class="legend">
          {members.map((m) => (
            <span key={m.id}>
              <i class={`c${m.color}`} />
              {m.name}
            </span>
          ))}
        </div>
      </section>
    </>
  );
}
