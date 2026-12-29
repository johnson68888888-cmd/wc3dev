// One surface for every building of the city: baked shade, finish, windows, gems, water and loose cloth by its number.
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform int design = 0;
uniform float rank = 0.;
uniform float port = 1.;
uniform bool whole = true;
uniform bool recessed = false;
global uniform float dusk;
global uniform vec3 gale;
instance uniform float cut = 999.;
instance uniform float worn = 0.;
varying vec3 spot;
const int CC = 0, ALTAR = 1, HOUSE = 2, SAW = 3, DOCK = 4, CAMP = 5, SHRINE = 6, BARRACKS = 7, SHOP = 8, WELL = 9;
const int GATE = 10, FROST = 11, TOWER = 12, STORE = 13, WALL = 14, SWALL = 15, BALLISTA = 16, CATAPULT = 17, BRAZIER = 18;
// The oldest buildings of the horde: hard shell or wet tissue.
const int HIVE = 19, NEST = 20, TOTEM = 21, PIT = 22, SPIKE = 23, POOL = 24;
const vec3 VENOM = vec3(1.1, 1.8, .025);
const float COURSE = .65;
const vec3 LAMP = vec3(1.74, .72, .165);
const vec3 AZURE = vec3(.045, .83, 2.65);
const vec3 FLAME = vec3(2.1, .59, .045);
const vec3 SEAM = vec3(.05, .8, .16);

vec3 banner(vec3 p) {
 float x = abs(p.x);
 float cloth = smoothstep(.83, .88, p.z) * smoothstep(.37, .44, x) * (1. - smoothstep(.76, .82, x));
 float y = p.y - rank * COURSE;
 float loose = cloth * (1. - smoothstep(1.58, 3.19, y)) * smoothstep(1.33, 1.48, y);
 float phase = TIME * 2.7 + p.y * 4.4 + p.x * 2.9;
 float flap = sin(phase) * .061 + sin(phase * 1.64) * .02;
 return vec3(flap * .68, 0., flap + .045) * loose * (gale.z * .46 + .72);
}
vec3 standard(vec3 p, bool keep) {
 float outer = smoothstep(1.14, 1.24, abs(p.x));
 float high = keep ? smoothstep(3.12, 3.25, p.y) : smoothstep(2.96, 3.09, p.y);
 float loose = keep ? smoothstep(.03, .36, abs(abs(p.z) - 1.08)) : smoothstep(.04, .41, abs(p.x + 1.34));
 float phase = TIME * 3.03 + p.z * 8. + p.x * 6. + p.y * 2.9;
 float flap = (sin(phase) * .062 + cos(phase * 1.67) * .019) * outer * high * loose * (gale.z * .56 + .54);
 return keep ? vec3(flap, 0., 0.) : vec3(0., 0., flap);
}
vec3 mooring(vec3 p) {
 vec3 q = (p - vec3(-.37, 0., .41)) / .74;
 float rope = smoothstep(1.24, 1.38, -q.x) * smoothstep(.69, .79, q.z);
 float slack = (1. - smoothstep(1.19, 1.77, q.y)) * smoothstep(1.12, 1.2, q.y);
 float swing = sin(TIME * 1.74) * .028 * rope * slack;
 return vec3(swing, 0., swing * .45);
}
vec3 crown(vec3 p) {
 float a = TIME * .58;
 vec3 r = vec3(p.x * cos(a) + p.z * sin(a), p.y - 4., p.z * cos(a) - p.x * sin(a));
 return r * (rank * .15 + 1.) + vec3(0., 4.05, 0.);
}
void vertex() {
 spot = VERTEX;
 if (whole) {
  if (design == TOWER) VERTEX += banner(VERTEX);
  else if (design == CC || design == BARRACKS) VERTEX += standard(VERTEX, design == CC);
  else if (design == DOCK) VERTEX += mooring(VERTEX);
  else if (design == FROST && VERTEX.y > 3.48 && length(VERTEX.xz) < .4) VERTEX = crown(VERTEX);
 }
}

