// The torn pane between the jambs of the abyssal gate. It ends at the threshold and never draws on the ground.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, shadows_disabled;
uniform float now;
void fragment() {
 float v = 1. - UV.y;
 float u = UV.x * 2. - 1.;
 float side = abs(u) / (1. - smoothstep(.44, 1., v) * .87);
 float d = side + sin(v * 13. - now * 2.2 + u * 4.) * .045;
 float fold = sin(d * 20. + v * 5. + now * 2.4 + sin(v * 24. - now * 3.) * 1.4) * .5 + .5;
 float rim = smoothstep(.52, .91, d) * (1. - smoothstep(.92, 1.06, d));
 float line = (pow(fold, 6.) * .62 + .21) * d;
 float glint = sin(now * 1.8 - v * 12.) * .18 + .87;
 vec3 sparkle=vec3(.5, .075, .28) * pow(fold, 12.) * rim;
 ALBEDO = vec3(.021, .003, .041) + vec3(.51, .018, .36) * (rim + line) * glint + sparkle;
 ALPHA = (1. - smoothstep(.9, 1.06, d)) * (1. - smoothstep(.94, 1., v)) * .94;
}
