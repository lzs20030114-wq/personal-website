/**
 * 案例页「规则的在线演示」（RulesLive，实验 2-14）右边那份清单的数据与字（2026-12-07），纯函数、零 DOM。
 * 仿真、理由与命中都是站上那一份（cohabit / cohabit-reasons），这里只管：
 *   把命中归到正文写到的七种情形（五种人猫关系 + 桌面 + 约束）；
 *   每种情形最近一次的三句话（感知 · 理解 · 干预），用词与正文一致，中英两份；
 *   什么时候换下一条：新出现的先排队，少见的先出，已经过去的不补。
 * 与实验室读数有意不同的三处：
 *   还收着的单元没有布带可收，不算路过；
 *   猫踏上引导给它的下一台，归在引导里，不另算换位；
 *   猫停到座位前方以前都是落座，停下以后才是相遇（正文「相遇的维持」）。
 */
import { COHABIT, type CohabitSim } from '../../space/cohabit';
import { ruleReadout } from '../../space/cohabit-reasons';
import type { ReadoutLabels } from '../../space/cohabit-readout';
import { tableTopFor } from '../../space/cohabit-solid';

export type RulesLang = 'zh' | 'en';
export type RulesRow = 'pass' | 'stand' | 'seat' | 'met' | 'move' | 'table' | 'limit';
export const RULES_ROWS: readonly RulesRow[] = ['pass', 'stand', 'seat', 'met', 'move', 'table', 'limit'];

export const RULES_NAMES: Record<RulesRow, { zh: string; en: string }> = {
  pass: { zh: '路过', en: 'Passing by' },
  stand: { zh: '站立注视', en: 'Standing and watching' },
  seat: { zh: '落座', en: 'Taking a seat' },
  met: { zh: '相遇', en: 'Encounter' },
  move: { zh: '换位', en: 'Change of place' },
  table: { zh: '桌面', en: 'Tabletop' },
  limit: { zh: '约束', en: 'Constraint' },
};

export interface RulesHit {
  row: RulesRow;
  people: number[];
  cats: number[];
  /** 正在动作（或被拦下）的单元 */
  units: number[];
  /** 约束是哪一条 */
  why?: 'overHead' | 'press' | 'r5';
}

/** 此刻成立的每一条，归到正文的七种情形 */
export function rulesHits(sim: CohabitSim): RulesHit[] {
  const B = COHABIT.FACES.BANDS;
  const led = new Map<number, Set<number>>();
  for (const g of sim.guides) led.set(g.cat, new Set([...(led.get(g.cat) ?? []), ...g.path]));
  const out: RulesHit[] = [];
  for (const h of ruleReadout(sim)) {
    if (h.row === 'pass') {
      const bands = (h.bands ?? []).filter((b) => sim.act.degree[(b / B) | 0] > 0.5 && sim.bandOpen[b] > 0.1);
      if (bands.length) out.push({ row: 'pass', people: h.people, cats: [], units: [...new Set(bands.map((b) => (b / B) | 0))] });
    } else if (h.row === 'stand' || h.row === 'met' || h.row === 'table') out.push({ row: h.row, people: h.people, cats: h.cats, units: h.units });
    else if (h.row === 'seatFar') out.push({ row: 'seat', people: h.people, cats: h.cats, units: h.units.slice(0, 1) });
    else if (h.row === 'catMove') {
      if (!led.get(h.cats[0])?.has(h.units[0])) out.push({ row: 'move', people: [], cats: h.cats, units: h.units });
    } else if (h.row === 'overHead' || h.row === 'press' || h.row === 'r5') out.push({ row: 'limit', people: h.people, cats: [...new Set(h.cats)], units: h.units, why: h.row });
  }
  return out;
}

export interface RulesEntry {
  row: RulesRow;
  /** 换一次内容加一 */
  id: number;
  t: number;
  hit: RulesHit;
  see: string;
  act: string;
}

