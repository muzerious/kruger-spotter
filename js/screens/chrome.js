import { h, icon } from '../util.js';
/** The top bar on pages opened from a tab. Back goes to the previous page, or to Home if this was the first page opened. */
export function appBar(title, right) {
  return h('div', { class: 'appbar' },
    h('button', { class: 'iconbtn', 'aria-label': 'Back', onclick: () => { if (history.length > 1) history.back(); else location.hash = '#/home'; } }, icon('back')),
    h('h3', null, title), right || null);
}
