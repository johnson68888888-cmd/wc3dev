// A thing that stands by itself, in its own painted surface. Its normals need no tangents in the file.
shader_type spatial;
render_mode cull_disabled;
global uniform float dusk;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform sampler2D bumps : filter_linear_mipmap_anisotropic, hint_normal;
// 0 nothing shines, 1 cold stones, 2 embers, 3 the red inlay and the ruby of the horde's altars; on what dresses a
// domain 4 embers in its cracks, 5 a pale lamp, 6 violet stones.
uniform int glow = 0;
instance uniform float lit = 1.;
varying vec3 spot;
void vertex() { spot = VERTEX; }
vec3 shine(vec3 ink) {
 if (glow == 1) return ink * smoothstep(.14, .4, ink.b - ink.r * .92) * smoothstep(.25, .6, max(ink.b, ink.g)) * (dusk * .9 + .6);
 if (glow == 2) return ink * smoothstep(.42, .72, ink.r - ink.b * 1.2) * smoothstep(.5, .85, ink.r) * (dusk * .9 + .6);
 if (glow == 3) {
  float red = smoothstep(.026, .23, ink.r - ink.g * 2.3 - ink.b * .32);
  float pink = red * smoothstep(.016, .125, ink.b - ink.g);
  float flow = sin(spot.y * 6. - TIME * 2.25 + spot.x * 2.) * .5 + .5;
  float facet = smoothstep(.75, 1., sin(spot.x * 22. + spot.y * 9. - TIME * 2.1));
  return vec3(.85, .065, .009) * red * (flow * .49 + .16) + vec3(1.7, .028, .16) * pink * (facet * .82 + .62) * .5;
 }
 if (glow >= 4) {
  vec3 rich = glow == 4 ? vec3(1., 0., -1.) : glow == 5 ? vec3(-1., 0., 1.) : vec3(0., -1., 1.);
  vec3 tone = glow == 4 ? vec3(3.6, .8, .12) : glow == 5 ? vec3(.75, 1.5, 2.1) : vec3(.95, .42, 2.2);
  return tone * smoothstep(.05, .25, dot(ink, rich)) * (dot(ink, vec3(.4, .3, .3)) + .15) * (1. + .2 * sin(TIME * .9));
 }
 return vec3(0.);
}
void fragment() {
 vec3 ink = texture(paint, UV).rgb;
 vec3 mr = texture(orm, UV).rgb;
 ALBEDO = ink * mix(vec3(.24, .23, .26), vec3(1.), lit);
 ROUGHNESS = max(mr.g, .3);
 METALLIC = mr.b;
 vec3 n = normalize(NORMAL);
 vec3 px = dFdx(VERTEX), py = dFdy(VERTEX);
 vec2 ux = dFdx(UV), uy = dFdy(UV);
 vec2 b = texture(bumps, UV).xy * 2. - 1.;
 float area = sign(ux.x * uy.y - ux.y * uy.x);
 vec3 side = (px * uy.y - py * ux.y) * area;
 side = normalize(side - n * dot(n, side) + vec3(1e-6, 0., 0.));
 vec3 across = cross(n, side) * area * sign(dot(cross(px, py), n));
 NORMAL = normalize(side * b.x + across * b.y + n * sqrt(max(0., 1. - dot(b, b))));
 EMISSION = shine(ink) * lit;
}