vec2 finish(vec3 base, float luma, vec3 mr, float gold, float red, float blue, float aqua) {
 float trim = gold * (1. - red);
 float bright = smoothstep(.21, .52, luma);
 float dark = 1. - smoothstep(.02, .16, luma);
 switch (design) {
  case 0: case 7: {
   vec3 p = spot * 1.4;
   float wolf = design == CC ? smoothstep(2.51, 2.71, p.z) * (1. - smoothstep(.37, .64, abs(p.x))) * smoothstep(1.65, 2.12, p.y) * (1. - smoothstep(2.97, 3.31, p.y)) : 0.;
   float edge = smoothstep(.014, .067, base.b - base.r) * (1. - smoothstep(.32, .65, luma));
   float steel = max(wolf, max(mr.b, edge * .72));
   return vec2(steel, mix(mr.g * .63 + .32, .21, steel));
  }
  case 1: return vec2(max(mr.b, trim * .95), mr.g * .75 - trim * .19);
  case 2: return vec2(mr.b * .34, mr.g * .8 + .06 - red * .1);
  case 5: case 8: case 18: return vec2(max(mr.b, trim * .81), mr.g * .85 + .13 - trim * .45);
  case 6: case 9: case 10: case 11: case 12: return vec2(trim * .52, mr.g * .69 + .19 - aqua * .49);
  case 19: case 21: case 23: return vec2(dark * .24, mr.g * .73 + .12 - red * .37 - dark * .26 - bright * .14);
  case 20: case 22: case 24: return vec2(dark * .06, mr.g * .73 + .12 - red * .26 - smoothstep(.035, .37, base.g - max(base.r, base.b)) * .39 - bright * .14);
  case 15: case 16: return vec2(max(mr.b, trim * .77 + dark * .27), mr.g * .84 - trim * .24 - blue * .18);
 }
 return vec2(max(mr.b * .48, dark * .24), mr.g * .8 + .11 - bright * .15 - base.b * .04);
}

vec3 watchlight(vec3 base, bool keep) {
 float x = abs(spot.x);
 float pane = keep ? max(abs(x - .303) * 27., abs(spot.y - 2.91) * 12.) : max(abs(x - 1.305) * 15., abs(spot.y - 2.77) * 23.);
 float hole = (1. - smoothstep(.64, 1.12, pane)) * smoothstep(.39, .5, spot.z);
 float glass = smoothstep(.012, .18, base.r - base.b) * smoothstep(.055, .5, base.r);
 return LAMP * hole * (1. + glass * .65) * dusk;
}
vec3 sapphire(vec3 base) {
 vec3 q = spot - vec3(-.014, 1.56, .91);
 float face = 1. - smoothstep(.8, 1.12, length(q * vec3(6.6, 4.55, 7.1)));
 float blue = smoothstep(.028, .19, base.b - base.r);
 float glass = blue * smoothstep(.045, .19, base.g);
 float sweep = pow(sin(q.y * 24. + abs(q.x) * 19. - TIME * 3.4) * .5 + .5, 7.);
 float pulse = cos(TIME * 2.5) * .2 + .49;
 vec3 core = AZURE * pulse + vec3(.46, .88, 1.34) * sweep;
 vec3 rim = vec3(.012, .12, .39) * (1. - smoothstep(.08, .34, length(q))) * pulse;
 float lancet = glass * (1. - smoothstep(.83, .95, spot.y)) * smoothstep(.025, .083, base.g - base.r);
 return core * face * blue + rim + AZURE * lancet * pulse;
}
// The swollen gland of the bone spire, and the violet that seeps from its foot.
vec3 venom(vec3 base) {
 vec3 q = spot - vec3(-.207, 2.234, -.149);
 float sac = 1. - smoothstep(.22, .35, length(q));
 float peel = pow(smoothstep(.006, .19, base.g - base.b), 1.8);
 float pulse = sin(TIME * 3.1 - q.y * 7.) * .35 + .92;
 float violet = smoothstep(.009, .1, base.b - max(base.r, base.g)) * (1. - smoothstep(.32, .67, spot.y));
 return vec3(.51, .87, .009) * sac * peel * pulse + vec3(.72, .1, 1.56) * violet * (1.42 - pulse);
}
float lantern(vec3 at) { return 1. - smoothstep(.08, .21, length(spot - at)); }