/** 一条写成两句：单元感知到什么 · 做了什么（中间「理解」那一格就是情形的名字） */
export function rulesSay(h: RulesHit, sim: CohabitSim, labels: ReadoutLabels, lang: RulesLang): { see: string; act: string } {
  const zh = lang === 'zh';
  const P = h.people.length ? labels.person(h.people[0], lang) : zh ? '有人' : 'someone';
  const C = h.cats.length ? labels.cat(h.cats[0], lang) : zh ? '猫' : 'a cat';
  const s = (a: string, b: string, c: string, d: string) => (zh ? { see: a, act: b } : { see: c, act: d });
  switch (h.row) {
    case 'pass':
      return s(`${P} 在走，路线经过落下的单元`, '只收起挡路的几条布带', `${P} is walking and the route crosses a lowered unit`, 'Only the few bands in the way are drawn up');
    case 'stand':
      return s(`${P} 站着，看着${C} 满 3 秒`, '与猫相邻、离访客更近的一台落下', `${P} has stood looking at ${C} for 3 seconds`, 'The unit next to the cat and nearer to the visitor comes down');
    case 'seat': {
      const c = sim.cats.find((q) => q.id === h.cats[0]);
      const g = sim.guides.find((q) => q.kind === 'sit' && q.person === h.people[0]);
      const last = !!g && g.path[g.path.length - 1] === h.units[0];
      const act = last ? ['座位前方的一台落下', 'The unit in front of the seat comes down'] : c?.unit ? [`${C} 的下一台落下`, `${C}’s next unit comes down`] : [`${C} 身边的一台落下`, `The unit beside ${C} comes down`];
      return s(`${P} 坐着，座位前方的单元上还没有猫`, act[0], `${P} is seated and no cat is on the unit in front of the seat`, act[1]);
    }
    case 'met':
      return s(`${P} 坐着，${C} 停在座位前方的单元上`, '不再落下新的单元，这一台保持不动', `${P} is seated and ${C} is on the unit in front of the seat`, 'No further units come down, and this one stays still');
    case 'move':
      return s(`${C} 有了新的目标位置`, '要去的一台先落下', `${C} has a new destination`, 'The destination unit comes down first');
    case 'table': {
      const p = sim.people.find((q) => q.id === h.people[0]);
      const r = p && p.seat !== null && sim.furn ? sim.furn.rects[sim.seats[p.seat].furn] : null;
      const chair = r?.kind === 'chair';
      const top = (r ? tableTopFor(r) : 0.42).toFixed(2);
      return s(`${P} 坐到${chair ? '餐椅' : '沙发'}上`, `面前的单元落下作${chair ? '餐桌' : '茶几'}，离地 ${top} m`, `${P} sits down ${r?.kind === 'armchair' ? 'in an armchair' : `on a ${chair ? 'dining chair' : 'sofa'}`}`, `The unit in front becomes a ${chair ? 'dining' : 'coffee'} table, ${top} m above the floor`);
    }
    default:
      if (h.why === 'overHead') return s(`单元在坐着的${P} 头顶上方`, '这一台不落下', `The unit is directly above ${P}, who is seated`, 'It does not come down');
      if (h.why === 'press') return s(`${C} 要去的单元会碰到站着的${P}`, '这一台先等待', `${C}’s destination unit would touch ${P}, who is standing`, 'The unit waits');
      return s('单元落下以后会使某个人走不到门口', '停在不挡路的高度', 'The unit coming down would leave someone unable to walk to the door', 'It stops at a height that leaves the way clear');
  }
}

/** 几条同时在排队时先出哪一条：少见的在前，引导一直在发生，排最后 */
const RARE: readonly RulesRow[] = ['stand', 'limit', 'met', 'table', 'pass', 'move', 'seat'];
/** 断开不到这么久（仿真秒）又出现，仍算同一条 */
const GRACE = 1.5;
/** 排队超过这么久（仿真秒）就不补了 */
const STALE = 9;

/** 每种情形留最近一次，新的在前 */
export class RulesLog {
  entries: RulesEntry[] = [];
  private live = new Map<string, number>();
  private queue = new Map<RulesRow, { t: number; hit: RulesHit }>();
  private tables = new Set<number>();
  private next = 1;

  private static key(h: RulesHit): string {
    return `${h.row}|${h.people[0] ?? ''}|${h.cats[0] ?? ''}|${h.row === 'pass' ? '' : h.units[0]}`;
  }

  /** 每推进一小段仿真调一次：新出现的进队 */
  read(sim: CohabitSim, hits: readonly RulesHit[]): void {
    const now = new Map<string, number>();
    const tables = new Set<number>();
    for (const h of hits) {
      const k = RulesLog.key(h);
      now.set(k, sim.t);
      if (h.row === 'table') tables.add(h.units[0]);
      if (this.live.has(k)) continue;
      // 同一张桌子又坐下一位：单元已经在那里，不是新的一次
      if (h.row === 'table' && this.tables.has(h.units[0])) continue;
      // 猫要去的台、引导的下一台本来就落着（例如正当茶几）：单元没有动作
      if ((h.row === 'move' || h.row === 'seat') && sim.act.degree[h.units[0]] > 0.5) continue;
      this.queue.set(h.row, { t: sim.t, hit: h });
    }
    for (const [k, t] of this.live) if (!now.has(k) && sim.t - t < GRACE) now.set(k, t);
    this.live = now;
    this.tables = tables;
  }

  /** 队里有没有一闪就过的情形（路过、站立注视、换位、约束） */
  get urgent(): boolean {
    return (['pass', 'stand', 'move', 'limit'] as const).some((r) => this.queue.has(r) && this.entries[0]?.row !== r);
  }

  /** 取出一条放到最前；没有可出的返回 false */
  flush(sim: CohabitSim, labels: ReadoutLabels, lang: RulesLang): boolean {
    for (const [row, q] of this.queue) if (sim.t - q.t > STALE || !this.live.has(RulesLog.key(q.hit))) this.queue.delete(row);
    const top = this.entries[0]?.row;
    // 连着两次引导之间，先让别的情形出来
    const row = RARE.find((r) => this.queue.has(r) && r !== top) ?? RARE.find((r) => this.queue.has(r));
    if (!row) return false;
    const { t, hit } = this.queue.get(row)!;
    this.queue.delete(row);
    this.entries = [{ row, id: this.next++, t, hit, ...rulesSay(hit, sim, labels, lang) }, ...this.entries.filter((e) => e.row !== row)];
    return true;
  }
}
