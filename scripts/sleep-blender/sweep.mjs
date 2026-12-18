import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
const here = '/home/user/personal-website/scripts/sleep-blender';
const tmp = mkdtempSync(join(tmpdir(), 'sw-'));
const fj = join(tmp, 'f.json'), sj = join(tmp, 's.json');
execFileSync(process.execPath, [join(here, '../sleep-backrest/frame.mjs'), fj], { stdio: 'ignore' });
execFileSync(process.execPath, [join(here, '../sleep-backrest/shell-trial.mjs'), sj], { stdio: 'ignore' });
const F = JSON.parse(readFileSync(fj, 'utf8')), S = JSON.parse(readFileSync(sj, 'utf8'));
await build({ configFile: false, logLevel: 'warn', root: join(here, '../..'), build: { outDir: tmp, emptyOutDir: false, minify: false, lib: { entry: join(here, 'export-entry.ts'), formats: ['es'], fileName: () => 'entry.mjs' } } });
const { exportAll } = await import(pathToFileURL(join(tmp, 'entry.mjs')).href);
const poses = [];
for (let k = 0; k <= 10; k += 2.5) poses.push({ key: `k${k}`, pose: { knee: k, back: 0, tip: 0, lever: 0, pin: 0 }, act: '' });
for (let b = 0; b <= 30; b += 3) poses.push({ key: `b${b}`, pose: { knee: 10, back: b, tip: 0, lever: 0, pin: 0 }, act: 'back' });
for (let t = 0; t <= 20; t += 2) poses.push({ key: `t${t}`, pose: { knee: 10, back: 30, tip: t, lever: 1, pin: 1 }, act: 'tip' });
for (let t = 0; t <= 20; t += 4) poses.push({ key: `f${t}`, pose: { knee: 0, back: 0, tip: t, lever: 1, pin: 1 }, act: 'tip' });
const d = exportAll(F, S, poses, 9);
const nx = d.grid.xs.length, ny = d.grid.ys.length, L = d.levels;
const res = [];
for (const p of d.poses) {
  // field[k] flat array of nx*ny*3 ? figure layout
  const f = p.field;
  let xmax=-1e9,xmin=1e9,ymin=1e9,ymax=-1e9;
  const rows=[]; // per z-height bands: max |x| of mattress for points with z in bands
  const bands = {};
  for (let k=0;k<L.length;k++){ const a=f[k]; for(let i=0;i<a.length;i+=3){ const x=a[i],y=a[i+1],z=a[i+2]; xmax=Math.max(xmax,x); xmin=Math.min(xmin,x); ymin=Math.min(ymin,y); ymax=Math.max(ymax,y);
    const zb = Math.floor(z/20)*20; const key=zb; bands[key]=bands[key]||{xp:-1e9,xm:1e9,y0:1e9,y1:-1e9}; const B=bands[key]; B.xp=Math.max(B.xp,x); B.xm=Math.min(B.xm,x); B.y0=Math.min(B.y0,y); B.y1=Math.max(B.y1,y);} }
  // boards extents
  let bx=-1e9,bxm=1e9,by0=1e9,by1=-1e9,bz0=1e9;
  for (const b of p.boards) for (const v of b.V){ bx=Math.max(bx,v[0]); bxm=Math.min(bxm,v[0]); by0=Math.min(by0,v[1]); by1=Math.max(by1,v[1]); bz0=Math.min(bz0,v[2]);}
  // mechanism lowest
  let mz=1e9; for (const pt of p.parts) for (const pc of pt.pieces) for (const v of pc.V) mz=Math.min(mz,v[2]);
  res.push({key:p.key, xmax, xmin, ymin, ymax, bx, bxm, by0, by1, bz0, mz, bands});
}
writeFileSync('/tmp/claude-0/s/739343236827/scratchpad/sweep.json', JSON.stringify({grid:{nx,ny}, res}));
console.log('fieldlen', d.poses[0].field[0].length, nx*ny*3);
for (const r of res) console.log(r.key, 'mat x', r.xmin.toFixed(1), r.xmax.toFixed(1), 'y', r.ymin.toFixed(1), r.ymax.toFixed(1), '| board x', r.bxm.toFixed(1), r.bx.toFixed(1),'y',r.by0.toFixed(1),r.by1.toFixed(1),'zmin',r.bz0.toFixed(1),'| mech zmin', r.mz.toFixed(1));
// 床板（刚性）往外最远、按高度分层
for (const p of d.poses) if (['t10','t16','t20'].includes(p.key)) {
  const b = {};
  for (const bd of p.boards) for (const v of bd.V) { const k = Math.floor(v[2]/10)*10; b[k] = Math.min(b[k] ?? 1e9, v[0]); }
  console.log('boards', p.key, Object.keys(b).sort((a,c)=>a-c).map(k=>`${k}:${b[k].toFixed(0)}`).join(' '));
}
