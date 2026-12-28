// A bullet and what it leaves in the air: a short white-hot streak that runs from the muzzle to its mark, and behind it
// a thread of smoke that widens, curls and thins from the muzzle on.
shader_type spatial;
render_mode blend_premul_alpha, unshaded, skip_vertex_transform, cull_disabled, depth_draw_never, shadows_disabled;
uniform float clock;
// Metres a second, as in the rules of the sniper; metres of the streak; seconds the smoke hangs.
const float SPEED = 95.;
const float STREAK = 2.2;
const float HANGS = .75;
varying flat float age;
varying flat float length_of;
varying float along;
void vertex() {
 age = clock - INSTANCE_CUSTOM.x;
 vec3 from = MODEL_MATRIX[3].xyz;
 vec3 way = MODEL_MATRIX[0].xyz;
 length_of = length(way);
 along = (VERTEX.x + .5) * length_of;
 vec3 at = from + way * (VERTEX.x + .5);
 vec3 side = normalize(cross(way, INV_VIEW_MATRIX[2].xyz));
 float far = distance(at, CAMERA_POSITION_WORLD);
 bool over = age < 0. || age > HANGS + length_of / SPEED;
 at += side * VERTEX.y * (over ? 0. : max(.3, far * .004));
 POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(at, 1.);
}
void fragment() {
 float head = age * SPEED;
 float behind = head - along;
 if (behind < 0.) discard;
 float y = UV.y * 2. - 1.;
 // Seconds since the bullet came by here.
 float since = behind / SPEED;
 float hot = behind < STREAK && head < length_of + STREAK ? pow(1. - behind / STREAK, 1.6) : 0.;
 float core = hot * (1. - smoothstep(.04, .2, abs(y)));
 float curl = (sin(along * 2.1 + since * 5.) + .6 * sin(along * 5.3 - since * 8.)) * .22 * min(1., since * 3.);
 float wide = .07 + since * .7;
 float gone = clamp(since / HANGS, 0., 1.);
 float torn = .6 + .4 * sin(along * 3.7 + 1.3 * sin(along * 1.3));
 float smoke = (1. - gone) * (1. - gone) * .34 * torn * (1. - smoothstep(wide * .3, wide, abs(y - curl)));
 ALBEDO = vec3(3.4, 2.3, 1.15) * core + vec3(.5, .52, .55) * smoke;
 ALPHA = clamp(smoke + core * .5, 0., 1.);
}
