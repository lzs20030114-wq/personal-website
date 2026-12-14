// 项目二 · 特写接上四台摄像头：九张（2026-12-14，作者「之前做了几个特写，就是几个感知干预的小案例。先给它们做摄像头是如何输入的、
// 如何感知理解的：这几个场景下，四个摄像头在四个角落里识别到了什么、怎么认出他们是在什么状态、触发了哪条规则、再进行干预。
// 先把这九个都做出来」）。
// 九张照决定性瞬间图版 11-24 那一版的行号 01–09，每张取特写原来的场景（cohabit-vignette 的小样）里的一刻，同一刻画四段：
//   01 四台摄像头各自的画面 → 02 用画面解出的位置与状态 → 03 对上哪条规则（判据画在平面上）→ 04 单元怎么动。
// 小样放回 8×8 的房间、读数、判定全在 src/lib/space/sense-vignette.ts（VignetteRoom · RuleJudge · CAMERA_CASES · runCase），
// 摄像头、投影、遮挡、解算与 principle-draft.mjs / rule-camera-sample.mjs 同一套；平面、画面、画面里的身体的画法在 draw-kit.mjs，
// 人和猫的图标取决定性瞬间的 draw.mjs（glyph）。版式照样张的版式 A（四段从左到右）。
// 画法照出图原则：只画平面的图（摄像头画面本身、平面、展开的剖面），黑白为主，项目二的紫只给这一步涉及的单元。
//
// 用法：node scripts/cohabit-sense/rule-camera-sheets.mjs [输出目录=项目二_感知层/rule-camera] [只出哪一张，如 05]
//   出 NN-<名>.svg / .png 九张与 facts.json（每张那一刻的读数、判定、与脚本的对照；说明文档里的数取自它）。
// 说明：reports/特写接上四台摄像头_九张.md。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACC, FAINT, FONT, INK, MONO, MUTE, PAPER, arrowHead, downArrow, esc, f1, hitRect, makeGlyphAt, makeKit, openSpace, stepCircle, svgToPng, tagW, text, toWeb, unitTag } from './draw-kit.mjs';
import { makeDraw } from '../moments/draw.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const argv = process.argv.slice(2);
// 带 web：另写案例页那张图（components/site/case/figs/CameraCases.tsx）用的数据，每个情形一份
//   public/work/letting-agent/cameras/NN.json：四幅画面、整间房的平面、判据与干预两张放大的平面（都是 SVG 片段，颜色换成页面的变量），
//   和页面上的字（中英两份，用页面的说法：访客、布带、单元）。九张图本身照旧，不带 web 时什么都不多写。
const WEB = argv.includes('web');
const [OUT = join(root, '项目二_感知层/rule-camera'), ONLY = ''] = argv.filter((a) => a !== 'web');
const WEBOUT = join(root, 'public/work/letting-agent/cameras');
mkdirSync(OUT, { recursive: true });
if (WEB) mkdirSync(WEBOUT, { recursive: true });

