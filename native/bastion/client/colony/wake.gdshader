// Broken wave fronts run out of the two mouths of the war horn. COLOR.a holds a front's delay, CUSTOM0 its axis.
shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never, shadows_disabled;
instance uniform float labour = 1.;
instance uniform float spent = 0.;
varying float phase;
varying vec2 at;
void vertex() {
 at = UV;
 phase = min(fract(spent / 6.7 - UV2.x) * 7.68, 1.);
 VERTEX += CUSTOM0.xyz * phase * 1.77 + NORMAL * (phase * .82 + .26);
}
void fragment() {
 float ripple = sin(at.x * 11. + at.y * 8. + phase * 6.) * .016;
 float arc = abs(length(at) + ripple - .73);
 float fade = pow(max(sin(phase * PI), 0.), .54) * pow(1. - phase, .74);
 float gaps = smoothstep(-.23, .83, sin(at.x * 5.6 + phase * 3.) + sin(at.y * 6.3 + at.x * 2.));
 ALBEDO = vec3(1.48, .52, .089);
 float halo=(1. - smoothstep(.02, .21, arc)) * .19;
 ALPHA = clamp((1. - smoothstep(0., .058, arc) + halo) * gaps * fade * labour, 0., 1.);
}
