import { h, icon, fmtDate } from '../util.js';
import { BADGES } from '../engine.js';
import { S, getProgress } from '../store.js';
import { stamp } from '../ui.js';

const GROUPS = ['Milestones', 'Collections', 'Rare finds', 'Places', 'Kruger lore', 'Days in the bush'];
const opened = new Set(); // collapsed to start with; remembered for the session

export function BadgesScreen() {
  const prog = getProgress();
  const root = h('div');
  const earned = BADGES.filter((b) => prog.get(b.id).done).length;
  root.append(h('h1', null, 'Stamps'), h('p', { class: 'sub' }, `${earned} of ${BADGES.length} earned`));
  for (const g of GROUPS) {
    const all = BADGES.filter((b) => b.group === g);
    const items = [...all.filter((b) => prog.get(b.id).done), ...all.filter((b) => !prog.get(b.id).done)];
    const body = h('div', { hidden: !opened.has(g) });
    const arrow = h('span', null, `${items.filter((b) => prog.get(b.id).done).length} / ${items.length} `, icon(opened.has(g) ? 'chevron' : 'chevronr'));
    const head = h('button', { class: 'gh', 'aria-expanded': opened.has(g) ? 'true' : 'false', onclick: () => {
      if (opened.has(g)) opened.delete(g); else opened.add(g);
      body.hidden = !opened.has(g); head.setAttribute('aria-expanded', opened.has(g)); arrow.replaceChildren(`${items.filter((b) => prog.get(b.id).done).length} / ${items.length} `, icon(opened.has(g) ? 'chevron' : 'chevronr'));
    } }, g, arrow);
    for (const b of items) {
      const p = prog.get(b.id);
      body.append(h('div', { class: 'brow' }, stamp(b.id, p.done),
        h('div', { style: { flex: 1, minWidth: 0 } }, h('div', { class: 'sname' }, b.name), h('p', null, b.description),
          p.done ? h('div', { class: 'accent', style: { fontSize: '.86rem', fontWeight: 600 } }, S.earned[b.id] ? 'Earned ' + fmtDate(S.earned[b.id]) : 'Earned')
            : [h('div', { class: 'bar' }, h('i', { style: { width: (100 * p.current / p.target) + '%' } })), h('div', { class: 'muted', style: { fontSize: '.84rem', textAlign: 'right' } }, `${p.current} / ${p.target}`)])));
    }
    root.append(head, body);
  }
  return root;
}