vec3 radiance(vec3 base, float mask, float gold, float aqua) {
 vec3 p = spot;
 switch (design) {
  case 0: return watchlight(base, true);
  case 7: return watchlight(base, false);
  case 1: return mix(vec3(.015, .95, .82), vec3(2.8, 1.87, .67), smoothstep(1.5, 2.1, p.y)) * mask * mask * (sin(TIME * 2.1) * .18 + 1.24);
  case 2: return FLAME * gold * smoothstep(.42, .83, base.r) * (dusk * .51 + .56) * (sin(TIME * 3.1 + p.x * 2.) * .08 + 1.);
  case 4: return FLAME * gold * smoothstep(1.85, 2.2, p.y / port) * 1.4;
  case 6: {
   float r = length(p.xz - vec2(.04, -.8));
   float pool = (1. - smoothstep(.35, .62, r)) * smoothstep(.93, 1.06, p.y) * (1. - smoothstep(1.16, 1.25, p.y));
   float beam = (1. - smoothstep(.05, .19, r)) * smoothstep(1.08, 1.16, p.y) * (1. - smoothstep(1.78, 2.01, p.y));
   return vec3(.18, 1.36, 2.2) * (pool + beam) * (sin(TIME * 2.7) * .18 + .77);
  }
  case 8: {
   vec3 warm = FLAME * gold * smoothstep(.42, .83, base.r) * (dusk * .51 + .56);
   float glass = smoothstep(.062, .29, base.b - base.r) * smoothstep(.55, .8, p.z) * (1. - smoothstep(.92, 1.06, p.y));
   float glint = pow(sin(dot(p, vec3(21., 15., 3.)) - TIME * 2.) * .5 + .5, 9.);
   return warm + mix(vec3(.72, .1, 1.56), vec3(.19, 1.28, 1.52), smoothstep(.02, .18, base.g)) * glass * (glint + .31);
  }
  case 9: return vec3(.015, .95, .82) * aqua * .11;
  case 11: {
   float crystal = smoothstep(.16, .34, base.b - base.r);
   float top = smoothstep(3.3, 3.5, p.y);
   float sweep = pow(sin(p.y * 9. + p.x * 13. - TIME * 1.9) * .5 + .5, 6.);
   return vec3(.1, .42, 1.02) * (top * .45 + .55) * (sin(TIME * 1.6) * .14 + 1. + sweep * top * .6) * crystal * (1. + rank * .7);
  }
  case 12: {
   float slit = 1. - smoothstep(.027, .044, abs(p.x + .01));
   float y = abs(p.y - rank * COURSE - 2.075);
   float frame = 1. - smoothstep(.122, .173, abs(y - .375));
   float depth = smoothstep(.49, .52, p.z) * (1. - smoothstep(.56, .61, p.z));
   return LAMP * slit * frame * depth * (sin(TIME * 4.2 + p.y * 5.) * .11 + .83);
  }
  case 13: return vec3(2.6, 1.18, .24) * (lantern(vec3(-.64, .85, .8)) + lantern(vec3(.38, .82, .86))) * smoothstep(.32, .8, base.r) * (sin(TIME * 3.9 + p.x * 2.3) * .07 + .95);
  case 16: return sapphire(base);
  case 17: return FLAME * smoothstep(.22, .6, base.r - base.b) * smoothstep(.42, .85, base.r) * smoothstep(1.3, 2., p.y) * rank;
  case 19: case 20: return vec3(1.05, .011, .005) * smoothstep(.04, .36, base.r - base.g * 1.45) * smoothstep(.19, .64, base.r) * (smoothstep(.45, 1.7, p.y) + .24) * (sin(TIME * 3.7 - p.y * 1.6) * .38 + .87);
  case 23: return venom(base);
  case 24: return VENOM * smoothstep(.035, .37, base.g - max(base.r, base.b)) * smoothstep(.21, .67, base.g) * (sin(TIME * 2.3 + p.x * 5.) * .25 + .92);
  case 18: return FLAME * smoothstep(.86, 1.3, p.y) * smoothstep(.16, .74, base.r) * 1.8;
 }
 return vec3(0.);
}

