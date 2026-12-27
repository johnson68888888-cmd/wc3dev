// Laid over the real model while it is still in hand: green where it may stand, red where it may not.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled, fog_disabled;
uniform float clock = 0.;
varying flat float allowed;
varying float high;
void vertex() {
 allowed = INSTANCE_CUSTOM.x;
 high = (MODEL_MATRIX * vec4(VERTEX, 1.)).y - MODEL_MATRIX[3].y;
}
void fragment() {
 float rim = 1. - abs(dot(normalize(NORMAL), normalize(VIEW)));
 float scan = smoothstep(.75, 1., sin(high * 9. - clock * 5.));
 ALBEDO = (allowed > .5 ? vec3(.0331,1.,.0578) * 1.2 : vec3(1.,.0176,.0075) * 1.8) * (rim * rim * .75 + .12 + scan * .25);
}
