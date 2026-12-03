// procedural texture baking on the GPU (albedo + height + roughness -> albedo / normal maps)
// and the triplanar PBR material that uses them. Everything is generated at load time, no image files.
import './render.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import * as THREE from 'three';
import { NOISE } from './util.js';
import { renderer } from './render.js';
export const BAKE_LIB =
  NOISE +
  /* glsl */ `
float hash1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
vec2 hash2v(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p)*43758.5453); }
// periodic gradient noise (period in lattice cells)
float pn(vec2 p, vec2 per){
  vec2 i = floor(p), f = fract(p), u = f*f*(3.0 - 2.0*f);
  float a = dot(hash2v(mod(i, per))*2.0 - 1.0, f);
  float b = dot(hash2v(mod(i + vec2(1.0, 0.0), per))*2.0 - 1.0, f - vec2(1.0, 0.0));
  float c = dot(hash2v(mod(i + vec2(0.0, 1.0), per))*2.0 - 1.0, f - vec2(0.0, 1.0));
  float d = dot(hash2v(mod(i + vec2(1.0, 1.0), per))*2.0 - 1.0, f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.5;
}
float pfbm(vec2 p, vec2 per, int oct){ float s = 0.0, a = 0.5; for (int i = 0; i < 7; i++){ if (i >= oct) break; s += a*pn(p, per); p *= 2.0; per *= 2.0; a *= 0.5; } return s; }
// periodic voronoi: x = F1, y = F2 - F1 (edge distance), z = cell hash
vec3 pvor(vec2 p, vec2 per){
  vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 o = vec2(float(x), float(y)), c = mod(i + o, per), r = o + hash2v(c)*0.8 + 0.1 - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; id = hash1(c + 0.37); } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id);
}
vec3 vary(vec3 c, float id, float amt){ return c * (1.0 + amt*(id - 0.5)*2.0); }
`;
// Each pattern defines: void pat(vec2 uv, out vec3 alb, out float h, out float r)   (uv in [0,1), must tile)
const PAT = {
  planks: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float rows = 6.0, y = uv.y*rows, row = floor(y), fy = fract(y);
    float x = uv.x*2.0 + hash1(vec2(row, 3.1)), seg = mod(floor(x), 2.0), fx = fract(x);
    float id = hash1(vec2(row, seg) + 7.0);
    float edge = smoothstep(0.0, 0.07, fy) * smoothstep(1.0, 0.93, fy) * smoothstep(0.0, 0.012, fx) * smoothstep(1.0, 0.988, fx);
    float grain = pfbm(vec2(uv.x*3.0, uv.y*rows*8.0) + id*13.0, vec2(3.0, rows*8.0), 5);
    float streak = pn(vec2(uv.x*2.0, uv.y*rows*30.0) + id*5.0, vec2(2.0, rows*30.0));
    vec3 c = vary(vec3(0.30, 0.19, 0.105), id, 0.35);
    c = mix(c, vec3(0.24, 0.22, 0.2), 0.35*smoothstep(0.2, 0.9, id));            // some boards weathered grey
    c *= 0.85 + 0.25*grain + 0.12*streak;
    vec3 kv = pvor(uv*vec2(4.0, 12.0), vec2(4.0, 12.0)); float knot = (1.0 - smoothstep(0.0, 0.09, kv.x)) * step(0.85, kv.z);
    c = mix(c, c*0.45, knot);
    float nail = (1.0 - smoothstep(0.012, 0.02, length((vec2(fract(x)*0.5, fy/rows) - vec2(0.02, 0.5/rows))*vec2(1.0, 2.0)))) ;
    c = mix(c, vec3(0.08, 0.07, 0.065), nail);
    alb = mix(vec3(0.035, 0.025, 0.018), c, edge);
    h = edge*(0.62 + 0.18*grain + 0.06*streak) - knot*0.1 + nail*0.2;
    r = 0.68 + 0.2*grain - nail*0.4;
  }`,
  timber: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float g = pfbm(vec2(uv.x*6.0, uv.y*1.0), vec2(6.0, 1.0), 4);
    float s = pn(vec2(uv.x*48.0, uv.y*3.0), vec2(48.0, 3.0));
    float crack = 1.0 - smoothstep(0.0, 0.035, abs(pfbm(vec2(uv.x*5.0, uv.y*2.0) + 3.0, vec2(5.0, 2.0), 3)));
    crack *= smoothstep(0.2, 0.5, pn(uv*vec2(3.0, 2.0) + 9.0, vec2(3.0, 2.0)));
    vec3 c = vec3(0.27, 0.17, 0.095) * (0.8 + 0.35*g + 0.15*s);
    alb = mix(c, vec3(0.03, 0.02, 0.015), crack*0.9);
    h = 0.6 + 0.2*g + 0.12*s - crack*0.5; r = 0.7 + 0.2*g;
  }`,
  bark: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    vec2 p = vec2(uv.x*10.0, uv.y*3.0);
    float w = pfbm(p*vec2(1.0, 1.0) + 2.0, vec2(10.0, 3.0), 3);
    float f = abs(pn(vec2(uv.x*10.0 + w*1.5, uv.y*1.5), vec2(10.0, 1.5)));
    float ridge = smoothstep(0.0, 0.35, f);
    float fine = pfbm(uv*vec2(40.0, 16.0), vec2(40.0, 16.0), 3);
    vec3 c = mix(vec3(0.05, 0.04, 0.035), vec3(0.2, 0.16, 0.12), ridge) * (0.85 + 0.3*fine);
    float moss = smoothstep(0.25, 0.6, pfbm(uv*vec2(4.0, 2.0) + 5.0, vec2(4.0, 2.0), 4)) * ridge;
    alb = mix(c, vec3(0.09, 0.13, 0.05), moss*0.7);
    h = ridge*0.8 + fine*0.15; r = 0.85;
  }`,
  bricks: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float rows = 6.0, y = uv.y*rows, row = floor(y), fy = fract(y);
    float x = uv.x*3.0 + hash1(vec2(row, 1.7))*0.9 + mod(row, 2.0)*0.5, cell = mod(floor(x), 3.0), fx = fract(x);
    float id = hash1(vec2(row, cell) + 2.0);
    float bw = 1.0/3.0, bh = 1.0/rows;
    float e = min(min(fx, 1.0 - fx)*bw*rows, min(fy, 1.0 - fy));   // distance to block edge in row units
    float n = pfbm(uv*8.0 + id*7.0, vec2(8.0), 5);
    float bevel = smoothstep(0.04, 0.22 + 0.1*n, e + 0.05*n);
    vec3 c = vary(vec3(0.29, 0.28, 0.26), id, 0.28) * vec3(1.0 + 0.08*(hash1(vec2(id, 4.0)) - 0.5), 1.0, 1.0 - 0.06*hash1(vec2(id, 9.0)));
    c *= 0.82 + 0.3*n;
    float chip = smoothstep(0.35, 0.6, pfbm(uv*16.0 + id, vec2(16.0), 3)) * bevel;
    vec3 mortar = vec3(0.12, 0.11, 0.095) * (0.8 + 0.4*n);
    float moss = smoothstep(0.3, 0.7, pfbm(uv*3.0 + 1.0, vec2(3.0), 4)) * (1.0 - bevel*0.6);
    alb = mix(mortar, c*(1.0 - 0.35*chip), bevel);
    alb = mix(alb, vec3(0.07, 0.1, 0.04), moss*0.55);
    h = bevel*(0.7 + 0.2*n) - chip*0.15; r = mix(0.95, 0.78 + 0.15*n, bevel);
  }`,
  shingles: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float rows = 10.0, y = uv.y*rows, row = floor(y), fy = fract(y);
    float x = uv.x*8.0 + mod(row, 2.0)*0.5, col = mod(floor(x), 8.0), fx = fract(x);
    float id = hash1(vec2(row, col) + 5.0);
    float round_ = length(vec2((fx - 0.5)*1.25, max(0.0, 0.35 - fy)*1.6));          // rounded lower edge
    float body = 1.0 - smoothstep(0.55, 0.62, round_);
    float side = smoothstep(0.0, 0.04, fx) * smoothstep(1.0, 0.96, fx);
    float n = pfbm(uv*vec2(16.0, 20.0) + id*3.0, vec2(16.0, 20.0), 4);
    vec3 c = vary(vec3(0.34, 0.12, 0.07), id, 0.3) * (0.8 + 0.3*n);
    float dirt = smoothstep(0.1, 0.6, pfbm(uv*3.0 + 4.0, vec2(3.0), 4));
    c = mix(c, vec3(0.1, 0.1, 0.07), dirt*0.5);
    float lap = smoothstep(0.0, 1.0, fy);                                              // tile thickens toward its lower edge
    alb = mix(vec3(0.03, 0.015, 0.01), c*(0.65 + 0.45*lap), body*side);
    h = body*side*(0.25 + 0.6*lap + 0.1*n); r = 0.62 + 0.25*n;
  }`,
  thatch: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float rows = 5.0, y = uv.y*rows, row = floor(y), fy = fract(y);
    float s1 = pn(vec2(uv.x*90.0, uv.y*rows*1.2 + row*3.0), vec2(90.0, rows*1.2));
    float s2 = pn(vec2(uv.x*45.0 + 7.0, uv.y*rows*0.8), vec2(45.0, rows*0.8));
    float strands = 0.5 + 0.5*s1*0.7 + 0.3*s2;
    float layer = smoothstep(0.0, 0.85, fy);
    float n = pfbm(uv*6.0, vec2(6.0), 4);
    vec3 c = mix(vec3(0.2, 0.15, 0.07), vec3(0.42, 0.34, 0.18), strands) * (0.75 + 0.35*n);
    c = mix(c, vec3(0.16, 0.16, 0.13), smoothstep(0.1, 0.5, n)*0.4);                 // grey weathering
    alb = c * (0.55 + 0.5*layer);
    h = layer*0.55 + strands*0.35; r = 0.95;
  }`,
  plaster: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*4.0, vec2(4.0), 6), n2 = pfbm(uv*12.0 + 3.0, vec2(12.0), 4);
    vec3 c = vec3(0.56, 0.51, 0.42) * (0.88 + 0.18*n + 0.06*n2);
    float stain = smoothstep(0.0, 0.7, pfbm(vec2(uv.x*6.0, uv.y*1.5) + 9.0, vec2(6.0, 1.5), 4)) * (1.0 - uv.y);
    c = mix(c, vec3(0.2, 0.18, 0.13), stain*0.5);
    vec3 v = pvor(uv*7.0, vec2(7.0)); float crack = (1.0 - smoothstep(0.0, 0.025, v.y)) * smoothstep(0.35, 0.6, pfbm(uv*5.0 + 2.0, vec2(5.0), 3));
    // patches where the plaster fell off and bricks show
    float hole = smoothstep(0.42, 0.47, pfbm(uv*3.0 + 11.0, vec2(3.0), 5));
    float by = uv.y*20.0, brow = floor(by), bx = uv.x*10.0 + mod(brow, 2.0)*0.5;
    float be = min(min(fract(bx), 1.0 - fract(bx))*2.0, min(fract(by), 1.0 - fract(by)));
    vec3 brick = vary(vec3(0.3, 0.13, 0.08), hash1(vec2(floor(bx), brow)), 0.3) * smoothstep(0.05, 0.15, be);
    alb = mix(mix(c, c*0.4, crack), brick, hole);
    h = mix(0.75 + 0.08*n2 - crack*0.3, 0.3*smoothstep(0.05, 0.15, be), hole); r = 0.92;
  }`,
  rock: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*4.0, vec2(4.0), 6); vec3 v = pvor(uv*5.0 + n*0.3, vec2(5.0));
    float crack = 1.0 - smoothstep(0.0, 0.04, v.y);
    vec3 c = vec3(0.24, 0.235, 0.22) * (0.75 + 0.35*n) * (0.9 + 0.2*v.z);
    float lichen = smoothstep(0.35, 0.55, pfbm(uv*9.0 + 3.0, vec2(9.0), 4));
    c = mix(c, vec3(0.17, 0.19, 0.1), lichen*0.5);
    alb = mix(c, vec3(0.04, 0.04, 0.035), crack*0.8); h = 0.6 + 0.3*n - crack*0.4; r = 0.85;
  }`,
  dirt: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*6.0, vec2(6.0), 6), n2 = pfbm(uv*24.0 + 5.0, vec2(24.0), 3);
    vec3 v = pvor(uv*22.0, vec2(22.0)); float peb = (1.0 - smoothstep(0.12, 0.26, v.x)) * step(0.8, v.z);
    vec3 v2 = pvor(uv*60.0 + 3.0, vec2(60.0)); float grit = (1.0 - smoothstep(0.1, 0.3, v2.x)) * step(0.75, v2.z);
    vec3 c = vec3(0.2, 0.15, 0.1) * (0.8 + 0.35*n + 0.1*n2);
    c = mix(c, vary(vec3(0.21, 0.19, 0.16), v.z, 0.4), peb);
    c = mix(c, c*0.75, grit*0.5);
    alb = c; h = 0.35 + 0.15*n + 0.08*n2 + peb*0.45*(1.0 - v.x*2.0) + grit*0.12; r = 0.92 - peb*0.15;
  }`,
  grass: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*5.0, vec2(5.0), 5);
    float b1 = pn(uv*vec2(140.0, 46.0), vec2(140.0, 46.0)), b2 = pn(uv*vec2(46.0, 140.0) + 3.0, vec2(46.0, 140.0));
    float blades = max(b1, b2)*0.5 + 0.5;
    float soil = smoothstep(0.15, 0.45, pfbm(uv*9.0 + 2.0, vec2(9.0), 4));
    vec3 g = mix(vec3(0.07, 0.1, 0.035), vec3(0.17, 0.19, 0.07), blades) * (0.8 + 0.4*n);
    g = mix(g, vec3(0.2, 0.18, 0.09), smoothstep(0.2, 0.6, n)*0.45);                  // dry patches
    alb = mix(g, vec3(0.16, 0.12, 0.08), soil*0.55);
    h = 0.4 + 0.35*blades*(1.0 - soil) + 0.1*n; r = 0.9;
  }`,
  mud: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*5.0, vec2(5.0), 6), n2 = pfbm(uv*18.0 + 1.0, vec2(18.0), 4);
    float wet = smoothstep(-0.05, 0.25, n);
    float track = smoothstep(0.08, 0.0, abs(pn(vec2(uv.x*3.0, uv.y*1.0) + 4.0, vec2(3.0, 1.0)))) * 0.6;
    vec3 c = mix(vec3(0.16, 0.11, 0.07), vec3(0.07, 0.05, 0.035), wet) * (0.85 + 0.25*n2);
    alb = c; h = 0.5 - wet*0.25 + n2*0.12 - track*0.2; r = mix(0.85, 0.32, wet);
  }`,
  cobble: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*6.0, vec2(6.0), 4);
    vec3 v = pvor(uv*9.0 + n*0.15, vec2(9.0));
    float stone = smoothstep(0.02, 0.16, v.y);
    vec3 c = vary(vec3(0.19, 0.18, 0.165), v.z, 0.35) * (0.8 + 0.3*n);
    vec3 gap = vec3(0.09, 0.075, 0.05) * (0.8 + 0.4*n);
    float moss = smoothstep(0.0, 0.5, n) * (1.0 - stone);
    alb = mix(mix(gap, vec3(0.08, 0.1, 0.04), moss*0.6), c, stone);
    h = stone*(0.55 + 0.35*smoothstep(0.0, 0.3, v.y)) + n*0.1; r = mix(0.95, 0.7, stone);
  }`,
  forest: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float n = pfbm(uv*5.0, vec2(5.0), 5);
    float nd1 = pn(uv*vec2(160.0, 22.0), vec2(160.0, 22.0)), nd2 = pn(uv*vec2(22.0, 160.0) + 4.0, vec2(22.0, 160.0));
    float needles = smoothstep(0.2, 0.6, max(nd1, nd2));
    vec3 c = mix(vec3(0.09, 0.06, 0.04), vec3(0.24, 0.14, 0.07), needles) * (0.8 + 0.35*n);
    c = mix(c, vec3(0.06, 0.08, 0.035), smoothstep(0.2, 0.6, n)*0.5);
    alb = c; h = 0.4 + needles*0.3 + n*0.15; r = 0.9;
  }`,
  // alpha textures (h = alpha)
  needles: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    // a fir branch along u (0 = trunk side, 1 = tip), stem at v = 0.5
    float u = uv.x, s = uv.y - 0.5, av = abs(s);
    float taper = (1.0 - smoothstep(0.55, 1.0, u)) * smoothstep(0.0, 0.08, u);
    float width = 0.46*(1.0 - 0.6*u)*taper + 0.02;
    float a = 0.0, tipc = 0.0;
    for (int k = 0; k < 3; k++){
      float ang = 0.85 + 0.22*float(k), sp = 0.012 + 0.003*float(k);
      float u0 = u - av/tan(ang) + float(k)*0.0057;
      float id = floor(u0/sp), f = fract(u0/sp);
      float jitter = hash1(vec2(id, float(k) + sign(s)));
      float dperp = abs(f - 0.5)*sp*sin(ang);
      float along = av/sin(ang);
      float len = width*(0.75 + 0.5*jitter);
      float th = 0.0042*(1.0 - along/max(len, 1e-3)*0.5);
      float nd = (1.0 - smoothstep(th*0.6, th, dperp)) * step(along, len) * step(0.0, u0) * step(u0, 1.0);
      a = max(a, nd); tipc = max(tipc, nd*smoothstep(0.4, 1.0, along/max(len, 1e-3)));
    }
    float fill = (1.0 - smoothstep(width*0.45, width*0.8, av)) * taper;
    a = max(a, fill*0.75);
    float stem = (1.0 - smoothstep(0.006, 0.01, av)) * step(u, 0.96);
    // secondary twigs
    float tw = 0.0;
    for (int k = 0; k < 4; k++){
      float tu = 0.18 + 0.2*float(k), ts = mod(float(k), 2.0)*2.0 - 1.0;
      vec2 d = vec2(u - tu, s*ts); float t = clamp(dot(d, vec2(0.6, 0.8)), 0.0, 0.25);
      float dd = length(d - t*vec2(0.6, 0.8)); tw = max(tw, 1.0 - smoothstep(0.003, 0.006, dd));
    }
    float n = pfbm(uv*vec2(8.0, 4.0), vec2(8.0, 4.0), 3);
    vec3 dark = vec3(0.045, 0.08, 0.04), light = vec3(0.15, 0.24, 0.09);
    alb = mix(dark, light, tipc*0.9 + 0.25*u) * (0.85 + 0.3*n);
    alb = mix(alb, vec3(0.1, 0.06, 0.035), max(stem, tw*0.8));
    h = max(a*taper, max(stem, tw)); r = 0.8;
  }`,
  blades: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    float a = 0.0, tip = 0.0;
    for (int k = 0; k < 14; k++){
      float fk = float(k), x0 = 0.06 + 0.88*hash1(vec2(fk, 1.0)), hgt = 0.45 + 0.55*hash1(vec2(fk, 2.0)), lean = (hash1(vec2(fk, 3.0)) - 0.5)*0.35;
      float t = uv.y/hgt; if (t > 1.0) continue;
      float x = x0 + lean*t*t, w = 0.022*(1.0 - t);
      float d = abs(uv.x - x); float m = 1.0 - smoothstep(w*0.7, w, d);
      if (m > a){ a = m; tip = t; }
    }
    alb = mix(vec3(0.03, 0.045, 0.015), vec3(0.2, 0.22, 0.08), tip) ; h = a; r = 0.9;
  }`,
  blood: `void pat(vec2 uv, out vec3 alb, out float h, out float r){
    vec2 p = uv - 0.5; float d = length(p);
    float n = pfbm(uv*6.0, vec2(6.0), 4);
    float body = 1.0 - smoothstep(0.2 + 0.12*n, 0.26 + 0.12*n, d);
    vec3 v = pvor(uv*14.0, vec2(14.0)); float drops = (1.0 - smoothstep(0.06, 0.12, v.x)) * step(0.7, v.z) * (1.0 - smoothstep(0.3, 0.48, d));
    h = max(body, drops); alb = vec3(0.12, 0.02, 0.012) * (0.7 + 0.5*n); r = 0.3;
  }`,
};
const _bakeScene = new THREE.Scene(),
  _bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const _bakeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
_bakeQuad.frustumCulled = false;
_bakeScene.add(_bakeQuad);
const _bakeVS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export function bakeTarget(size, mips = true) {
  const t = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    generateMipmaps: mips,
    minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  });
  t.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
export function bakePass(target, frag, uniforms = {}) {
  _bakeQuad.material = new THREE.ShaderMaterial({
    vertexShader: _bakeVS,
    fragmentShader: frag,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  renderer.setRenderTarget(target);
  renderer.render(_bakeScene, _bakeCam);
  renderer.setRenderTarget(null);
  _bakeQuad.material.dispose();
}
// returns { alb: texture (rgb = sqrt(albedo), a = height or alpha), nrm: texture (rgb = tangent normal, a = roughness) }
function bakeTex(name, size = 512, nstr = 3) {
  const src = BAKE_LIB + PAT[name] + `\nvarying vec2 vUv;\n`;
  const A = bakeTarget(size),
    Rr = bakeTarget(size, false),
    Nn = bakeTarget(size);
  bakePass(
    A,
    src +
      `void main(){ vec3 a; float h; float r; pat(vUv, a, h, r); gl_FragColor = vec4(sqrt(clamp(a, 0.0, 1.0)), clamp(h, 0.0, 1.0)); }`,
  );
  bakePass(
    Rr,
    src +
      `void main(){ vec3 a; float h; float r; pat(vUv, a, h, r); gl_FragColor = vec4(clamp(r, 0.0, 1.0), 0.0, 0.0, 1.0); }`,
  );
  bakePass(
    Nn,
    `uniform sampler2D tA; uniform sampler2D tR; uniform float uK; uniform float uTx; varying vec2 vUv;
    void main(){
      float l = texture2D(tA, vUv - vec2(uTx, 0.0)).a, rr = texture2D(tA, vUv + vec2(uTx, 0.0)).a;
      float d = texture2D(tA, vUv - vec2(0.0, uTx)).a, u = texture2D(tA, vUv + vec2(0.0, uTx)).a;
      vec3 n = normalize(vec3((l - rr)*uK, (d - u)*uK, 1.0));
      gl_FragColor = vec4(n*0.5 + 0.5, texture2D(tR, vUv).r);
    }`,
    {
      tA: { value: A.texture },
      tR: { value: Rr.texture },
      uK: { value: (nstr * size) / 256 },
      uTx: { value: 1 / size },
    },
  );
  Rr.dispose();
  return { alb: A.texture, nrm: Nn.texture, name };
}

// triplanar PBR material (world-space mapping, works with instancing and on any geometry without UVs)
const TRI_PARS = /* glsl */ `
uniform sampler2D tAlb; uniform sampler2D tNrm; uniform float uTpS; uniform vec2 uRough; uniform float uNStr; uniform float uAO;
varying vec3 vTpP; varying vec3 vTpN;
vec3 tpNW; float tpRough;
`;
export function triMat(T, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(...(o.tint ?? [1, 1, 1])),
    metalness: o.metal ?? 0,
    roughness: 1,
    side: o.side ?? THREE.FrontSide,
  });
  const U = {
    tAlb: { value: T.alb },
    tNrm: { value: T.nrm },
    uTpS: { value: o.scale ?? 1 },
    uRough: { value: new THREE.Vector2(...(o.rough ?? [0, 1])) },
    uNStr: { value: o.nstr ?? 1 },
    uAO: { value: o.ao ?? 0.45 },
  };
  m.userData.U = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTpP; varying vec3 vTpN;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec4 w = vec4(transformed, 1.0); vec3 nn = objectNormal;
          #ifdef USE_INSTANCING
            w = instanceMatrix * w; nn = mat3(instanceMatrix) * nn;
          #endif
          vTpP = (modelMatrix * w).xyz; vTpN = normalize(mat3(modelMatrix) * nn); }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + TRI_PARS)
      .replace(
        '#include <map_fragment>',
        `{
        vec3 wn = normalize(vTpN); vec3 bw = pow(abs(wn), vec3(4.0)); bw /= dot(bw, vec3(1.0));
        vec2 ux = vTpP.zy*uTpS, uy = vTpP.xz*uTpS, uz = vTpP.xy*uTpS;
        vec4 ax = texture2D(tAlb, ux), ay = texture2D(tAlb, uy), az = texture2D(tAlb, uz);
        vec4 a = ax*bw.x + ay*bw.y + az*bw.z;
        diffuseColor.rgb *= a.rgb*a.rgb * mix(1.0 - uAO, 1.0, a.a);
        vec4 nx = texture2D(tNrm, ux), ny = texture2D(tNrm, uy), nz = texture2D(tNrm, uz);
        tpRough = nx.a*bw.x + ny.a*bw.y + nz.a*bw.z;
        vec3 tx = nx.xyz*2.0 - 1.0, ty = ny.xyz*2.0 - 1.0, tz = nz.xyz*2.0 - 1.0;
        tx.xy *= uNStr; ty.xy *= uNStr; tz.xy *= uNStr;
        tx = vec3(tx.xy + wn.zy, abs(tx.z)*wn.x);
        ty = vec3(ty.xy + wn.xz, abs(ty.z)*wn.y);
        tz = vec3(tz.xy + wn.xy, abs(tz.z)*wn.z);
        tpNW = normalize(tx.zyx*bw.x + ty.xzy*bw.y + tz.xyz*bw.z);
      }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(mix(uRough.x, uRough.y, tpRough), 0.04, 1.0);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        'normal = normalize((viewMatrix * vec4(tpNW, 0.0)).xyz) * faceDirection;',
      );
  };
  m.customProgramCacheKey = () => 'tri' + (o.side ?? 0);
  return m;
}
// bake the shared texture set
export const TX = {};
for (const [k, s, n] of [
  ['planks', 512, 3],
  ['timber', 512, 2.5],
  ['bark', 512, 3],
  ['bricks', 512, 4],
  ['shingles', 512, 4],
  ['thatch', 512, 3],
  ['plaster', 512, 2.5],
  ['rock', 512, 3],
  ['dirt', 1024, 3],
  ['grass', 1024, 2.5],
  ['mud', 512, 2],
  ['cobble', 512, 4],
  ['forest', 512, 2.5],
  ['needles', 512, 1],
  ['blades', 256, 1],
  ['blood', 256, 1],
])
  TX[k] = bakeTex(k, s, n);
