// The cut stone that hangs in the soul tower. Its facets and fissures keep to the stone as it turns.
shader_type spatial;
render_mode unshaded, cull_disabled, shadows_disabled;
instance uniform float now = 0.;
varying vec3 v;
varying vec3 face;
void vertex() {
 v = VERTEX;
 face = NORMAL;
}
void fragment() {
 float f = abs(dot(face, vec3(.56, .38, .76)));
 float ripple = sin(v.y * 24. + now * 2.7 + sin(v.x * 11. - now * 1.3) * 2. + v.z * 17.) * .5 + .5;
 float rim = pow(max(1. - f, 0.), 3.);
 float edge = pow(abs(v.y) * 1.94, 3.);
 float core = pow(max(1. - abs(v.y * 3.9), 0.), 2.);
 float flash = sin(now * 2.1) * .24 + .74;
 ALBEDO = vec3(.003, .053, .098) + vec3(.012, .52, .74) * (pow(f, 6.) + rim + edge + pow(ripple, 6.) * .28)
  + vec3(.026, .43, .71) * core * flash * (ripple * .7 + .61);
}
