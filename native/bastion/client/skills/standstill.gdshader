// Time held around a wound: colour drains from the world out to a torn front. Only scarlet keeps its heat.
// Local +Z faces the viewer. The clock stands behind the runner, beyond the drained ground.
shader_type spatial;
render_mode unshaded,cull_front,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://deeds/scarlet.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D view:hint_screen_texture,repeat_disable,filter_nearest;
uniform sampler2D distance_map:hint_depth_texture,repeat_disable,filter_nearest;
varying flat vec4 ball;
varying flat vec4 held;
varying flat vec3 face;
varying flat vec3 hub;
void vertex(){
 ball=vec4(MODEL_MATRIX[3].xyz,length(MODEL_MATRIX[0].xyz));
 held=INSTANCE_CUSTOM;
 face=normalize(MODEL_MATRIX[2].xyz);
 hub=COLOR.rgb;
}
void fragment(){
 vec4 at=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(distance_map,SCREEN_UV).r);
 vec3 place=(INV_VIEW_MATRIX*vec4(at.xyz/at.w,1.)).xyz;
 vec3 away=(place-ball.xyz)/ball.w;
 float depth;
 if(held.w<0.){
  depth=held.x-length(away.xz);
  vec3 local=place-hub;
  float z=dot(local,vec3(held.y,held.z,held.w+2.));
  if(abs(z)<1.42&&dot(local,local)<27.)discard;
 }else{
  float torn=.31*cloud(place.xz*.43+held.z)+.13*cloud(place.zx*1.71+place.y);
  depth=min(held.x*1.31-length(away),dot(away,face)+.76)-torn*held.x;
 }
 if(depth<=0.)discard;
 vec3 lit=textureLod(view,SCREEN_UV,0.).rgb;
 if(held.w<0.){
  ALBEDO=mix(lit,drained(lit),smoothstep(.0,.019,depth));
 }else{
  float grey=dot(lit,vec3(.27,.6,.13));
  float hot=smoothstep(.52,.81,(lit.r-max(lit.g,lit.b))/max(lit.r,.0001));
  vec3 pale=vec3(.9,.98,1.09)*pow(grey,1.13)*2.03;
  float rim=exp(-depth*31.)*smoothstep(.0,.02,depth);
  ALBEDO=mix(lit,mix(pale,lit*1.2,hot),smoothstep(.0,.11,depth))+vec3(.11,.31,.43)*rim*grey;
 }
 ALPHA=1.;
}
