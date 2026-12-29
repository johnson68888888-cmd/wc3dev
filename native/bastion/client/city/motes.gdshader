// Halos, embers, spray, chimney smoke and bubbles of the whole city in one draw. Every source is a point of its model.
// INSTANCE_CUSTOM: radius, rise, phase and mode. Modes: 0 orbiting mote, 1 halo, 2 spray, 3 smoke, 6 and 7 hang from
// the floating temple. COLOR carries the light and the seed, the instance scale its size.
shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform,
 depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;
global uniform float dusk;
global uniform vec3 gale;
varying flat vec3 tint;
varying flat vec3 state;
void vertex() {
 float seed = COLOR.a;
 float size = MODEL_MATRIX[0].x;
 float hung = step(5.5, INSTANCE_CUSTOM.w);
 float mode = INSTANCE_CUSTOM.w - hung * 6.;
 float halo = float(abs(mode - 1.) < .5);
 float spray = float(abs(mode - 2.) < .5);
 float smoke = float(abs(mode - 3.) < .5);
 float flight = sqrt(max(INSTANCE_CUSTOM.y * .8155, .0001));
 float rate = mix(.34, 1. / flight, spray);
 float age = fract(TIME * rate + seed);
 float angle = INSTANCE_CUSTOM.z + (TIME * 1.25 + age * 1.7) * (1. - spray);
 float rise = INSTANCE_CUSTOM.y * mix(age, age * (1. - age) * 4., spray);
 rise += sin(TIME * TAU / 6.4) * .21 * hung * mix(age, 1., halo);
 float radius = INSTANCE_CUSTOM.x * mix(1., age, spray + smoke);
 vec2 flat_at = vec2(cos(angle), sin(angle)) * radius + gale.xy * (gale.z + .52) * age * age * smoke;
 float pulse = sin(TIME * 2.1 + INSTANCE_CUSTOM.z) * .16 + .84;
 float fade = mix(sin(age * PI), (1. - age) * .85 + .08, smoke);
 float body = mix(fade, pulse, halo);
 float grow = mix(body, age * .84 + .16, smoke);
 vec3 at = MODEL_MATRIX[3].xyz + vec3(flat_at.x, rise, flat_at.y);
 at += (INV_VIEW_MATRIX[0].xyz * VERTEX.x + INV_VIEW_MATRIX[1].xyz * VERTEX.y) * size * grow;
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(at, 1.);
 tint = COLOR.rgb * mix(1., mix(1., .5, dusk), smoke);
 state = vec3(halo, smoke, body);
}
void fragment() {
 float radial = max(0., 1. - length(UV - .5) * 2.);
 float light = mix(radial * radial * radial * 5., radial * radial * .28, state.x);
 float veil = state.y * state.z * radial * radial * .26;
 ALBEDO = tint * mix(light * state.z, veil, state.y);
 ALPHA = veil;
}
