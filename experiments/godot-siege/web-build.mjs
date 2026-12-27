// Test-only access to the existing effects switch and a fixed time step for separate image captures.

import path from 'node:path';
import { build } from 'vite';

const hook = {
  name: 'siege-capture',
  enforce: 'pre',
  transform(src, id) {
    if (id.endsWith('/render/bake.ts'))
      return `${src}\nObject.assign(window,{duelPaint:key=>key==='needles'?{tx:TX.needles,layer:0}:groundLayer(key)});`;
    if (id.endsWith('/world/splat.ts')) return `${src}\nObject.assign(window,{duelSplat:splatAt});`;
    if (id.endsWith('/trees/trees.ts'))
      return `${src}\nObject.assign(window,{duelPine:distant.fol,duelTrees:()=>[PINE_H,trees.filter(
       t=>Math.abs(t.x)<150&&Math.abs(t.z)<100).map(t=>[
       t.x,groundH(t.x,t.z),t.z,t.s,t.rot,t.dead])]});`;
    if (id.endsWith('/calamity/match-view.ts')) return `${src}\nObject.assign(window,{duelKit:kit});`;
    if (id.endsWith('/calamity/view.ts')) return `${src}\nObject.assign(window,{duelActors:HUNTERS,duelEvents:ARENA});`;
    if (id.endsWith('/app/engine.ts'))
      return src
        .replace(
          'function frame(rdt: number): void {',
          `
 function frame(rdt: number): void {
 if (window.duelManual) {
   if (!window.duelNext) return;
   window.duelNext=false;
   rdt=0.05;
 }`,
        )
        .replace('const hs = !SESSION.started', 'const hs = window.duelManual || !SESSION.started');
  },
};
await build({
  configFile: path.resolve('games/bastion3d/vite.config.ts'),
  logLevel: 'warn',
  plugins: [hook],
  build: { outDir: path.resolve('shots/duel/web') },
});