// Rings run out from the jet of the well. Two trains cross each other in the bowl of the altar.
float water(vec3 base, vec3 dye, inout vec3 color, inout vec3 light, out vec3 up) {
 bool well = design == WELL;
 vec2 centre = well ? vec2(-.04, -.155) : vec2(-.068, .213);
 float level = well ? .88 : .446;
 float span = well ? .98 : .387;
 vec2 q = spot.xz - centre;
 float r = length(q);
 float mask = (1. - smoothstep(.023, .051, abs(spot.y - level))) * (1. - smoothstep(span * .94, span, r)) * smoothstep(.018, .105, base.g - base.r);
 float drive = TIME * TAU * (well ? 1.72 : .68);
 float ring = r * TAU / (well ? .184 : .131);
 float a = q.x * 32. + q.y * 17. + TIME * 2.4;
 float b = q.y * 41. - q.x * 13. - TIME * 3.2;
 float ripple = (sin(a) + sin(b)) * .26;
 float phase = ring - drive + ripple;
 float weight = well ? 1. / (r * 1.95 + 1.) : .75;
 float wave = (sin(phase) + (well ? 0. : sin(ring * .66 + drive * .54) * .37)) * weight;
 vec2 slope = (q / max(.001, r) * cos(phase) * weight + vec2(cos(a), cos(b)) * .37) * (well ? .102 : .062);
 up = normalize(vec3(slope.x, 1., slope.y));
 vec3 wet = (dye * (well ? .59 : .8) + vec3(.009, .102, .14)) * (wave * .43 + .8);
 color = mix(color, wet, mask);
 light *= 1. - mask * .26;
 float fizz = pow(smoothstep(.53, 1.05, wave + ripple * .64), 2.);
 vec3 shine = vec3(.52, .96, 1.) * fizz * (well ? .26 : .38);
 if (well) {
  float foam = 1. - smoothstep(.035, .16, r + ripple * .036);
  shine += vec3(.68, 1., 1.) * foam * (wave * .31 + .45);
  vec2 w = q + slope * .21;
  float cx = w.x * 37. + sin(w.y * 27. - TIME * 2.8) * 1.75;
  float cy = w.y * 42. + sin(w.x * 18. + TIME * 2.3) * 1.47;
  float net = abs(sin(cx + TIME * 2.2) + sin(cy - TIME * 1.6) + sin(cx * .5 - cy * .76 + TIME * 1.42) * .75);
  shine += vec3(.27, .78, .91) * (1. - smoothstep(.01, .45, net)) * .073;
 }
 light += shine * mask;
 if (well) {
  float d = clamp(1.398 - spot.y, 0., .518);
  float flight = sqrt(d * .2039 + .0036);
  float z = centre.y - pow(1. - d / .518, 1.86) * .204;
  float x = spot.x - centre.x;
  float jet = (1. - smoothstep(.0445, .0638, abs(x))) * (1. - smoothstep(.0318, .074, abs(spot.z - z)));
  jet *= smoothstep(.882, .91, spot.y) * (1. - smoothstep(1.38, 1.413, spot.y));
  float streak = sin((flight - TIME) * 43. + x * 81.) + sin(x * 227. - TIME * 5.) * .62;
  float lit = pow(smoothstep(-.75, 1.53, streak), 2.);
  color = mix(color, vec3(.11, .37, .47) * (lit + .41), jet);
  light += vec3(.49, .89, 1.) * jet * (lit * .78 + .07);
 }
 return mask;
}

