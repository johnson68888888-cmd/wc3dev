// Water surfaces in the well, altar and horde pools.
// Rings run out from the jet of the well. Two trains cross each other in the bowl of the altar.
float water(vec3 base, vec3 dye, inout vec3 color, inout vec3 light, out vec3 up) {
 bool well = design == WELL;
 vec2 centre = well ? vec2(-.04, -.155) : vec2(-.068, .213);
 float level = well ? .88 : .446;
 float span = well ? .98 : .387;
 vec2 q = spot.xz - centre;
 float r = length(q);
 float mask = (1. - smoothstep(.023, .051, abs(spot.y - level))) * (1. - smoothstep(span * .94, span, r))
  * smoothstep(.018, .105, base.g - base.r);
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
 float mask = (1. - (acid ? smoothstep(.055, .115, level) : smoothstep(.023, .051, level)))
  * (1. - smoothstep(span * .94, span, r));
 mask *= acid ? smoothstep(.018, .105, base.g - base.b) : smoothstep(.002, .022, base.r - base.g);
 float a = q.x * 32. + q.y * 17. + TIME * 2.4;
 float b = q.y * 41. - q.x * 13. - TIME * 3.2;
 float ripple = (sin(a) + sin(b)) * .26;
 vec2 way = q / max(.001, r);
 float angle = r * TAU / (acid ? .427 : .54) + TIME * TAU * (acid ? .54 : .42) + ripple * .39 + sin(q.y * 6. + TIME)
  * .67;
 float wave = sin(angle) * (way.x * way.x - way.y * way.y) + cos(angle) * way.x * way.y * 2.;
 vec2 slope = (way * wave + vec2(cos(a), cos(b)) * .37) * (acid ? .146 : .092);
 up = normalize(vec3(slope.x, 1., slope.y));
 vec3 wet = (dye * .59 + (acid ? vec3(.065, .16, .002) : vec3(.074, .001, .004))) * (wave * .43 + .8);
 color = mix(color, wet, mask);
 light *= 1. - mask * (acid ? .53 : .26);
 float fizz = pow(smoothstep(.53, 1.05, wave + ripple * .64), 2.);
 float eddy = 1. - smoothstep(.01, .21, r);
 light += mask * (acid ? vec3(.64, 1., .048) * (fizz * .285 + eddy * .27) : vec3(.36, .008,
  .016) * (fizz * .45 + wave * .055 + .064));
 return mask;
}
