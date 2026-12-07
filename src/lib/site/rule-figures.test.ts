import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { RULE_DATA, RULE_FIGURES, RULE_LEGEND, ruleImg } from './rule-figures';

/**
 * 规则图（RuleFigure）的守门。最可能出的事故：重出线稿之后格数或尺寸变了、字没跟上；
 * 中英两侧正文引用的不是同样几张（content.test 只比插槽编号）；英文里混进中文。
 */
const CJK = /[㐀-鿿　-〿＀-￯]/;
const setsIn = (file: string): string[] =>
  [...readFileSync(join(process.cwd(), file), 'utf8').matchAll(/<RuleFigure\b[^>]*?\bset="([^"]+)"/g)].map((m) => m[1]);

describe('案例页的规则图', () => {
  it('中英两侧正文引用同样几张、顺序相同，每张都有数据，没有没人引用的', () => {
    const EN = setsIn('content/work/letting-agent/index.mdx');
    const ZH = setsIn('content/work/letting-agent/index.zh.mdx');
    expect(ZH).toEqual(EN);
    expect(EN.length).toBeGreaterThan(0);
    expect([...EN].sort()).toEqual(Object.keys(RULE_FIGURES).sort());
  });

  it('每张：格数与出图的数据对得上，字中英齐全，英文里不混中文，图例都认识', () => {
    for (const [name, f] of Object.entries(RULE_FIGURES)) {
      const d = RULE_DATA.rows[f.row];
      expect(d, name).toBeDefined();
      expect(f.panels.length, name).toBe(d.panels.length);
      expect(RULE_DATA.icons[d.pose], name).toContain('<svg');
      for (const bi of [f.state, f.title, ...(f.judge ? [f.judge] : []), f.caption, ...f.panels.flatMap((p) => [p.stage, p.cap])]) {
        expect(bi.en.trim(), name).not.toBe('');
        expect(bi.zh.trim(), name).not.toBe('');
        expect(CJK.test(bi.en), `${name}: ${bi.en}`).toBe(false);
      }
      for (const k of f.legend) expect(RULE_LEGEND[k], `${name}: ${k}`).toBeDefined();
    }
    for (const bi of Object.values(RULE_LEGEND)) expect(CJK.test(bi.en), bi.en).toBe(false);
  });

  it('每格的线稿都在，尺寸与数据一致；记号与平面图是矢量、颜色走变量、不带句子', async () => {
    for (const d of Object.values(RULE_DATA.rows)) {
      for (const p of d.panels) {
        const file = join(process.cwd(), 'public', ruleImg(p.file));
        expect(existsSync(file), file).toBe(true);
        const m = await sharp(file).metadata();
        expect([m.width, m.height], file).toEqual([p.w, p.h]);
        expect(p.overlay.startsWith(`<svg class="ov" viewBox="0 0 ${p.w} ${p.h}">`), p.file).toBe(true);
        // 第一张只讲单元自己的动作，不配平面图
        if (p.plan) expect(p.plan.startsWith('<svg class="rf-plan"'), p.file).toBe(true);
        for (const s of [p.overlay, p.plan]) {
          // 页面定颜色：出图时不能把图版的黑白写死
          expect(/#(?:181818|fff|929292|c9c9c9|e5e5e5|ececec|b4b4b4)\b/i.test(s), p.file).toBe(false);
          // 图上只有记号和数（0.37 m、3 s、①），没有中文
          expect(CJK.test(s), p.file).toBe(false);
        }
      }
    }
  });
});
