// Three strands wind along the arc of a snare and three close about its victim. A vertex is its strand, its
// share of the
// way and the angle round it. Raw row: from and how far it is, to and how much is left, the foot of the victim and how
// firmly it is held.
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, skip_vertex_transform, depth_draw_never, shadows_disabled, fog_disabled;
uniform float clock;
varying vec3 tint;
void vertex() {
 vec4 a = vec4(MODEL_MATRIX[0][0], MODEL_MATRIX[1][0], MODEL_MATRIX[2][0], MODEL_MATRIX[3][0]);
 vec4 b = vec4(MODEL_MATRIX[0][1], MODEL_MATRIX[1][1], MODEL_MATRIX[2][1], MODEL_MATRIX[3][1]);
 vec4 c = vec4(MODEL_MATRIX[0][2], MODEL_MATRIX[1][2], MODEL_MATRIX[2][2], MODEL_MATRIX[3][2]);
 float beam = VERTEX.x, f = VERTEX.y, u = f * a.w;
 float angle = beam * 2.094 + clock * 5.39 + u * 12.7;
 float pulse = pow(cos(u * 11.8 - clock * 19.8 + beam) * .5 + .5, 6.);
 vec2 way = vec2(sin(angle), cos(angle)), rim = vec2(cos(VERTEX.z), sin(VERTEX.z));
 float r = (sin(clock * 13. + u * 27.) * .086 + .153) * (sin(u * PI) + .02);
 vec3 p = mix(a.xyz, b.xyz, u) + vec3(r * way.y, r * way.x + u * (1. - u) * 4.72, 0.);
 p += vec3(rim, rim.y * -.52) * b.w * (pulse * .028 + .021);
 float wide = c.w * (pulse * .038 + .018) * sqrt(max(sin(f * PI), 0.));
 float s = (1. - c.w) * .16 + .315 + sin(angle * 3.) * .026;
 vec3 cuff = c.xyz + vec3(s * way.x, f * 1.21 + .1, s * way.y) + vec3(rim.x, 0., rim.y) * wide;
 tint = vec3(.027, .33, .86) + vec3(.32, .54, .31) * pulse;
 VERTEX = (VIEW_MATRIX * vec4(beam < 2.5 ? p : cuff, 1.)).xyz;
}
void fragment() { ALBEDO = tint; }