const { server, m, solid, S, V, SV } = await openSpace(root);
try {
  const X = await server.ssrLoadModule('/src/lib/space/sense-vignette.ts');
  const VG = await server.ssrLoadModule('/src/lib/space/cohabit-vignette.ts');
  const UA = await server.ssrLoadModule('/src/lib/space/unit-activation.ts');
  const C = m.COHABIT;
  const BANDS = C.FACES.BANDS;
  const G = S.SENSE_GEOM;
  const AR = Math.tan(S.CAM.HFOV / 2) / Math.tan(S.CAM.VFOV / 2);
  const DOWN = '#efebe3'; // 落着的台的底
  const LIGHT = '#b9b2a6';
  const MD = makeDraw({ INK, MID: MUTE, PALE: FAINT, TONE: DOWN, DIM: LIGHT, PAPER: '#fff', DOWN });
  const glyphAt = makeGlyphAt(MD);
  const POSTURE = { walk: '走', stand: '站', sit: '坐', lie: '趴', unknown: '看不清' };
  const BODY_R = UA.PLAN.BODY_R;
  const MARGIN = BODY_R + UA.PLAN.ATTENTION.clearance;
  const n2 = (v) => v.toFixed(2);
  const n1 = (v) => v.toFixed(1);
  // 字写给谁：null = 图版（人 1 / 猫 1，原样）；'zh' | 'en' = 案例页（T 的第三个参数是页面上另用的中文说法，不给就用图版那句）
  let WT = null;
  const T = (zh, en, zhWeb) => (WT === null ? zh : WT === 'en' ? en : (zhWeb ?? zh));
  const mono = (s) => (WT === null ? `<tspan ${MONO}>${esc(s)}</tspan>` : `<b>${esc(s)}</b>`);
  /** 给案例页画片段时：画面与平面里人和猫的名字写成记号，由页面换成各自语言的字 */
  let WD = false;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const degOf = (a) => Math.round((a * 180) / Math.PI);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // ── 版式（照样张的版式 A）──
  const M = 36;
  const GAP = 44;
  const PS = 300;
  const ROWS = 98;
  const SECH = 244;
  const TOP = 96;
  const by = TOP + 34;
  const colH = PS + ROWS + SECH;
  const IG = 12;
  const IH = (colH - IG) / 2;
  const IW = Math.round(IH * AR);
  const W1 = IW * 2 + IG;
  const xs = [M, M + W1 + GAP, M + W1 + GAP + PS + GAP, M + W1 + GAP + (PS + GAP) * 2];
  const W = xs[3] + PS + M;
  const H = by + colH + 40 + 56;

  const head = (x, y, w, nn, name) => `<text x="${x}" y="${y + 18}" font-size="15" font-weight="600" fill="${INK}" ${FONT}><tspan ${MONO} fill="${INK}">${nn}</tspan>  ${esc(name)}</text><line x1="${x}" y1="${y + 26}" x2="${x + w}" y2="${y + 26}" stroke="${INK}" stroke-width="0.8"/>`;
  const gapArrow = (x, y) => `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x + 18)}" y2="${f1(y)}" stroke="${INK}" stroke-width="1"/>` + arrowHead(x + 24, y, 0, INK, 7);
  const cross = (cx, cy, r, col, sw = 1.4) => `<path d="M${f1(cx - r)},${f1(cy - r)} L${f1(cx + r)},${f1(cy + r)} M${f1(cx + r)},${f1(cy - r)} L${f1(cx - r)},${f1(cy + r)}" stroke="${col}" stroke-width="${sw}" fill="none"/>`;
  const upArrow = (x, y, len, col) => `<line x1="${f1(x)}" y1="${f1(y)}" x2="${f1(x)}" y2="${f1(y - len + 5)}" stroke="${col}" stroke-width="1.2"/>` + arrowHead(x, y - len, -Math.PI / 2, col, 6);

  const facts = [];

  const sheet = async (c) => {
    const run = X.runCase(c);
    const { room, obs, judge } = run;
    const L = room.layout;
    const cams = obs.cams;
    const bodies = obs.bodies;
    const furn = S.furnitureScene(room);
    const rects = room.furn?.rects ?? [];
    const U = (i) => L.units[i];
    const no = (i) => i + 1;
    const deg = room.act.degree;
    const isDown = (i) => deg[i] >= 0.5;
    const deployed = L.units.filter((u) => isDown(u.i));
    const topOf = (i) => room.topOf(i);
    const kit = makeKit({ L, cams, furn, deployed, topOf, V, AR });
    const PB = bodies.find((b) => b.kind === 'person') ?? null;
    const CB = bodies.find((b) => b.kind === 'cat') ?? null;
    const PR = judge.people[0] ?? null;
    const CR = judge.cats[0] ?? null;
    const hits = (row) => judge.hits.filter((h) => h.row === row);
    const seat = PR && PR.seat !== null ? room.seats[PR.seat] : null;
    const seatRect = seat ? rects[seat.furn] : null;
    const pp = PR?.pos ?? null;
    const cp = CR?.pos ?? null;
    const script = room.scriptUnits();
    const patch = room.unitOf;
    const pc = { x: patch.reduce((s, i) => s + U(i).x, 0) / patch.length, y: patch.reduce((s, i) => s + U(i).y, 0) / patch.length };
    const rowsOf = [...new Set(patch.map((i) => Math.floor(i / L.n) + 1))];
    const colsOf = [...new Set(patch.map((i) => (i % L.n) + 1))];
    const bandSeg = (u, j) => {
      const a = m.bandAngle(j);
      const r = L.bandReach ? L.bandReach[j] : L.platR;
      return [u.x + Math.cos(a) * L.mastR, u.y + Math.sin(a) * L.mastR, u.x + Math.cos(a) * r, u.y + Math.sin(a) * r];
    };
    /** 一台落下以后台面的外形（世界坐标）；open 里的带收回到芯 */
    const footprint = (i, open) => {
      const u = U(i);
      const pts = [];
      for (let j = 0; j < BANDS; j++) {
        const s = bandSeg(u, j);
        pts.push(open?.has(i * BANDS + j) ? [u.x + (s[0] - u.x) * 1.5, u.y + (s[1] - u.y) * 1.5] : [s[2], s[3]]);
      }
      return pts;
    };
    /** 两层台上层盖的那一半：方台被过台心、垂直于 toward 的线切开，取背向 toward 的一半 */
    const roofPoly = (u, toward) => {
      const r = L.platR;
      const sq = [[u.x - r, u.y - r], [u.x + r, u.y - r], [u.x + r, u.y + r], [u.x - r, u.y + r]];
      if (toward === null) return sq;
      const ex = Math.cos(toward);
      const ey = Math.sin(toward);
      const side = (p) => (p[0] - u.x) * ex + (p[1] - u.y) * ey;
      const out = [];
      for (let k = 0; k < 4; k++) {
        const a = sq[k];
        const b = sq[(k + 1) % 4];
        const sa = side(a);
        const sb = side(b);
        if (sa <= 0) out.push(a);
        if (sa <= 0 !== sb <= 0) {
          const t = sa / (sa - sb);
          out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      return out;
    };

    // ════ 这一张讲什么：涉及的单元、剖面沿哪条线、三段各写哪几行、判据怎么画 ════
    const spec = buildSpec();
    function buildSpec() {
      const P = PB ? `人 ${PB.n}` : '';
      const K = CB ? T(`猫 ${CB.n}`, 'the cat', '猫') : '';
      const node = (i) => ({ x: U(i).x, y: U(i).y, u: i });
      const seatNode = () => ({ x: seat.x, y: seat.y, seat: true });
      const rowLine = (r) => [0, 1, 2].slice(0, room.n).map((k) => node(patch[r * room.n + k]));
      if (c.no === '01')
        return {
          file: '01-idle',
          title: T('没有人，也没有猫', 'No one in the room'),
          marks: [],
          line: rowLine(1),
          judge: { name: T('没有一条成立', 'No rule applies'), rows: [T('四台的画面里没有检测到人或猫', 'None of the four views shows a person or a cat')] },
          act: { rows: [{ s: T('单元都收在天花板下', 'All units stay beneath the ceiling') }] },
          compare: '这个特写的脚本在第 3 s 直接落下一台，演单元自己的动作，没有输入',
        };
      if (c.no === '02') {
        const cu = CR.unit;
        const tu = script.rising[0];
        return {
          file: '02-cat-on-unit',
          title: T('猫在一台上', 'A cat on a unit', '猫在一台单元上'),
          marks: [{ u: cu, kind: 'hold', tag: true }, { u: tu, kind: 'unknown', tag: true }],
          line: rowLine(Math.floor(room.patchOf[cu] / room.n)),
          cSeg: 0,
          judge: {
            name: T('猫在一台上', 'Cat on a unit', '猫在一台单元上'),
            rows: [
              T(`${K} 的位置在第 ${no(cu)} 台的台面范围里`, `The cat’s position falls within the surface of unit ${no(cu)}`, `猫的位置在第 ${no(cu)} 台的台面范围里`),
              T(`背 ${mono(n2(CR.backZ))} m，台面 ${mono(n2(topOf(cu)))} m`, `Back at ${mono(n2(CR.backZ))} m, surface at ${mono(n2(topOf(cu)))} m`),
              T(`它要去哪一台，画面里读不出来`, `Which unit it will go to next cannot be read from the views`),
            ],
          },
          act: { rows: [{ tag: cu, s: T(`第 ${no(cu)} 台保持`, `Unit ${no(cu)} stays down`) }, { s: T(`第 ${no(tu)} 台不先落`, `Unit ${no(tu)} does not come down in advance`, `第 ${no(tu)} 台不提前落下`), mute: true }] },
          compare: `脚本按真实状态在第 29.0 s 落第 ${no(tu)} 台（猫要去的那一台），读数里没有它的理由`,
        };
      }
      if (c.no === '03') {
        const h = hits('pass')[0];
        const near = [...h.units].sort((a, b) => Math.hypot(U(a).x - pp.x, U(a).y - pp.y) - Math.hypot(U(b).x - pp.x, U(b).y - pp.y)).slice(0, 2);
        const open = new Set();
        room.bandOpen.forEach((v, i) => v > 0.02 && open.add(i));
        const both = h.bands.filter((b) => open.has(b)).length;
        const len = Math.hypot(h.corridor[2] - h.corridor[0], h.corridor[3] - h.corridor[1]);
        return {
          file: '03-pass',
          title: T('行走，身边与前方的带收开', 'Walking: bands nearby and ahead are drawn up', '行走，身边与前方的布带收起'),
          marks: h.units.map((u) => ({ u, kind: 'bands', tag: false })),
          bands: new Set(h.bands),
          held: new Set(h.held ?? []),
          corridor: h.corridor,
          line: [node(near[0]), node(near[1])],
          pSeg: 0,
          cSeg: 0,
          hideCatInSection: true,
          judge: {
            name: T('① 路过', 'Passing by', '路过'),
            rows: [
              T(`读成走，速度 ${mono(n2(PR.speed))} m/s`, `Read as walking, at ${mono(n2(PR.speed))} m/s`),
              T(`带离身体不到 ${mono(n2(MARGIN))} m`, `Bands less than ${mono(n2(MARGIN))} m from the body`, `布带离身体不到 ${mono(n2(MARGIN))} m`),
              T(`或带梢在前方 ${mono(n2(len))} m 的路上（按速度外推）`, `or with their tips on the next ${mono(n2(len))} m of the path, extrapolated from the velocity`, `或布带的末端在前方 ${mono(n2(len))} m 的路上（按速度外推）`),
            ],
          },
          act: { rows: [{ s: T(`${h.bands.length} 条带收回，分在 ${h.units.length} 台上`, `${plural(h.bands.length, 'band')} drawn up, on ${plural(h.units.length, 'unit')}`, `${h.bands.length} 条布带收起，分在 ${h.units.length} 台单元上`), acc: true }, { s: T(`猫身下的带不收`, `Bands under the cat stay in place`, `猫身下的布带不收`), mute: true }] },
          compare: `脚本此刻收着 ${open.size} 条带，${both} 条与读数要收的相同；脚本按真实路线，读数按速度直线外推`,
          facts: { bands: h.bands.length, held: h.held?.length ?? 0, scriptOpen: open.size, both, corridor: +len.toFixed(2) },
        };
      }
      if (c.no === '04') {
        const hs = hits('press');
        const later = X.runCase({ ...c, at: 15.5 });
        const tu = later.room.scriptUnits().rising[0];
        const gaps = hs.map((h) => h.gap);
        return {
          file: '04-corner',
          title: T('站着的人身边，台角会顶到他的台不落', 'Standing: units whose corners would touch the visitor stay up', '访客站着，台角会碰到他的单元不落下'),
          marks: hs.map((h) => ({ u: h.units[0], kind: 'deny', tag: h.units[0] === tu, gap: h.gap })).sort((a, b) => (b.tag ? 1 : 0) - (a.tag ? 1 : 0)),
          line: [node(CR.unit), node(tu), { x: pp.x, y: pp.y }],
          pSeg: 1,
          cSeg: 0,
          bodyAt: pp,
          judge: {
            name: T('台角', 'Constraint: corner', '约束：台角'),
            rows: [
              T(`读成站，胯 ${mono(n2(PR.hipZ))} m，速度 ${mono(n2(PR.speed))} m/s`, `Read as standing: hips at ${mono(n2(PR.hipZ))} m, speed ${mono(n2(PR.speed))} m/s`),
              T(`身边四台落下时，台角离身体中心 ${mono(n2(Math.min(...gaps)))}–${mono(n2(Math.max(...gaps)))} m`, `If the four units around came down, their corners would be ${mono(n2(Math.min(...gaps)))}–${mono(n2(Math.max(...gaps)))} m from the centre of the body`),
              T(`小于身体半径 ${mono(n2(BODY_R))} m`, `less than the body radius of ${mono(n2(BODY_R))} m`),
            ],
          },
          act: { rows: [{ tag: tu, s: T(`第 ${hs.map((h) => no(h.units[0])).join(' · ')} 台不落`, `Units ${hs.map((h) => no(h.units[0])).join(' · ')} do not come down`, `第 ${hs.map((h) => no(h.units[0])).join(' · ')} 台不落下`), acc: true }, { s: T(`人走开以后才能落`, `They can come down once the visitor has moved away`, `访客走开以后才能落下`), mute: true }] },
          compare: `脚本里猫要去第 ${no(tu)} 台（画面里读不出来），这台等人第 13 s 走开、第 15.0 s 才落；台角这道检查不用知道是哪台要落`,
          facts: { target: no(tu), gaps: gaps.map((g) => +g.toFixed(3)) },
        };
      }
      if (c.no === '05') {
        const h = hits('stand')[0];
        const su = script.rising[0];
        const cu = CR.unit;
        const cands = h.cands.slice(0, 2);
        const other = cands.map((k) => k.u).find((u) => u !== su);
        return {
          file: '05-stand-watch',
          title: T('站着注视一只猫满 3 秒，朝他落一台', 'Standing and watching a cat for 3 seconds: one more unit comes down toward the visitor', '站着注视一只猫满 3 秒，朝访客落下一台'),
          marks: [{ u: su, kind: 'drop', tag: true }, ...(other !== undefined ? [{ u: other, kind: 'cand', tag: true }] : [])],
          line: [node(cu), node(su), { x: pp.x, y: pp.y }],
          pSeg: 1,
          cSeg: 0,
          gaze: true,
          cands,
          judge: {
            name: T('② 站立注视', 'Standing and watching', '站立注视'),
            rows: [
              T(`读成站，注视 ${K} 已 ${mono(n1(PR.watchFor))} s（门槛 ${mono(String(C.SEATS.STAND_S))} s）`, `Read as standing, watching the cat for ${mono(n1(PR.watchFor))} s (threshold ${mono(String(C.SEATS.STAND_S))} s)`, `读成站，注视猫已 ${mono(n1(PR.watchFor))} s（门槛 ${mono(String(C.SEATS.STAND_S))} s）`),
              T(
                `视线偏 ${mono(String(degOf(PR.gazeOff)))}°（±${mono(String(degOf(C.GAZE_HALF.person)))}° 内），相距 ${mono(n2(PR.gazeD))} m（${mono(String(C.GAZE_D))} m 内）`,
                `Gaze off by ${mono(String(degOf(PR.gazeOff)))}° (within ±${mono(String(degOf(C.GAZE_HALF.person)))}°), ${mono(n2(PR.gazeD))} m apart (within ${mono(String(C.GAZE_D))} m)`,
              ),
              T(
                `猫脚下相邻、离他更近的台：${cands.map((k) => `第 ${no(k.u)} 台 ${mono(n2(k.d))} m`).join('，')}`,
                `Units next to the cat and nearer to the visitor: ${cands.map((k) => `unit ${no(k.u)} at ${mono(n2(k.d))} m`).join(', ')}`,
                `与猫相邻、离访客更近的单元：${cands.map((k) => `第 ${no(k.u)} 台 ${mono(n2(k.d))} m`).join('，')}`,
              ),
            ],
          },
          act: { rows: [{ tag: su, s: T(`第 ${no(su)} 台落下，台面 ${n2(topOf(su))} m`, `Unit ${no(su)} comes down, surface at ${n2(topOf(su))} m`), acc: true }, ...(h.tie ? [{ s: T(`两台一样远，脚本里落的是第 ${no(su)} 台`, `The two are equally far. Unit ${no(su)} is the one that comes down here`, `两台一样远，这里落下的是第 ${no(su)} 台`), mute: true }] : [])] },
          compare: `脚本第 5.0 s 站定、第 8.0 s 落；按读数第 ${n1(run.firedAt)} s 判出（停下后约半秒才读成站）`,
          facts: { firedAt: +run.firedAt.toFixed(2), cands: cands.map((k) => ({ u: no(k.u), d: +k.d.toFixed(3) })), tie: h.tie, judgePick: no(h.units[0]), scriptUnit: no(su) },
        };
      }
      if (c.no === '06') {
        const tu = hits('table')[0].units[0];
        const g = hits('seatFar')[0];
        return {
          file: '06-table',
          title: T('坐下，面前那台落下当桌子', 'Sitting down: the unit in front comes down as a tabletop', '坐下，面前的单元落下作桌面'),
          marks: [{ u: tu, kind: 'drop', tag: true }, ...(g ? [{ u: g.units[0], kind: 'cand', tag: false }] : [])],
          line: [node(tu), seatNode()],
          hideCatInSection: true,
          judge: {
            name: T('桌子', 'Tabletop', '桌面'),
            rows: [
              T(`读成坐，胯 ${mono(n2(PR.hipZ))} m（低于 ${mono(n2(SV.SOLVE.sitHip))} m）`, `Read as seated: hips at ${mono(n2(PR.hipZ))} m (below ${mono(n2(SV.SOLVE.sitHip))} m)`),
              T(`胯落在座位 ${seat.i + 1} 上，差 ${mono(n2(PR.seatD))} m`, `Hips over seat ${seat.i + 1}, off by ${mono(n2(PR.seatD))} m`),
              T(`这个座位的桌子台事先按家具定好：第 ${no(tu)} 台`, `The table unit for this seat is set in advance by the furniture: unit ${no(tu)}`, `这个座位的桌面事先按家具定好：第 ${no(tu)} 台`),
            ],
          },
          act: { rows: [{ tag: tu, s: T(`第 ${no(tu)} 台落下，台面 ${n2(topOf(tu))} m`, `Unit ${no(tu)} comes down, surface at ${n2(topOf(tu))} m`), acc: true }, ...(g ? [{ s: T(`同一刻第 ${no(g.units[0])} 台为猫落下，见 08`, `At the same moment unit ${no(g.units[0])} comes down for the cat (see “Taking a seat”)`, `同一刻第 ${no(g.units[0])} 台为猫落下，见「落座」`), mute: true }] : [])] },
          compare: `脚本第 6.0 s 坐下、同一步落桌子；按读数第 ${n1(run.firedAt)} s 判出`,
          facts: { firedAt: +run.firedAt.toFixed(2), table: no(tu), top: topOf(tu) },
        };
      }
      if (c.no === '07') {
        const h = hits('overHead')[0];
        const du = h.units[0];
        return {
          file: '07-overhead',
          title: T('坐着的人头顶上方那台不落', 'Seated: the unit above the visitor’s head stays up', '访客坐着，头顶上方的单元不落下'),
          marks: [{ u: du, kind: 'deny', tag: true, gap: h.gap }],
          line: [node(CR.unit), node(du)],
          pSeg: 0,
          cSeg: 0,
          bodyAt: { x: seat.x, y: seat.y },
          judge: {
            name: T('头顶', 'Constraint: overhead', '约束：头顶'),
            rows: [
              T(`读成坐，在座位 ${seat.i + 1} 上`, `Read as seated, on seat ${seat.i + 1}`),
              T(`第 ${no(du)} 台落下会盖到座位：台边离身体中心 ${mono(n2(h.gap))} m`, `Unit ${no(du)} would cover the seat if it came down: its edge would be ${mono(n2(h.gap))} m from the centre of the body`),
              T(`小于身体半径 ${mono(n2(BODY_R))} m`, `less than the body radius of ${mono(n2(BODY_R))} m`),
            ],
          },
          act: { rows: [{ tag: du, s: T(`第 ${no(du)} 台不落`, `Unit ${no(du)} does not come down`, `第 ${no(du)} 台不落下`), acc: true }, { s: T(`${K} 留在旁边的第 ${no(CR.unit)} 台`, `The cat stays on unit ${no(CR.unit)} beside it`, `猫留在旁边的第 ${no(CR.unit)} 台`), mute: true }] },
          compare: `脚本里这一台整场没有落；猫沿着台朝人走到第 ${no(CR.unit)} 台为止`,
          facts: { deny: no(du), gap: +h.gap.toFixed(3) },
        };
      }
      if (c.no === '08') {
        const h = hits('seatFar')[0];
        const su = h.units[0];
        const mu = h.path[h.path.length - 1];
        return {
          file: '08-seat-guide',
          title: T('坐着，猫还没到座位前方那台：落通向座位的下一台', 'Seated, the cat not yet on the unit in front of the seat: the next unit toward the seat comes down', '坐着，猫还没到座位前方的单元：落下通向座位的下一台'),
          marks: [{ u: su, kind: 'drop', tag: true }, ...(mu !== su ? [{ u: mu, kind: 'cand', tag: true }] : [])],
          path: h.path,
          front: mu,
          rings: true,
          line: [...h.path.map(node), seatNode()],
          cSeg: 0,
          judge: {
            name: T('③ 落座，猫未到座位前方那台', 'Taking a seat', '落座'),
            rows: [
              T(`读成坐，在座位 ${seat.i + 1} 上`, `Read as seated, on seat ${seat.i + 1}`),
              T(`${K} 在第 ${no(CR.unit)} 台，座位前方那台是第 ${no(mu)} 台`, `The cat is on unit ${no(CR.unit)}. The unit in front of the seat is unit ${no(mu)}`, `猫在第 ${no(CR.unit)} 台，座位前方的单元是第 ${no(mu)} 台`),
              T(`路：${h.path.map((u) => no(u)).join(' → ')}`, `Path: ${h.path.map((u) => no(u)).join(' → ')}`),
            ],
          },
          act: { rows: [{ tag: su, s: T(`第 ${no(su)} 台落下，台面 ${n2(topOf(su))} m`, `Unit ${no(su)} comes down, surface at ${n2(topOf(su))} m`), acc: true }, { s: T(`一次只落一步`, `One step at a time`), mute: true }] },
          compare: `脚本此刻正在落第 ${no(script.rising[0])} 台（第 17.0 s 起），与读数判出的同一台`,
          facts: { path: h.path.map(no), step: no(su) },
        };
      }
      const h = hits('met')[0];
      const mu = h.units[0];
      const d = Math.hypot(cp.x - seat.x, cp.y - seat.y);
      return {
        file: '09-met',
        title: T('猫到了座位前方那台：保持，不再落新的台', 'The cat has reached the unit in front of the seat: it stays down, and no new unit comes down', '猫到了座位前方的单元：保持，不再落下新的单元'),
        marks: [{ u: mu, kind: 'hold', tag: true }],
        front: mu,
        rings: true,
        dist: d,
        line: [node(mu), seatNode()],
        cSeg: 0,
        judge: {
          name: T('④ 相遇', 'Encounter', '相遇'),
          rows: [
            T(`${K} 读在座位前方那台（第 ${no(mu)} 台）上`, `The cat is read as on the unit in front of the seat (unit ${no(mu)})`, `猫读在座位前方的单元（第 ${no(mu)} 台）上`),
            T(`离座位 ${mono(n2(d))} m，在 ${mono(n1(C.CAT_NEAR))}–${mono(n1(C.BAND.far))} m 之间`, `${mono(n2(d))} m from the seat, between ${mono(n1(C.CAT_NEAR))} and ${mono(n1(C.BAND.far))} m`),
          ],
        },
        act: { rows: [{ tag: mu, s: T(`第 ${no(mu)} 台保持`, `Unit ${no(mu)} stays down`), acc: true }, ...(judge.idle.length ? [{ s: T(`第 ${judge.idle.map(no).join(' · ')} 台没有理由了，收回`, `${judge.idle.length === 1 ? 'Unit' : 'Units'} ${judge.idle.map(no).join(' · ')} ${judge.idle.length === 1 ? 'has' : 'have'} no reason left and ${judge.idle.length === 1 ? 'retracts' : 'retract'}`), mute: true }] : [])] },
        compare: `脚本里猫第 39.5 s 走到这一台；读数在它跨过两台中线时（第 ${n1(judge.firstAt.get('met'))} s）就读成在这台上`,
        facts: { met: no(mu), dist: +d.toFixed(3), metAt: +judge.firstAt.get('met').toFixed(2) },
      };
    }
    const markOf = (u) => spec.marks.find((q) => q.u === u);
    const accKind = (k) => k === 'drop' || k === 'hold' || k === 'deny' || k === 'bands';

    // ════ 01 一台摄像头的画面 ════
    const detBox = (im, ci, b) => {
      const pts = b.truth.map((p) => im.px(p));
      const vis = pts.filter((q, k) => q.inside && b.seen.by[k].includes(ci));
      if (vis.length < 3) return null;
      return { x1: Math.min(...vis.map((q) => q.x)) - 5, x2: Math.max(...vis.map((q) => q.x)) + 5, y1: Math.min(...vis.map((q) => q.y)) - 5, y2: Math.max(...vis.map((q) => q.y)) + 5 };
    };
    const camImage = (ci, x, y, w) => {
      const im = kit.image(ci, x, y, w);
      let s = im.s;
      const ring = (pts, z, col, sw, dash) => {
        let o = '';
        for (let k = 0; k < pts.length; k++) o += im.seg({ x: pts[k][0], y: pts[k][1], z }, { x: pts[(k + 1) % pts.length][0], y: pts[(k + 1) % pts.length][1], z }, col, sw, dash);
        return o;
      };
      const square = (u) => [[u.x - L.platR, u.y - L.platR], [u.x + L.platR, u.y - L.platR], [u.x + L.platR, u.y + L.platR], [u.x - L.platR, u.y + L.platR]];
      let g = '';
      // 落着的两层台：上面一层
      for (const u of deployed) {
        const rf = room.roofOf(u.i);
        if (rf) g += ring(roofPoly(u, rf.toward), rf.upper, MUTE, 0.9);
      }
      const busy = [];
      const tagged = [];
      let over = '';
      for (const mk of spec.marks) {
        const u = U(mk.u);
        const top = topOf(mk.u);
        const rf = room.roofOf(mk.u);
        if (mk.kind === 'drop') {
          g += ring(square(u), top, ACC, 1.5, '4 2.5');
          if (rf) g += ring(roofPoly(u, rf.toward), rf.upper, ACC, 1, '3 2.5');
        } else if (mk.kind === 'hold') {
          g += ring(square(u), top, ACC, 1.5);
          if (rf) g += ring(roofPoly(u, rf.toward), rf.upper, ACC, 1.1);
        } else if (mk.kind === 'deny') g += ring(square(u), top, ACC, 1.2, '1.5 3');
        else if (mk.kind === 'bands') {
          for (let j = 0; j < BANDS; j++) {
            if (!spec.bands.has(mk.u * BANDS + j)) continue;
            const b = bandSeg(u, j);
            g += im.seg({ x: b[0], y: b[1], z: top }, { x: b[2], y: b[3], z: top }, ACC, 1);
          }
        } else g += ring(square(u), top, INK, 1, '1.5 3');
        const q = im.px({ x: u.x, y: u.y, z: top });
        if (q.inside && mk.kind === 'deny') over += cross(q.x, q.y, 5, ACC);
        if (q.inside && mk.kind === 'unknown') over += text(q.x, q.y + 4, '?', { size: 12, anchor: 'middle', mono: true, halo: true });
        const qs = square(u).map((p) => im.px({ x: p[0], y: p[1], z: top })).filter((k) => k.inside);
        if (qs.length) {
          const r0 = { x1: Math.min(...qs.map((k) => k.x)) - 2, x2: Math.max(...qs.map((k) => k.x)) + 2, y1: Math.min(...qs.map((k) => k.y)) - 2, y2: Math.max(...qs.map((k) => k.y)) + 2 };
          if (mk.tag) tagged.push({ mk, r0 });
        }
      }
      s += `<g clip-path="url(#${im.id})">${g}</g>` + over;
      // 人和猫：骨架、检测框、编号
      const boxes = [CB, PB].filter(Boolean).map((b) => ({ b, r: detBox(im, ci, b) }));
      for (const o of boxes) if (o.r) busy.push(o.r);
      const labels = [];
      for (const { b, r } of boxes) {
        s += kit.imageBody(im, ci, b, { col: INK, sw: 1.15, dot: 1.6 });
        if (!r) continue;
        s += `<rect x="${f1(r.x1)}" y="${f1(r.y1)}" width="${f1(r.x2 - r.x1)}" height="${f1(r.y2 - r.y1)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-dasharray="3 2"/>`;
        const lab = WD ? (b.kind === 'person' ? '@P@' : '@C@') : b.kind === 'person' ? `人 ${b.n}` : `猫 ${b.n}`;
        const lw = WD ? 44 : 30;
        const spots = [
          [r.x1, r.y1 - 4],
          [r.x1, r.y2 + 12],
          [r.x2 + 4, (r.y1 + r.y2) / 2 + 4],
          [r.x1 - lw - 4, (r.y1 + r.y2) / 2 + 4],
        ];
        if (b.kind === 'cat') spots.unshift(spots.splice(1, 1)[0]);
        const fit =
          spots
            .map(([lx, ly]) => [Math.max(x + 3, Math.min(x + w - lw - 3, lx)), Math.max(y + 13, Math.min(y + im.h - 4, ly))])
            .find(([lx, ly]) => !busy.some((o) => o !== r && hitRect({ x1: lx, x2: lx + lw, y1: ly - 10, y2: ly + 2 }, o))) ?? [r.x1, r.y1 - 4];
        labels.push(text(fit[0], fit[1], lab, { size: 10.5, halo: true }));
        busy.push({ x1: fit[0], x2: fit[0] + lw, y1: fit[1] - 10, y2: fit[1] + 2 });
      }
      // 涉及的单元的编号签：贴在台面那一圈的外侧，避开人和猫的框
      for (const { mk, r0 } of tagged) {
        const tw = tagW(no(mk.u));
        const mx = (r0.x1 + r0.x2) / 2;
        const my = (r0.y1 + r0.y2) / 2;
        const cands = [
          [r0.x1 - tw - 4, my - 7],
          [r0.x2 + 4, my - 7],
          [mx - tw / 2, r0.y1 - 18],
          [mx - tw / 2, r0.y2 + 4],
          // 案例页的画面小，四边放不下时再试四个角（图版不加，九张图照旧）
          ...(WD ? [[r0.x1 - tw - 4, r0.y1 - 18], [r0.x2 + 4, r0.y1 - 18], [r0.x1 - tw - 4, r0.y2 + 4], [r0.x2 + 4, r0.y2 + 4]] : []),
        ].map(([tx, ty]) => [Math.max(x + 3, Math.min(x + w - tw - 3, tx)), Math.max(y + 3, Math.min(y + im.h - 17, ty))]);
        const ok = cands.find(([tx, ty]) => !busy.some((o) => hitRect({ x1: tx, x2: tx + tw, y1: ty, y2: ty + 14 }, o))) ?? cands[0];
        s += unitTag(ok[0], ok[1], no(mk.u), accKind(mk.kind));
        busy.push({ x1: ok[0], x2: ok[0] + tw, y1: ok[1], y2: ok[1] + 14 });
      }
      s += labels.join('') + im.frame + kit.camTag(x + 5, y + 5, ci);
      return s;
    };

    // ════ 02 整间房的平面：哪几台看见，解在哪 ════
    const roomPlan = (x, y, size) => {
      const pl = kit.plan(x, y, size, { camNo: true, camR: 4 });
      let s = pl.svg;
      s += `<clipPath id="rp${c.no}"><rect x="${x}" y="${y}" width="${size}" height="${size}"/></clipPath><g clip-path="url(#rp${c.no})">`;
      const box = (i, attrs) => `<rect x="${f1(pl.X(U(i).x - L.platR))}" y="${f1(pl.Y(U(i).y - L.platR))}" width="${f1(2 * L.platR * pl.sc)}" height="${f1(2 * L.platR * pl.sc)}" ${attrs}/>`;
      for (const u of L.units) {
        if (isDown(u.i)) s += box(u.i, `fill="${DOWN}" stroke="${MUTE}" stroke-width="0.8"`);
        else s += `<circle cx="${f1(pl.X(u.x))}" cy="${f1(pl.Y(u.y))}" r="1.2" fill="${FAINT}"/>`;
      }
      for (const r of rects) s += `<rect x="${f1(pl.X(r.x0))}" y="${f1(pl.Y(r.y0))}" width="${f1((r.x1 - r.x0) * pl.sc)}" height="${f1((r.y1 - r.y0) * pl.sc)}" fill="none" stroke="${INK}" stroke-width="1"/>`;
      // 小样占的那一块
      const hp = (room.n * L.pitchM) / 2;
      s += `<rect x="${f1(pl.X(pc.x - hp))}" y="${f1(pl.Y(pc.y - hp))}" width="${f1(2 * hp * pl.sc)}" height="${f1(2 * hp * pl.sc)}" fill="none" stroke="${INK}" stroke-width="0.7" stroke-dasharray="2 2.5"/>`;
      // 视线：看见它的每一台到解出的位置
      if (pp) for (const ci of PR.cams) s += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(pp.x))}" y2="${f1(pl.Y(pp.y))}" stroke="${MUTE}" stroke-width="0.6"/>`;
      if (cp) for (const ci of CR.cams) s += `<line x1="${f1(pl.X(cams[ci].x))}" y1="${f1(pl.Y(cams[ci].y))}" x2="${f1(pl.X(cp.x))}" y2="${f1(pl.Y(cp.y))}" stroke="${MUTE}" stroke-width="0.6" stroke-dasharray="3 2"/>`;
      for (const mk of spec.marks) if (accKind(mk.kind) && mk.kind !== 'bands') s += box(mk.u, mk.kind === 'hold' ? `fill="${DOWN}" stroke="${ACC}" stroke-width="1.4"` : `fill="none" stroke="${ACC}" stroke-width="1.3" stroke-dasharray="${mk.kind === 'deny' ? '1.5 2.5' : '4 2.5'}"`);
      if (pp) s += glyphAt(PR.posture === 'sit' ? 'sit' : PR.posture === 'walk' ? 'walk' : 'stand', pl.X(pp.x), pl.Y(pp.y), 0.52 * pl.sc, INK);
      if (cp) s += glyphAt('cat', pl.X(cp.x), pl.Y(cp.y), 0.34 * pl.sc, INK);
      s += `</g>`;
      // 编号：写在离对方远的一侧
      const lab = (q, other, str) => {
        const right = other ? q.x >= other.x : true;
        return text(pl.X(q.x) + (right ? 0.32 : -0.32) * pl.sc, pl.Y(q.y) + 4, str, { size: 10.5, anchor: right ? 'start' : 'end', halo: true });
      };
      if (pp) s += lab(pp, cp, WD ? '@P@' : `人 ${PB.n}`);
      if (cp) s += lab(cp, pp, WD ? '@C@' : `猫 ${CB.n}`);
      return s;
    };

    // ════ 03 · 04 小样那一块放大的平面 ════
    const ZH = room.n === 2 ? 1.34 : 1.62;
    const zoomPlan = (x, y, size, mode) => {
      const sc = size / (2 * ZH);
      const ZX = (wx) => x + (wx - pc.x + ZH) * sc;
      const ZY = (wy) => y + (wy - pc.y + ZH) * sc;
      const id = `zp${c.no}${mode}`;
      const poly = (pts, attrs) => `<polygon points="${pts.map(([px, py]) => `${f1(ZX(px))},${f1(ZY(py))}`).join(' ')}" ${attrs}/>`;
      const sqr = (i) => {
        const u = U(i);
        return [[u.x - L.platR, u.y - L.platR], [u.x + L.platR, u.y - L.platR], [u.x + L.platR, u.y + L.platR], [u.x - L.platR, u.y + L.platR]];
      };
      const circle = (q, r, attrs) => `<circle cx="${f1(ZX(q.x))}" cy="${f1(ZY(q.y))}" r="${f1(r * sc)}" ${attrs}/>`;
      const line = (a, b, attrs) => `<line x1="${f1(ZX(a.x))}" y1="${f1(ZY(a.y))}" x2="${f1(ZX(b.x))}" y2="${f1(ZY(b.y))}" ${attrs}/>`;
      let s = `<rect x="${x}" y="${y}" width="${size}" height="${size}" fill="#fff" stroke="${INK}" stroke-width="1"/>`;
      s += `<defs><pattern id="hx${id}" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4.5" stroke="${ACC}" stroke-width="1.3"/></pattern></defs>`;
      s += `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}"/></clipPath><g clip-path="url(#${id})">`;
      const open = mode === 'act' && spec.bands ? spec.bands : null;
      // 单元：落着的填底，收着的虚线框（落下以后的范围）
      for (const u of L.units) {
        if (Math.abs(u.x - pc.x) > ZH + L.platR || Math.abs(u.y - pc.y) > ZH + L.platR) continue;
        if (isDown(u.i)) {
          s += poly(open ? footprint(u.i, open) : sqr(u.i), `fill="${DOWN}" stroke="${MUTE}" stroke-width="0.9"`);
          const rf = room.roofOf(u.i);
          if (rf) s += poly(roofPoly(u, rf.toward), `fill="#ddd6c8" stroke="${MUTE}" stroke-width="0.9"`);
          s += circle(u, L.mastR, `fill="#fff" stroke="${MUTE}" stroke-width="0.8"`);
        } else {
          s += poly(sqr(u.i), `fill="none" stroke="${FAINT}" stroke-width="0.7" stroke-dasharray="3 3"`);
          s += circle(u, 0.035, `fill="${FAINT}"`);
        }
      }
      for (const r of rects) s += `<rect x="${f1(ZX(r.x0))}" y="${f1(ZY(r.y0))}" width="${f1((r.x1 - r.x0) * sc)}" height="${f1((r.y1 - r.y0) * sc)}" fill="#fff" fill-opacity="0.55" stroke="${INK}" stroke-width="1.1"/>`;
      if (seat) s += circle(seat, 0.03, `fill="${INK}"`);

      // ── 判据 ──
      const body = spec.bodyAt ?? null;
      if (mode === 'judge') {
        if (spec.corridor) {
          // ① 身体、身边的范围、沿速度外推的那一段
          const [ax, ay, bx, by2] = spec.corridor;
          const a = Math.atan2(by2 - ay, bx - ax);
          const nx = -Math.sin(a) * MARGIN;
          const ny = Math.cos(a) * MARGIN;
          const r = MARGIN * sc;
          s += `<path d="M${f1(ZX(ax + nx))},${f1(ZY(ay + ny))} L${f1(ZX(bx + nx))},${f1(ZY(by2 + ny))} A${f1(r)},${f1(r)} 0 0 0 ${f1(ZX(bx - nx))},${f1(ZY(by2 - ny))} L${f1(ZX(ax - nx))},${f1(ZY(ay - ny))} A${f1(r)},${f1(r)} 0 0 0 ${f1(ZX(ax + nx))},${f1(ZY(ay + ny))} Z" fill="none" stroke="${INK}" stroke-width="0.9" stroke-dasharray="4 3"/>`;
          s += line({ x: ax, y: ay }, { x: bx, y: by2 }, `stroke="${INK}" stroke-width="1"`) + arrowHead(ZX(bx), ZY(by2), Math.atan2(ZY(by2) - ZY(ay), ZX(bx) - ZX(ax)), INK, 6);
        }
        if (spec.gaze && PB && PB.gazeRead !== null) {
          // ② 读到的视线 ±25°、3 m
          const hd = PB.est[0];
          const R = C.GAZE_D;
          const hh = C.GAZE_HALF.person;
          const p1 = { x: hd.x + Math.cos(PB.gazeRead - hh) * R, y: hd.y + Math.sin(PB.gazeRead - hh) * R };
          const p2 = { x: hd.x + Math.cos(PB.gazeRead + hh) * R, y: hd.y + Math.sin(PB.gazeRead + hh) * R };
          s += `<path d="M${f1(ZX(hd.x))},${f1(ZY(hd.y))} L${f1(ZX(p1.x))},${f1(ZY(p1.y))} A${f1(R * sc)},${f1(R * sc)} 0 0 1 ${f1(ZX(p2.x))},${f1(ZY(p2.y))} Z" fill="${INK}" fill-opacity="0.05" stroke="${INK}" stroke-width="0.8" stroke-dasharray="4 3"/>`;
          s += line(hd, { x: hd.x + Math.cos(PB.gazeRead) * R, y: hd.y + Math.sin(PB.gazeRead) * R }, `stroke="${MUTE}" stroke-width="0.7" stroke-dasharray="1.5 2.5"`);
          if (cp) s += line(hd, cp, `stroke="${INK}" stroke-width="1"`);
          for (const k of spec.cands) s += line(pp, U(k.u), `stroke="${MUTE}" stroke-width="0.8"`);
        }
        if (spec.rings && seat) {
          for (const r of [C.CAT_NEAR, C.BAND.far]) s += circle(seat, r, `fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="4 3"`);
          if (cp) s += line(seat, cp, `stroke="${INK}" stroke-width="0.9"`);
        }
        if (c.no === '06' && seat) s += line(seat, U(spec.marks[0].u), `stroke="${INK}" stroke-width="1"`) + arrowHead(ZX(U(spec.marks[0].u).x), ZY(U(spec.marks[0].u).y), Math.atan2(U(spec.marks[0].u).y - seat.y, U(spec.marks[0].u).x - seat.x), INK, 6);
      }
      // ── 涉及的单元 ──
      for (const mk of spec.marks) {
        const u = U(mk.u);
        if (mk.kind === 'drop') s += poly(sqr(mk.u), mode === 'act' ? `fill="${ACC}" fill-opacity="0.16" stroke="${ACC}" stroke-width="1.6"` : `fill="none" stroke="${ACC}" stroke-width="1.4" stroke-dasharray="4 2.5"`);
        else if (mk.kind === 'hold') s += poly(sqr(mk.u), mode === 'act' ? `fill="${ACC}" fill-opacity="0.16" stroke="${ACC}" stroke-width="1.6"` : `fill="none" stroke="${ACC}" stroke-width="1.4"`);
        else if (mk.kind === 'deny') {
          s += poly(sqr(mk.u), `fill="none" stroke="${ACC}" stroke-width="1.3" stroke-dasharray="1.5 3" stroke-linecap="round"`);
          if (body) s += `<clipPath id="ov${id}${mk.u}">${poly(sqr(mk.u), '')}</clipPath>` + circle(body, BODY_R, `fill="url(#hx${id})" clip-path="url(#ov${id}${mk.u})"`);
          if (mode === 'act') s += cross(ZX(u.x), ZY(u.y), 0.2 * sc, ACC, 1.6);
        } else if (mk.kind === 'bands') {
          for (let j = 0; j < BANDS; j++) {
            const k = mk.u * BANDS + j;
            if (!spec.bands.has(k)) continue;
            const b = bandSeg(u, j);
            s += line({ x: b[0], y: b[1] }, { x: b[2], y: b[3] }, `stroke="${ACC}" stroke-width="${mode === 'act' ? 1.5 : 1}" ${mode === 'act' ? '' : 'stroke-dasharray="3 2"'}`);
          }
          for (let j = 0; j < BANDS; j++) {
            if (!spec.held.has(mk.u * BANDS + j)) continue;
            const b = bandSeg(u, j);
            s += line({ x: b[0], y: b[1] }, { x: b[2], y: b[3] }, `stroke="${INK}" stroke-width="1.4"`);
          }
        } else {
          s += poly(sqr(mk.u), `fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="1.5 3" stroke-linecap="round"`);
          if (mk.kind === 'unknown') s += text(ZX(u.x), ZY(u.y) + 7, '?', { size: 20, anchor: 'middle', mono: true });
        }
      }
      // 身体的范围
      if (body) s += circle(body, BODY_R, `fill="none" stroke="${INK}" stroke-width="1"`);
      if (spec.corridor && pp) s += circle(pp, BODY_R, `fill="none" stroke="${INK}" stroke-width="1"`) + (mode === 'judge' ? circle(pp, MARGIN, `fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="4 3"`) : '');
      // ── 干预：引导的路线与步数 ──
      if (mode === 'act' && spec.path) {
        const q = [cp, ...spec.path.slice(1).map((i) => U(i))];
        let d = '';
        q.forEach((p, k) => (d += `${k ? 'L' : 'M'}${f1(ZX(p.x))},${f1(ZY(p.y))} `));
        s += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4.5 3.5"/>`;
        const a = q[q.length - 2];
        const b = q[q.length - 1];
        s += arrowHead(ZX(b.x), ZY(b.y), Math.atan2(ZY(b.y) - ZY(a.y), ZX(b.x) - ZX(a.x)), INK, 6);
      }
      // 人和猫
      if (pp) s += glyphAt(PR.posture === 'sit' ? 'sit' : PR.posture === 'walk' ? 'walk' : 'stand', ZX(pp.x), ZY(pp.y), 30, INK);
      if (cp) s += glyphAt('cat', ZX(cp.x), ZY(cp.y), 19, INK);
      s += `</g>`;
      // 单元的编号：小样里的每一台都写在左上角；涉及的换成签
      for (const i of patch) {
        const u = U(i);
        const mk = markOf(i);
        const tx = ZX(u.x - L.platR) + 3;
        const ty = ZY(u.y - L.platR) + 3;
        if (mk?.tag) s += unitTag(tx, ty, no(i), accKind(mk.kind));
        else s += text(tx + 1, ty + 9, String(no(i)), { size: 8.5, mono: true, col: MUTE });
      }
      for (const mk of spec.marks) {
        const u = U(mk.u);
        if (mode === 'act' && mk.kind === 'drop') s += downArrow(ZX(u.x + L.platR) - 8, ZY(u.y - L.platR) + 4, 13, ACC);
      }
      if (mode === 'act' && spec.path)
        spec.path.slice(1).forEach((i, k) => {
          const u = U(i);
          s += stepCircle(ZX(u.x - L.platR) + 9, ZY(u.y + L.platR) - 9, k + 1, 6);
        });
      // 尺寸数字
      if (mode === 'judge') {
        if (spec.gaze && cp) {
          const hd = PB.est[0];
          s += text((ZX(hd.x) + ZX(cp.x)) / 2 - 7, (ZY(hd.y) + ZY(cp.y)) / 2 + 12, `${n2(PR.gazeD)} m`, { size: 9.5, mono: true, halo: true, anchor: 'end' });
          for (const k of spec.cands) s += text(ZX(U(k.u).x), ZY(U(k.u).y) + 0.24 * sc, `${n2(k.d)} m`, { size: 9.5, mono: true, halo: true, col: '#555', anchor: 'middle' });
        }
        if (spec.rings && cp && seat) s += text((ZX(seat.x) + ZX(cp.x)) / 2 + 5, (ZY(seat.y) + ZY(cp.y)) / 2 - 4, `${n2(Math.hypot(cp.x - seat.x, cp.y - seat.y))} m`, { size: 9.5, mono: true, halo: true });
        if (body) {
          const mk = spec.marks.find((q) => q.kind === 'deny' && q.tag) ?? spec.marks.find((q) => q.kind === 'deny');
          if (mk) s += text(ZX(body.x), ZY(body.y) + BODY_R * sc + 13, `${n2(mk.gap)} < ${n2(BODY_R)} m`, { size: 9.5, mono: true, halo: true, anchor: 'middle' });
        }
        if (spec.corridor) s += text(ZX(pp.x), ZY(pp.y) + MARGIN * sc + 12, `${n2(MARGIN)} m`, { size: 9.5, mono: true, halo: true, anchor: 'middle' });
      }
      // 比例尺
      s += `<line x1="${f1(x + size - 10 - sc)}" y1="${f1(y + 17)}" x2="${f1(x + size - 10)}" y2="${f1(y + 17)}" stroke="${INK}" stroke-width="1.2"/>` + text(x + size - 10 - sc / 2, y + 13, '1 m', { size: 8.5, mono: true, anchor: 'middle', halo: true });
      return s;
    };

    // ════ 剖面：沿 spec.line 展开，横轴 = 沿线的累计长度，竖轴 = 离地高度 ════
    const route = spec.line;
    const st = [0];
    for (let k = 1; k < route.length; k++) st.push(st[k - 1] + Math.hypot(route[k].x - route[k - 1].x, route[k].y - route[k - 1].y));
    const dirOf = (k) => {
      const kk = Math.max(0, Math.min(route.length - 2, k));
      const dx = route[kk + 1].x - route[kk].x;
      const dy = route[kk + 1].y - route[kk].y;
      const l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    };
    const along = (p, k) => {
      const kk = Math.max(0, Math.min(route.length - 2, k));
      const d = dirOf(kk);
      return st[kk] + (p.x - route[kk].x) * d.x + (p.y - route[kk].y) * d.y;
    };
    const endSeat = route[route.length - 1].seat === true;
    const sEnd = st[st.length - 1];
    const sideOf = (p) => sEnd - ((p.x - seat.x) * seat.face[0] + (p.y - seat.y) * seat.face[1]);
    const projP = endSeat ? sideOf : (p) => along(p, spec.pSeg ?? route.length - 2);
    const projC = (p) => along(p, spec.cSeg ?? 0);
    const STOW = (G.hangTop - G.foot) * G.stowed;
    const BELOW = G.platTop - G.foot;
    const ABOVE = G.formedTop - G.platTop;
    const CORE = 0.16;
    const seatBoxes = seatRect ? furn.filter((b) => b.cx >= seatRect.x0 - 0.05 && b.cx <= seatRect.x1 + 0.05 && b.cy >= seatRect.y0 - 0.05 && b.cy <= seatRect.y1 + 0.05) : [];
    const showCat = CB && !spec.hideCatInSection;
    const fixedPts = (b) => b.est.filter((_, k) => b.fix[k] !== 'none');
    const boxSpan = (b) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => projP({ x: b.cx + u * b.hx * b.c + v * b.hy * b.s, y: b.cy - u * b.hx * b.s + v * b.hy * b.c }));
    const sMin = Math.min(-L.platR - 0.35, ...(showCat ? fixedPts(CB).map((p) => projC(p) - 0.15) : []), ...(PB ? fixedPts(PB).map((p) => projP(p) - 0.2) : []));
    const sMax = Math.max(sEnd + (endSeat ? 0.55 : L.platR + 0.35), ...(PB ? fixedPts(PB).map((p) => projP(p) + 0.2) : []), ...seatBoxes.flatMap((b) => boxSpan(b).map((v) => v + 0.05)));
    const section = (x, y, w, h, mode) => {
      const es = Math.min(w / (sMax - sMin), (h - 22) / G.ceiling);
      const x0 = x + (w - (sMax - sMin) * es) / 2;
      const ey = y + 8 + G.ceiling * es;
      const EX = (sv) => x0 + (sv - sMin) * es;
      const EZ = (z) => ey - z * es;
      const R = (s0, s1, z0, z1, attrs) => `<rect x="${f1(EX(Math.min(s0, s1)))}" y="${f1(EZ(z1))}" width="${f1(Math.abs(s1 - s0) * es)}" height="${f1((z1 - z0) * es)}" ${attrs}/>`;
      let s = `<line x1="${f1(EX(sMin))}" y1="${f1(ey)}" x2="${f1(EX(sMax))}" y2="${f1(ey)}" stroke="${INK}" stroke-width="1.1"/><line x1="${f1(EX(sMin))}" y1="${f1(EZ(G.ceiling))}" x2="${f1(EX(sMax))}" y2="${f1(EZ(G.ceiling))}" stroke="${INK}" stroke-width="1.1"/>`;
      for (const b of seatBoxes) {
        const cs = boxSpan(b);
        s += R(Math.min(...cs), Math.max(...cs), b.z0, b.z1, `fill="none" stroke="${FAINT}" stroke-width="0.9"`);
      }
      const stowed = (sc, attrs) => R(sc - 0.1, sc + 0.1, G.ceiling - G.stowGap - STOW, G.ceiling - G.stowGap, attrs);
      /** 上面一层在这条剖面上落在哪一边（−1 / +1；整圈 = 0） */
      const roofSide = (i, k) => {
        const rf = room.roofOf(i);
        if (!rf) return null;
        if (rf.toward === null) return { side: 0, upper: rf.upper };
        const d = dirOf(Math.min(k, route.length - 2));
        return { side: Math.cos(Math.atan2(d.y, d.x) - rf.toward) > 0 ? -1 : 1, upper: rf.upper };
      };
      const formed = (sc, top, col, fill, sw, op, rs) => {
        const up = rs ? rs.upper : top;
        let o = `<line x1="${f1(EX(sc))}" y1="${f1(EZ(G.ceiling))}" x2="${f1(EX(sc))}" y2="${f1(EZ(up + ABOVE))}" stroke="${col}" stroke-width="${sw}"/>`;
        o += R(sc - CORE / 2, sc + CORE / 2, top - BELOW, up + ABOVE, `fill="#fff" stroke="${col}" stroke-width="${sw * 0.8}"`);
        o += R(sc - L.platR, sc + L.platR, top - G.slabT, top, `fill="${fill}" fill-opacity="${op}" stroke="${col}" stroke-width="${sw}"`);
        if (rs) o += R(rs.side < 0 ? sc - L.platR : rs.side > 0 ? sc : sc - L.platR, rs.side < 0 ? sc : sc + L.platR, rs.upper - G.slabT, rs.upper, `fill="${fill}" fill-opacity="${op}" stroke="${col}" stroke-width="${sw}"`);
        return o;
      };
      const dimV = (sv, z0, z1, label, col, right = true) => {
        const xx = EX(sv);
        return `<line x1="${f1(xx)}" y1="${f1(EZ(z0))}" x2="${f1(xx)}" y2="${f1(EZ(z1))}" stroke="${col}" stroke-width="0.8"/><line x1="${f1(xx - 3)}" y1="${f1(EZ(z0))}" x2="${f1(xx + 3)}" y2="${f1(EZ(z0))}" stroke="${col}" stroke-width="0.8"/><line x1="${f1(xx - 3)}" y1="${f1(EZ(z1))}" x2="${f1(xx + 3)}" y2="${f1(EZ(z1))}" stroke="${col}" stroke-width="0.8"/>` + text(xx + (right ? 5 : -5), (EZ(z0) + EZ(z1)) / 2 + 3.5, label, { size: 9.5, mono: true, col, anchor: right ? 'start' : 'end', halo: true });
      };
      let tags = '';
      route.forEach((nd, k) => {
        if (nd.u === undefined) return;
        const i = nd.u;
        const sc = st[k];
        const mk = markOf(i);
        const top = topOf(i);
        const rs = roofSide(i, k);
        const acc = mk && accKind(mk.kind);
        if (isDown(i)) {
          const hold = mk?.kind === 'hold';
          s += formed(sc, top, hold ? ACC : INK, hold && mode === 'act' ? ACC : DOWN, hold ? 1.3 : 1, hold && mode === 'act' ? 0.16 : 1, rs);
          if (mk?.kind === 'bands' && mode !== 'read' && PB) {
            // 朝人的那半边台面：要收的带
            const toP = projP(pp) >= sc ? 1 : -1;
            const j = [...Array(BANDS).keys()].filter((q) => spec.bands.has(i * BANDS + q)).length;
            if (j) {
              s += R(toP > 0 ? sc + CORE / 2 : sc - L.platR, toP > 0 ? sc + L.platR : sc - CORE / 2, top - G.slabT, top, `fill="#fff" stroke="${ACC}" stroke-width="1.3" ${mode === 'act' ? '' : 'stroke-dasharray="3 2"'}`);
              if (mode === 'act') s += upArrow(EX(sc + toP * (L.platR - 0.08)), EZ(top) - 3, 26, ACC);
            }
          }
        } else if (mk?.kind === 'drop') {
          if (mode === 'act') {
            s += stowed(sc, `fill="none" stroke="${ACC}" stroke-width="1" stroke-dasharray="3 2"`);
            s += formed(sc, top, ACC, ACC, 1.3, 0.16, rs);
            const a0 = EZ(G.ceiling - G.stowGap - STOW) + 4;
            s += downArrow(EX(sc + 0.55 * L.platR), a0, EZ(rs ? rs.upper : top) - 3 - a0, ACC);
            // 尺寸线放在离相邻那一站远的一侧
            const dPrev = k > 0 ? st[k] - st[k - 1] : Infinity;
            const dNext = k < route.length - 1 ? st[k + 1] - st[k] : Infinity;
            const right = dNext >= dPrev;
            s += dimV(sc + (right ? 1 : -1) * (L.platR + 0.1), 0, top, n2(top), ACC, right);
            if (rs) s += dimV(sc + (right ? 1 : -1) * (L.platR + 0.42), 0, rs.upper, n2(rs.upper), ACC, right);
          } else s += stowed(sc, `fill="#fff" stroke="${ACC}" stroke-width="1.2"`);
        } else if (mk?.kind === 'deny') {
          s += stowed(sc, `fill="#fff" stroke="${ACC}" stroke-width="1.2"`);
          if (mode !== 'read') {
            // 落下以后的位置（虚线）
            s += `<line x1="${f1(EX(sc))}" y1="${f1(EZ(G.ceiling - G.stowGap - STOW))}" x2="${f1(EX(sc))}" y2="${f1(EZ(top))}" stroke="${ACC}" stroke-width="0.8" stroke-dasharray="1.5 3"/>`;
            // 沿这条线，台面伸到哪：朝下一个点的那一侧取台角（对角方向）或台边
            const next = route[k + 1] ?? route[k - 1];
            const a = Math.atan2(next.y - nd.y, next.x - nd.x);
            const reachA = L.platR / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
            const dirS = route[k + 1] ? 1 : -1;
            s += R(sc - dirS * L.platR, sc + dirS * reachA, top - G.slabT, top, `fill="url(#hs${c.no})" stroke="${ACC}" stroke-width="1.1" stroke-dasharray="1.5 3" stroke-linecap="round"`);
            if (mode === 'act') s += cross(EX(sc), EZ(G.ceiling - G.stowGap - STOW) + 13, 5, ACC, 1.6);
          }
        } else if (mk?.kind === 'unknown') {
          s += stowed(sc, `fill="#fff" stroke="${INK}" stroke-width="1" stroke-dasharray="1.5 2.5" stroke-linecap="round"`);
          if (mode !== 'read') s += text(EX(sc), EZ(G.ceiling - G.stowGap - STOW) + 18, '?', { size: 14, anchor: 'middle', mono: true });
        } else s += stowed(sc, mk ? `fill="#fff" stroke="${INK}" stroke-width="1" stroke-dasharray="1.5 2.5" stroke-linecap="round"` : `fill="#fff" stroke="${MUTE}" stroke-width="0.8"`);
        tags += unitTag(EX(sc) - tagW(no(i)) / 2, EZ(G.ceiling) - 17, no(i), !!acc);
      });
      s += tags;
      // 人与猫：画面解出来的关键点
      const skel = (b, at, links, sw, r) => {
        let o = '';
        for (const [a, q] of links) if (b.fix[a] !== 'none' && b.fix[q] !== 'none') o += `<line x1="${f1(EX(at(b.est[a])))}" y1="${f1(EZ(b.est[a].z))}" x2="${f1(EX(at(b.est[q])))}" y2="${f1(EZ(b.est[q].z))}" stroke="${INK}" stroke-width="${sw}"/>`;
        b.est.forEach((p, k) => {
          if (b.fix[k] !== 'none') o += `<circle cx="${f1(EX(at(p)))}" cy="${f1(EZ(p.z))}" r="${r}" fill="${INK}"/>`;
        });
        return o;
      };
      if (PB) s += skel(PB, projP, V.PERSON_LINKS, 1.2, 1.5);
      if (showCat) s += skel(CB, projC, V.CAT_LINKS, 1.1, 1.3);
      if (mode === 'read') {
        if (PB && PR.hipZ !== null) {
          // 胯有多高：低于门槛读成坐
          const hs = projP({ x: (PB.est[9].x + PB.est[12].x) / 2, y: (PB.est[9].y + PB.est[12].y) / 2 });
          const left = hs - sMin > sMax - hs;
          const lx = EX(hs + (left ? -0.6 : 0.6));
          s += `<line x1="${f1(lx)}" y1="${f1(EZ(SV.SOLVE.sitHip))}" x2="${f1(EX(hs) + (left ? 8 : -8))}" y2="${f1(EZ(SV.SOLVE.sitHip))}" stroke="${MUTE}" stroke-width="0.8" stroke-dasharray="4 3"/>` + text(lx + (left ? -3 : 3), EZ(SV.SOLVE.sitHip) + 3.5, n2(SV.SOLVE.sitHip), { size: 9.5, mono: true, col: MUTE, anchor: left ? 'end' : 'start' });
          s += `<circle cx="${f1(EX(hs))}" cy="${f1(EZ(PR.hipZ))}" r="4" fill="none" stroke="${INK}" stroke-width="1"/>` + text(EX(hs) + (left ? -7 : 7), EZ(PR.hipZ) + (PR.hipZ < SV.SOLVE.sitHip ? 14 : -5), n2(PR.hipZ), { size: 9.5, mono: true, halo: true, anchor: left ? 'end' : 'start' });
        }
        if (showCat && CR.unit >= 0) {
          const k = route.findIndex((nd) => nd.u === CR.unit);
          if (k >= 0) s += dimV(st[k] - L.platR - 0.1, 0, topOf(CR.unit), n2(topOf(CR.unit)), INK, false);
        }
      }
      if (mode === 'judge') {
        if (spec.rings && endSeat) {
          const yb = ey + 9;
          s += `<path d="M${f1(EX(sEnd - C.BAND.far))},${f1(yb - 3)} V${f1(yb)} H${f1(EX(sEnd - C.CAT_NEAR))} V${f1(yb - 3)}" fill="none" stroke="${INK}" stroke-width="0.9"/><line x1="${f1(EX(sEnd))}" y1="${f1(ey + 2)}" x2="${f1(EX(sEnd))}" y2="${f1(yb + 2)}" stroke="${INK}" stroke-width="0.9"/>`;
          s += text((EX(sEnd - C.BAND.far) + EX(sEnd - C.CAT_NEAR)) / 2, yb + 12, `${n1(C.CAT_NEAR)}–${n1(C.BAND.far)}`, { size: 9.5, mono: true, anchor: 'middle' });
        }
      }
      if (mode === 'act' && spec.path) {
        spec.path.slice(1).forEach((i, k) => (s += stepCircle(EX(st[k + 1]) - 13, EZ(G.ceiling - G.stowGap - STOW) + 11, k + 1, 6)));
        // 猫将要去的那一台：弧线
        const su = spec.marks[0].u;
        const k1 = route.findIndex((nd) => nd.u === su);
        const a = { x: EX(projC(CB.est[2])), y: EZ(CB.est[2].z) };
        const b = { x: EX(st[k1]), y: EZ(topOf(su)) - 4 };
        const q = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 26 };
        s += `<path d="M${f1(a.x)},${f1(a.y - 4)} Q${f1(q.x)},${f1(q.y)} ${f1(b.x - 3)},${f1(b.y - 3)}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>` + arrowHead(b.x, b.y, Math.atan2(b.y - q.y, b.x - q.x), INK, 6);
      }
      return s;
    };

    // ════ 三段各自的几行字 ════
    const LH = 18;
    const readRows = (x, y) => {
      let s = '';
      let k = 0;
      const yy = () => y + 13 + k++ * LH;
      if (!PB && !CB) return text(x, yy(), '人 0 · 猫 0', { size: 11 });
      if (PB) {
        const y1 = yy();
        s += glyphAt(PR.posture === 'sit' ? 'sit' : PR.posture === 'walk' ? 'walk' : 'stand', x + 8, y1 - 4, 17, INK) + text(x + 22, y1, `人 ${PB.n}`, { size: 11 }) + text(x + 58, y1, POSTURE[PR.posture], { size: 11, weight: 600 });
        const hip = PR.hipZ !== null ? `胯 ${mono(n2(PR.hipZ))} m` : `头 ${mono(n2(PR.headZ ?? 0))} m`;
        s += text(x + 80, y1, `${hip} · 速度 ${mono(n2(PR.speed))} m/s · ${PR.cams.length} 台看见`, { size: 10.5, raw: true });
        if (PR.seat !== null) s += text(x + 80, yy(), `在座位 ${PR.seat + 1} 上（差 ${mono(n2(PR.seatD))} m）`, { size: 10.5, raw: true });
        else if (PR.watching !== null && PR.gazeOff !== null) s += text(x + 80, yy(), `视线朝猫 ${CB?.n ?? ''}，偏 ${mono(String(degOf(PR.gazeOff)))}°，已 ${mono(n1(PR.watchFor))} s`, { size: 10.5, raw: true });
      }
      if (CB) {
        const y1 = yy();
        s += glyphAt('cat', x + 8, y1 - 4, 13, INK) + text(x + 22, y1, `猫 ${CB.n}`, { size: 11 }) + text(x + 58, y1, POSTURE[CR.posture] ?? '看不清', { size: 11, weight: 600 });
        const where = CR.unit >= 0 ? `第 ${no(CR.unit)} 台上` : CR.place === 'furniture' ? '家具上' : '地面';
        s += text(x + 80, y1, `背 ${mono(n2(CR.backZ ?? 0))} m · ${where} · ${CR.cams.length} 台看见`, { size: 10.5, raw: true });
      }
      return s;
    };
    const judgeRows = (x, y) => {
      let s = text(x, y + 16, spec.judge.name, { size: 12.5, weight: 600 });
      spec.judge.rows.forEach((r, k) => (s += text(x, y + 16 + (k + 1) * LH, r, { size: 10.5, raw: true })));
      return s;
    };
    const actRows = (x, y) => {
      let s = '';
      spec.act.rows.forEach((r, k) => {
        const yy = y + 16 + k * LH;
        let xx = x;
        if (r.tag !== undefined) {
          s += unitTag(x, yy - 11, no(r.tag), true);
          xx += tagW(no(r.tag)) + 6;
        }
        s += text(xx, yy, r.s, { size: k ? 10.5 : 11.5, col: r.mute ? '#666' : r.acc || r.tag !== undefined ? ACC : INK });
      });
      return s;
    };
    const legend = (ly) => {
      let lx = M;
      let g = `<line x1="${M}" y1="${ly - 20}" x2="${W - M}" y2="${ly - 20}" stroke="${INK}" stroke-width="0.6"/>`;
      const leg = (sym, label, w) => {
        g += sym(lx) + text(lx + 22, ly + 4, label, { size: 10.5, col: '#444' });
        lx += w;
      };
      leg((X0) => `<rect x="${X0 + 3}" y="${ly - 5}" width="10" height="10" fill="${INK}"/>`, '摄像头', 72);
      leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="2.2" fill="${INK}"/>`, '这台看见的关键点', 132);
      leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="2.2" fill="#fff" stroke="${INK}" stroke-width="0.8"/>`, '在画面里但被挡住', 134);
      leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="${DOWN}" stroke="${MUTE}" stroke-width="0.8"/>`, '落着的单元', 98);
      leg((X0) => `<rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="none" stroke="${FAINT}" stroke-width="0.9" stroke-dasharray="3 3"/>`, '收在天花板下的单元', 146);
      leg((X0) => `<rect x="${X0 - 17}" y="${ly - 6}" width="14" height="12" fill="none" stroke="${ACC}" stroke-width="1.3" stroke-dasharray="3 2"/><rect x="${X0 + 1}" y="${ly - 6}" width="14" height="12" fill="${ACC}" fill-opacity="0.16" stroke="${ACC}" stroke-width="1.4"/>`, '这一步涉及的单元', 134);
      leg((X0) => downArrow(X0 + 8, ly - 7, 14, ACC), '落下', 54);
      leg((X0) => cross(X0 + 8, ly, 5, ACC, 1.5), '不落', 54);
      leg((X0) => text(X0 + 8, ly + 4.5, '?', { size: 13, anchor: 'middle', mono: true }), '画面里读不出来', 118);
      leg((X0) => `<line x1="${X0}" y1="${ly}" x2="${X0 + 11}" y2="${ly}" stroke="${INK}" stroke-width="1" stroke-dasharray="4 3"/>` + arrowHead(X0 + 16, ly, 0, INK, 6), '将要去', 72);
      leg((X0) => `<circle cx="${X0 + 8}" cy="${ly}" r="6" fill="none" stroke="${INK}" stroke-width="0.8" stroke-dasharray="3 2"/>`, '判据的范围', 96);
      return g;
    };

    // ════ 拼成一张 ════
    let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f1(H)}" viewBox="0 0 ${W} ${f1(H)}"><rect width="${W}" height="${f1(H)}" fill="${PAPER}"/>`;
    g += `<defs><pattern id="hs${c.no}" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4.5" stroke="${ACC}" stroke-width="1"/></pattern></defs>`;
    const scene = VG.VIGNETTES?.find?.((v) => v.key === c.key)?.zh;
    g += text(M, 40, `${c.no}  ${spec.title}`, { size: 20, weight: 600 });
    g += text(M, 64, `特写的场景 ${c.key}${scene ? `（${scene}）` : ''} · 第 ${n1(run.t)} s 的同一刻 · 小样放在 8×8 房间的第 ${rowsOf[0]}–${rowsOf[rowsOf.length - 1]} 行、第 ${colsOf[0]}–${colsOf[colsOf.length - 1]} 列 · 摄像头在四个上角，离地 ${S.CAM.H} m`, { size: 11.5, col: '#555' });
    g += text(W - M, 64, `对照脚本：${spec.compare}`, { size: 10.5, col: '#555', anchor: 'end' });
    g += head(xs[0], TOP, W1, '01', '感知 · 四台摄像头的画面');
    g += head(xs[1], TOP, PS, '02', '感知 · 解出的位置与状态');
    g += head(xs[2], TOP, PS, '03', '理解');
    g += head(xs[3], TOP, PS, '04', '干预');
    [0, 1, 2, 3].forEach((ci) => {
      const ix = xs[0] + (ci % 2) * (IW + IG);
      const iy = by + Math.floor(ci / 2) * (IH + IG);
      g += camImage(ci, ix, iy, IW);
    });
    const sy = by + PS + ROWS;
    g += roomPlan(xs[1], by, PS) + readRows(xs[1], by + PS + 4) + section(xs[1], sy, PS, SECH, 'read');
    g += zoomPlan(xs[2], by, PS, 'judge') + judgeRows(xs[2], by + PS + 4) + section(xs[2], sy, PS, SECH, 'judge');
    g += zoomPlan(xs[3], by, PS, 'act') + actRows(xs[3], by + PS + 4) + section(xs[3], sy, PS, SECH, 'act');
    g += text(xs[1], sy + SECH + 27, '下：剖面，沿平面上涉及的几台展开', { size: 9.5, col: MUTE });
    g += text(xs[2], sy + SECH + 27, '上：小样那一块放大', { size: 9.5, col: MUTE });
    for (let k = 0; k < 3; k++) g += gapArrow(xs[k + 1] - GAP + 9, by + PS / 2);
    g += legend(H - 26);
    g += `</svg>`;
    writeFileSync(join(OUT, `${spec.file}.svg`), g);
    try {
      await svgToPng(g, W, Math.ceil(H), join(OUT, `${spec.file}.png`));
    } catch (e) {
      console.log('（没有 playwright，只出 SVG）', e.message);
    }
    const fact = {
      no: c.no,
      key: c.key,
      file: spec.file,
      t: +run.t.toFixed(2),
      firedAt: run.firedAt === null ? null : +run.firedAt.toFixed(2),
      patch: patch.map(no),
      script: Object.fromEntries(Object.entries(script).map(([k, v]) => [k, v.map(no)])),
      people: judge.people.map((p) => ({ n: p.n, posture: p.posture, hipZ: p.hipZ === null ? null : +p.hipZ.toFixed(2), speed: +p.speed.toFixed(2), seat: p.seat === null ? null : p.seat + 1, watching: p.watching, gazeOffDeg: p.gazeOff === null ? null : degOf(p.gazeOff), gazeD: p.gazeD === null ? null : +p.gazeD.toFixed(2), watchFor: +p.watchFor.toFixed(2), gazeFrom: p.gazeFrom, cams: p.cams.map((k) => k + 1), ok: p.ok })),
      cats: judge.cats.map((k) => ({ n: k.n, posture: k.posture, place: k.place, unit: k.unit >= 0 ? no(k.unit) : null, backZ: k.backZ === null ? null : +k.backZ.toFixed(2), cams: k.cams.map((q) => q + 1), ok: k.ok })),
      hits: judge.hits.map((h) => ({ row: h.row, act: h.act, units: h.units.map(no), ...(h.path ? { path: h.path.map(no) } : {}), ...(h.gap !== undefined ? { gap: +h.gap.toFixed(3) } : {}), ...(h.bands ? { bands: h.bands.length, held: h.held.length } : {}), ...(h.tie !== undefined ? { tie: h.tie } : {}) })),
      idle: judge.idle.map(no),
      firstAt: Object.fromEntries([...judge.firstAt].map(([k, v]) => [k, +v.toFixed(2)])),
      ...(spec.facts ?? {}),
    };
    console.log(JSON.stringify(fact));
    if (WEB) {
      // 案例页那张图：四幅画面排成一排，下面是整间房的平面、判据、干预三张（剖面不上页面）。字由页面排，这里只给片段和两种语言的句子
      const readText = () => {
        if (!PB && !CB) return [];
        const rows = [];
        if (PB) {
          const items = [PR.hipZ !== null ? T(`胯 ${mono(n2(PR.hipZ))} m`, `hips at ${mono(n2(PR.hipZ))} m`) : T(`头 ${mono(n2(PR.headZ ?? 0))} m`, `head at ${mono(n2(PR.headZ ?? 0))} m`), T(`速度 ${mono(n2(PR.speed))} m/s`, `speed ${mono(n2(PR.speed))} m/s`), T(`${PR.cams.length} 台摄像头看见`, `seen by ${plural(PR.cams.length, 'camera')}`)];
          if (PR.seat !== null) items.push(T(`在座位 ${PR.seat + 1} 上（差 ${mono(n2(PR.seatD))} m）`, `on seat ${PR.seat + 1} (off by ${mono(n2(PR.seatD))} m)`));
          else if (PR.watching !== null && PR.gazeOff !== null) items.push(T(`视线朝着猫，偏 ${mono(String(degOf(PR.gazeOff)))}°，已 ${mono(n1(PR.watchFor))} s`, `looking toward the cat, off by ${mono(String(degOf(PR.gazeOff)))}°, for ${mono(n1(PR.watchFor))} s`));
          rows.push({ who: T('访客', 'Visitor'), state: { walk: T('走', 'walking'), stand: T('站', 'standing'), sit: T('坐', 'seated') }[PR.posture] ?? T('看不清', 'unclear'), items });
        }
        if (CB) {
          const where = CR.unit >= 0 ? T(`在第 ${no(CR.unit)} 台上`, `on unit ${no(CR.unit)}`) : CR.place === 'furniture' ? T('在家具上', 'on furniture') : T('在地面', 'on the floor');
          rows.push({ who: T('猫', 'Cat'), state: { walk: T('走', 'walking'), stand: T('站', 'standing'), sit: T('坐', 'sitting'), lie: T('趴', 'lying') }[CR.posture] ?? T('看不清', 'unclear'), items: [T(`背 ${mono(n2(CR.backZ ?? 0))} m`, `back at ${mono(n2(CR.backZ ?? 0))} m`), where, T(`${CR.cams.length} 台摄像头看见`, `seen by ${plural(CR.cams.length, 'camera')}`)] });
        }
        return rows;
      };
      // 片段按页面上显示的大小画（四幅画面一排、三张平面一排，各约 240 / 320 宽），字才是原大
      const CW = 244;
      const RS = 320;
      const ZS = 320;
      const frag = (svgPart, w, h) => ({ w, h: +h.toFixed(1), svg: toWeb(svgPart, `cc${c.no}-`) });
      WD = true;
      const web = {
        no: c.no,
        key: c.key,
        t: +run.t.toFixed(2),
        cams: [0, 1, 2, 3].map((ci) => frag(camImage(ci, 0, 0, CW), CW, CW / AR)),
        room: frag(roomPlan(0, 0, RS), RS, RS),
        judge: frag(zoomPlan(0, 0, ZS, 'judge'), ZS, ZS),
        act: frag(zoomPlan(0, 0, ZS, 'act'), ZS, ZS),
        text: {},
      };
      WD = false;
      for (const lang of ['zh', 'en']) {
        WT = lang;
        const sp = buildSpec();
        web.text[lang] = { title: sp.title, read: readText(), judge: sp.judge, act: sp.act.rows.map((r) => ({ s: r.s, ...(r.tag !== undefined ? { tag: no(r.tag) } : {}), ...(r.acc ? { acc: true } : {}), ...(r.mute ? { mute: true } : {}) })) };
        WT = null;
      }
      writeFileSync(join(WEBOUT, `${c.no}.json`), JSON.stringify(web) + '\n');
    }
    return fact;
  };

  for (const c of X.CAMERA_CASES) {
    if (ONLY && ONLY !== c.no) continue;
    facts.push(await sheet(c));
  }
  if (!ONLY) writeFileSync(join(OUT, 'facts.json'), JSON.stringify(facts, null, 1) + '\n');
  console.log(`→ ${OUT}`);
} finally {
  await server.close();
}