// The acid of the hatching pool and the blood of the corpse pit turn in slow spirals.
float swirl(vec3 base, vec3 dye, inout vec3 color, inout vec3 light, out vec3 up) {
 bool acid = design == POOL;
 vec2 q = spot.xz - (acid ? vec2(-.31, .06) : vec2(0.));
 float r = length(q);
 float level = abs(spot.y - (acid ? 1.015 : .088));
 float span = acid ? 1.27 : .89;
 float mask = (1. - (acid ? smoothstep(.055, .115, level) : smoothstep(.023, .051, level))) * (1. - smoothstep(span * .94, span, r));
 mask *= acid ? smoothstep(.018, .105, base.g - base.b) : smoothstep(.002, .022, base.r - base.g);
 float a = q.x * 32. + q.y * 17. + TIME * 2.4;
 float b = q.y * 41. - q.x * 13. - TIME * 3.2;
 float ripple = (sin(a) + sin(b)) * .26;
 vec2 way = q / max(.001, r);
 float angle = r * TAU / (acid ? .427 : .54) + TIME * TAU * (acid ? .54 : .42) + ripple * .39 + sin(q.y * 6. + TIME) * .67;
 float wave = sin(angle) * (way.x * way.x - way.y * way.y) + cos(angle) * way.x * way.y * 2.;
 vec2 slope = (way * wave + vec2(cos(a), cos(b)) * .37) * (acid ? .146 : .092);
 up = normalize(vec3(slope.x, 1., slope.y));
 vec3 wet = (dye * .59 + (acid ? vec3(.065, .16, .002) : vec3(.074, .001, .004))) * (wave * .43 + .8);
 color = mix(color, wet, mask);
 light *= 1. - mask * (acid ? .53 : .26);
 float fizz = pow(smoothstep(.53, 1.05, wave + ripple * .64), 2.);
 float eddy = 1. - smoothstep(.01, .21, r);
 light += mask * (acid ? vec3(.64, 1., .048) * (fizz * .285 + eddy * .27) : vec3(.36, .008, .016) * (fizz * .45 + wave * .055 + .064));
 return mask;
}

// Splits open as a wall wears down.
vec3 cracked(vec3 c) {
 float seam = sin(spot.y * 13.) * .052 + sin(spot.y * 33.) * .027 + sin(spot.y * 78.) * .013;
 float x = spot.x - seam + .075;
 float fork = abs(x + (spot.y - .56) * .68) + .003 + 1. - smoothstep(.61, .67, worn);
 float line = min(abs(x) - worn * .011, fork);
 float open = smoothstep(.88, .98, spot.y + worn) * smoothstep(.31, .37, worn);
 c += (1. - smoothstep(.011, .024, line)) * open * .16;
 return c * (1. - (1. - smoothstep(.003, .017, line)) * open * .97);
}

#ifdef BREACHED
// The hole something broke through the front: half its width, its sill, its head, and how deep it goes.
instance uniform vec4 breach = vec4(0.);
float ragged(vec3 p) {
 vec3 q = p * 2.3;
 return (sin(q.y * 1.7 + sin(q.x * 2.9)) + sin(q.x * 2.3 + sin(q.y * 3.7) * 1.4) + sin((q.x + q.y) * 6.1 + q.z * 3.) * .45) * .16;
}
// Metres to the edge of the hole, negative inside.
float edge_of_hole(vec3 p) {
 float side = abs(p.x) - breach.x;
 float high = max(breach.y - p.y, p.y - breach.z);
 return max(max(side, high) + ragged(p) * min(1., breach.x * .8), breach.w - p.z);
}
#endif

