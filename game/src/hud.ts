// The words on screen: a bar for each side, the timer, and the messages in the middle.
import type { Side } from './game/board';

export const NAMES = ['Blue', 'Red'] as const;

/**
 * The last number is cannons to place, or cannons ready to fire. While rebuilding, `next` is the shape
 * of the next piece and is drawn in its place. Danger: about to lose, with no castle walled in.
 */
export interface SideInfo { castles: number; placed: number; last: number; lastName: string; next: readonly (readonly [number, number])[] | null; danger: boolean }
export interface Message { title: string; lines: string[]; sides?: [string, string]; note?: string; pads?: string[] }

const $ = (id: string): HTMLElement => document.getElementById(id)!;
/** Changes the page only when the text is new. */
function text(el: Element, value: string): void { if (el.textContent !== value) el.textContent = value; }

export class Hud {
  private shown = '';

  sides(info: [SideInfo, SideInfo]): void {
    info.forEach((s, side) => {
      const box = $(`side${side}`);
      text(box.querySelector('.castles')!, String(s.castles));
      text(box.querySelector('.cannons')!, String(s.placed));
      text(box.querySelector('.left')!, s.next ? '' : String(s.last));
      box.classList.toggle('danger', s.danger);
      const shape = box.querySelector('.shape')!, path = (s.next ?? []).map(([x, y]) => `M${x + 1.05} ${y + 1.05}h.9v.9h-.9z`).join('');
      if (shape.getAttribute('d') !== path) shape.setAttribute('d', path);
      shape.parentElement!.toggleAttribute('hidden', !s.next);
      text(box.querySelector('.name')!, s.lastName);
    });
  }

  timer(seconds: number, label: string, round: string, urgent: boolean): void {
    text($('round'), round);
    text($('time'), String(Math.ceil(seconds)));
    text($('phase'), label);
    $('clock').classList.toggle('urgent', urgent);
  }

  /** A line under the top bar that says what to do now. Loud makes it big, for the start of a battle. */
  banner(words: string, loud: boolean): void {
    $('banner').hidden = !words;
    text($('banner'), words);
    $('banner').classList.toggle('loud', loud);
  }

  message(m: Message | null): void {
    const now = JSON.stringify(m);
    if (now === this.shown) return;
    this.shown = now;
    const box = $('message');
    box.hidden = !m;
    if (!m) return;
    const parts: HTMLElement[] = [];
    const make = (tag: string, words: string, cls = ''): HTMLElement => {
      const el = document.createElement(tag);
      el.textContent = words; // never HTML: controller names come from outside
      el.className = cls;
      return el;
    };
    parts.push(make('h1', m.title));
    if (m.sides) {
      const row = make('div', '', 'seats');
      m.sides.forEach((words, side) => {
        const seat = make('div', '', `seat s${side as Side}`);
        seat.append(make('b', NAMES[side as Side]), make('span', words));
        row.append(seat);
      });
      parts.push(row);
    }
    for (const line of m.lines) parts.push(make('p', line));
    if (m.pads?.length) {
      const list = make('div', '', 'pads');
      list.append(...m.pads.map(words => make('div', words)));
      parts.push(list);
    }
    if (m.note) parts.push(make('p', m.note, 'note'));
    box.replaceChildren(...parts);
  }
}
