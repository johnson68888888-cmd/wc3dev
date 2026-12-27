// A single instanced pass for each mark type, including a full army selection.
shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never;
uniform int layer = 0;
varying flat vec4 data;
void vertex() {
 data = INSTANCE_CUSTOM;
 vec3 centre = MODEL_MATRIX[3].xyz;
 vec2 q = VERTEX.xy;
 if (layer == 0) {
  vec3 head = centre + vec3(0.0, data.w, 0.0);
  vec4 clip = PROJECTION_MATRIX * VIEW_MATRIX * vec4(head, 1.);
  vec2 size = clamp(1340. / max(clip.w, 1.), 7., 39.) * vec2(1., .135);
  clip.xy += 2. * size * q / VIEWPORT_SIZE * clip.w;
  clip.z = clip.w * .99;
  POSITION = clip;
 } else if (layer == 1) {
  vec3 foot = centre + vec3(q.x * 1.36, .065, q.y * 1.36) * data.y;
  POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(foot, 1.);
 } else {
  vec3 p;
  if (data.y < 0.) {
   p = centre + mat3(INV_VIEW_MATRIX) * vec3(q * (1.45 - data.z), 0.);
  } else {
   vec3 ray = vec3(sin(data.x), 0., cos(data.x));
   vec3 cross_ray = normalize(cross(ray, INV_VIEW_MATRIX[2].xyz));
   p = centre + ray * q.x * 1.32 + cross_ray * q.y * (data.w == 16. ? .34 : (data.y > 0. ? .43 : .118));
  }
  POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(p, 1.);
 }
}
void fragment() {
 vec2 q = UV * 2. - 1.;
 float r = length(q);
 if (layer == 0) {
  vec3 ink = data.z > 1.5 ? vec3(.09,.66,1.) : (data.z > 0. ? vec3(.23,.79,.44) : vec3(1.,.14,.04));
  ALBEDO = abs(q.y)<.68 && abs(q.x)<.935 && UV.x < data.x ? ink : vec3(.013);
  ALPHA = .96;
 } else if (layer == 1) {
  ALBEDO = data.z > 1.5 ? vec3(.09,.66,1.) : vec3(.32,.86,.52);
  ALPHA = smoothstep(.77,.88,r)*(1.-smoothstep(.9,1.,r));
 } else {
  float t = max(0.,1.-r);
  vec3 hot = vec3(3.9,1.4,.31);
  ALBEDO = data.y == 0. ? vec3(2.4,1.86,.92) : hot * (.4+t);
  if(data.w==16.) ALBEDO=vec3(.6,2.66,.14)*(.39+t);
  if(data.w==17.||data.w==18.) ALBEDO=vec3(.46,2.1,3.7)*(.39+t);
  ALPHA = data.y<0. ? t*data.z : smoothstep(.0,.42,t);
 }
}