void fragment() {
#ifdef BREACHED
 float rim = breach.x > 0. ? edge_of_hole(spot) : 9.;
 if (rim < 0.) discard;
#endif
 vec3 base = texture(paint, UV).rgb;
 vec3 broad = texture(paint, UV, 1.38).rgb;
 vec3 mr = texture(orm, UV).rgb;
 vec3 bump = texture(relief, UV).rgb * 2. - 1.;
 const vec3 LUMA = vec3(.28, .56, .16);
 float luma = dot(base, LUMA);
 float shade = UV2.x;
 float micro = clamp((luma + .035) / (dot(broad, LUMA) + .035), .76, 1.26);
 vec3 dye = base * micro * clamp(shade * .78 + .48, .48, 1.13) * (smoothstep(0., .48, spot.y) * .21 + .79);
 float gold = smoothstep(.026, .16, base.r - base.b) * smoothstep(.002, .042, base.g - base.b);
 float red = smoothstep(.04, .36, base.r - base.g * 1.45);
 float blue = smoothstep(.01, .17, base.b - base.r);
 float aqua = smoothstep(.04, .26, base.g - base.r);
 vec2 skin = finish(base, luma, mr, gold, red, blue, aqua);
 float trim = smoothstep(.1, .36, luma) * smoothstep(.65, 1.3, spot.y) * smoothstep(.16, .58, mr.b) * min(rank, 1.);
 vec3 alloy = mix(vec3(.84, 1.16, 1.55), vec3(1.78, 1.14, .41), max(rank - 1., 0.));
 vec3 color = mix(dye, dye * alloy, trim);
 if (recessed) color *= 1. - .94 * (1. - smoothstep(.02, .12, shade));
 vec3 light = dye * .045 + radiance(base, mr.r, gold, aqua);
 bump.xy *= 1.32;
 vec3 n = normalize(TANGENT * bump.x + BINORMAL * bump.y + NORMAL * max(bump.z, .001));
 float rough = clamp(skin.y, .18, .94);
 if (design == WELL || design == ALTAR) {
  vec3 up;
  float wet = water(base, dye, color, light, up);
  n = normalize(mix(n, normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(up, 0.)).xyz), wet));
  rough = mix(rough, .095, wet);
 }
 if (design == POOL || design == PIT) {
  vec3 up;
  float wet = swirl(base, dye, color, light, up);
  n = normalize(mix(n, normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(up, 0.)).xyz), wet));
  rough = mix(rough, design == POOL ? .16 : .095, wet);
 }
 if (worn > .3) color = cracked(color);
 ALBEDO = color * mix(1., .45, worn * step(9.5, float(design)) * step(float(design), 15.5));
 METALLIC = clamp(skin.x + trim * .37, 0., .92);
 ROUGHNESS = rough;
 NORMAL = n;
 EMISSION = light;
#ifdef BREACHED
 // Fresh stone where it broke off, and the dark of the hall behind.
 ALBEDO *= mix(1.9, 1., smoothstep(0., .16, rim));
 if (!FRONT_FACING) {
  ALBEDO *= .16;
  EMISSION *= .1;
 }
#endif
#ifdef RISING
 // Below the cut the building already stands. Its hollow inside shows the light that fills it.
 float edge = cut - spot.y + .035 * sin(spot.x * 17. + TIME * 3.) * sin(spot.z * 19. - TIME * 2.3);
 if (edge < 0.) discard;
 EMISSION += SEAM * (exp(-edge * 30.) * 1.3 + exp(-edge * 6.) * .1);
 if (!FRONT_FACING) {
  ALBEDO = vec3(.01, .05, .02);
  EMISSION = SEAM * (.05 + .3 * exp(-edge * 7.));
 }
#endif
}
