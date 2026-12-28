// The afterimage of a round that crosses the field at once: hot at the muzzle side first, then a thread of smoke.
shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
uniform float clock;
varying flat float t;
varying float along;
void vertex() {
 t = (clock - INSTANCE_CUSTOM.x) / .34;
 vec3 from = MODEL_MATRIX[3].xyz;
 vec3 way = MODEL_MATRIX[0].xyz;
 along = VERTEX.x + .5;
 vec3 at = from + way * along;
 vec3 side = normalize(cross(way, INV_VIEW_MATRIX[2].xyz));
 float far = distance(at, CAMERA_POSITION_WORLD);
 at += side * VERTEX.y * max(.05, far * .0016) * (t >= 1. || t < 0. ? 0. : 1. + t * 2.);
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(at, 1.);
}
void fragment() {
 float across = 1. - smoothstep(.1, 1., abs(UV.y * 2. - 1.));
 float hot = exp(-t * 9.) * smoothstep(0., .1, along);
 float smoke = (1. - t) * .22 * smoothstep(0., .05, along);
 ALBEDO = (vec3(3., 1.95, .86) * hot + vec3(.5, .52, .55) * smoke) * across;
 ALPHA = smoke * across;
}
