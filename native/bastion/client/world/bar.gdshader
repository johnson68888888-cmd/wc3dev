// Life over a body or a building, and the work under it. They have a real size, so a crowd never drowns in them.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, depth_test_disabled, shadows_disabled, fog_disabled;
uniform float backtime = 0.;
uniform vec3 low : source_color = vec3(.902,.149,.051);
uniform vec3 high : source_color = vec3(.251,.851,.2);
varying flat vec4 data;
varying vec2 at;
const float TALL = .16;
void vertex() {
 data = INSTANCE_CUSTOM;
 vec3 centre = MODEL_MATRIX[3].xyz + MODEL_MATRIX[0].xyz * backtime + vec3(0., data.w, 0.);
 at = (VERTEX.xy + .5) * vec2(data.y, TALL);
 vec3 p = centre + INV_VIEW_MATRIX[0].xyz * VERTEX.x * data.y + INV_VIEW_MATRIX[1].xyz * VERTEX.y * TALL;
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p, 1.);
}
void fragment() {
 vec2 edge = min(at, vec2(data.y, TALL) - at);
 bool inside = min(edge.x, edge.y) > .03;
 float t = (at.x - .03) / (data.y - .06);
 vec3 full = data.z > 2.5 ? vec3(.78,.6,.3) : mix(low, high, smoothstep(.25, .6, data.x));
 ALBEDO = inside ? (t < data.x ? full : vec3(.06,.03,.03)) : vec3(0.);
 ALPHA = .92;
}
