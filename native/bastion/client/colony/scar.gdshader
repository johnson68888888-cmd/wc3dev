// What a tower's shot leaves on the ground: corrosion, frost or burnt cracks. Raw row: x, z, power, how wide it has
// opened and which of the three.
shader_type spatial;
render_mode unshaded, cull_disabled, skip_vertex_transform, depth_draw_never, shadows_disabled, fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
varying vec2 at;
varying vec3 spot;
varying flat vec3 own;
void vertex() {
 own = vec3(MODEL_MATRIX[2][0], MODEL_MATRIX[3][0], MODEL_MATRIX[0][1]);
 float wide = abs(own.z - 1.) < .5 ? 2.1 : 4.35;
 at = VERTEX.xz * 2.;
 vec2 q = vec2(MODEL_MATRIX[0][0], MODEL_MATRIX[1][0]) + VERTEX.xz * wide;
 spot = vec3(q.x, elevation(q) + .03, q.y);
 vec3 p = spot + normalize(CAMERA_POSITION_WORLD - spot) * .05;
 VERTEX = (VIEW_MATRIX * vec4(p, 1.)).xyz;
}
void fragment() {
 float noise = surge(spot * 3.1), fine = swell(spot * 16.);
 float r = length(at) + noise * .234 + fine * .042;
 float wet = smoothstep(.02, .085, own.y - r);
 float cracks = max(1. - abs(surge(spot * 4.6)) * 14., 0.);
 float live = clamp(fine * .29 + noise * .48 + smoothstep(.18, .74, r) * .67 + .26, 0., 1.);
 if (own.z < .5) {
  // Slime lies thick in the hollows with a wet skin over it. Only what still eats the stone shines.
  float skin = pow(clamp(swell(spot * vec3(5., 1., 7.) + noise) * .5 + .5, 0., 1.), 5.);
  ALBEDO = vec3(.018, .026, .006) + vec3(.06, .1, .008) * pow(live, 2.) + vec3(.12, .15, .08) * skin
   + vec3(.12, .26, .01) * pow(live, 4.) * cracks * own.x;
 }
 else if (own.z < 1.5) ALBEDO = vec3(.022, .09, .15) + vec3(.044, .7, 1.14) * cracks * live;
 else ALBEDO = vec3(.092, .049, .028) * live + vec3(.89, .25, .023) * cracks * pow(own.x, 9.);
 ALPHA = wet * own.x * .9;
}
