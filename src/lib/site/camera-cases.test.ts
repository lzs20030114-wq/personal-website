import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CAMERA_FIRST, CAMERA_TABS, cameraCaseUrl, cameraNames, type CameraCaseData } from './camera-cases';

/**
 * 九个情形里摄像头的输入（CameraCases）的守门。最可能出的事故：重出九张图以后页面的数据没跟着重出（时刻对不上）；
 * 片段里漏换了颜色或留了中文，英文页上露出来；中英两份句子条数不一样。
 */
const CJK = /[㐀-鿿　-〿＀-￯]/;
const root = process.cwd();
const load = (no: string): CameraCaseData => JSON.parse(readFileSync(join(root, 'public', cameraCaseUrl(no)), 'utf8')) as CameraCaseData;
const facts = JSON.parse(readFileSync(join(root, '项目二_感知层/rule-camera/facts.json'), 'utf8')) as { no: string; key: string; t: number }[];

describe('案例页 · 九个情形里摄像头的输入', () => {
  it('九份数据都在，与九张图同一刻；页面上的九个名字一一对上，英文名里没有中文', () => {
    const dir = join(root, 'public/work/letting-agent/cameras');
    expect(readdirSync(dir).sort()).toEqual(CAMERA_TABS.map((k) => `${k.no}.json`));
    expect(facts.map((f) => f.no)).toEqual(CAMERA_TABS.map((k) => k.no));
    expect(CAMERA_TABS.some((k) => k.no === CAMERA_FIRST)).toBe(true);
    for (const k of CAMERA_TABS) {
      expect(existsSync(join(root, 'public', cameraCaseUrl(k.no))), k.no).toBe(true);
      const d = load(k.no);
      const f = facts.find((q) => q.no === k.no)!;
      expect([d.no, d.key, d.t], k.no).toEqual([f.no, f.key, f.t]);
      expect(k.name.zh.trim() && k.name.en.trim(), k.no).not.toBe('');
      expect(CJK.test(k.name.en), k.name.en).toBe(false);
    }
  });

  it('片段：四幅画面加三张平面，颜色都是页面的变量，不带中文，名字只留记号，id 带这一份的前缀', () => {
    for (const k of CAMERA_TABS) {
      const d = load(k.no);
      expect(d.cams.length, k.no).toBe(4);
      for (const f of [...d.cams, d.room, d.judge, d.act]) {
        expect(f.w > 0 && f.h > 0, k.no).toBe(true);
        expect(/"#[0-9a-f]{3,8}"/i.test(f.svg), `${k.no}: 颜色没换成变量`).toBe(false);
        expect(f.svg.includes('font-family'), k.no).toBe(false);
        expect(CJK.test(f.svg), `${k.no}: 片段里有中文`).toBe(false);
        for (const m of f.svg.matchAll(/\bid="([^"]+)"/g)) expect(m[1].startsWith(`cc${k.no}-`), `${k.no}: ${m[1]}`).toBe(true);
        for (const m of f.svg.matchAll(/url\(#([^)]+)\)/g)) expect(m[1].startsWith(`cc${k.no}-`), `${k.no}: ${m[1]}`).toBe(true);
        expect(cameraNames(f.svg, 'en').includes('@'), k.no).toBe(false);
        expect(CJK.test(cameraNames(f.svg, 'en')), k.no).toBe(false);
      }
    }
  });

  it('句子：中英两份条数相同、涉及的单元相同，英文里没有中文', () => {
    for (const k of CAMERA_TABS) {
      const { zh, en } = load(k.no).text;
      expect(CJK.test(JSON.stringify(en)), `${k.no}: ${JSON.stringify(en).match(CJK)?.[0]}`).toBe(false);
      for (const t of [zh, en]) {
        expect(t.title.trim(), k.no).not.toBe('');
        expect(t.judge.name.trim(), k.no).not.toBe('');
        expect(t.judge.rows.length, k.no).toBeGreaterThan(0);
        expect(t.act.length, k.no).toBeGreaterThan(0);
      }
      expect(en.read.length, k.no).toBe(zh.read.length);
      en.read.forEach((r, i) => expect(r.items.length, k.no).toBe(zh.read[i].items.length));
      expect(en.judge.rows.length, k.no).toBe(zh.judge.rows.length);
      expect(en.act.map((r) => [r.tag, r.acc, r.mute]), k.no).toEqual(zh.act.map((r) => [r.tag, r.acc, r.mute]));
      // 读数里的数两边一样
      const nums = (s: string) => [...s.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]);
      expect(nums(JSON.stringify(en)), k.no).toEqual(nums(JSON.stringify(zh)));
    }
  });

  it('两份正文各放一次，位置相同', () => {
    const at = (file: string) => {
      const s = readFileSync(join(root, file), 'utf8');
      return [...s.matchAll(/<(SightRays|CameraCases)\b[^>]*?\bid="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`);
    };
    const en = at('content/work/letting-agent/index.mdx');
    expect(en).toEqual(at('content/work/letting-agent/index.zh.mdx'));
    expect(en.map((s) => s.split(' ')[0])).toEqual(['SightRays', 'CameraCases']);
  });
});
