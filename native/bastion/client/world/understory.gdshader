// Local grasses bend. Debris and rock keep fixed contact with the terrain.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://relief.gdshaderinc"
uniform sampler2D base_map : source_color,filter_linear_mipmap,repeat_disable;
uniform sampler2D relief : hint_normal,filter_linear_mipmap,repeat_disable;
uniform vec3 pivot;
uniform float units;
uniform float seconds;
uniform bool leaf;
uniform float stand;
varying vec3 origin;
varying float dye;
varying float sky;
void vertex(){
 origin=MODEL_MATRIX[3].xyz;
 if(units>0.)VERTEX=VERTEX*units+pivot;
 float t=clamp((VERTEX.y-stand)*1.63,0.,1.);
 vec2 wind=vec2(.063,.03)*sin(seconds*2.1+dot(origin.xz,vec2(.8,.32)));
 if(leaf)VERTEX.xz+=wind*t*t;
 float d=distance(origin,CAMERA_POSITION_WORLD);
 float k=1.-smoothstep(34.,67.,d);
 VERTEX=(VERTEX-vec3(0.,stand,0.))*k;
 dye=INSTANCE_CUSTOM.x;
 sky=dot(NORMAL,vec3(0.,1.,0.));
}
void fragment(){
 float fog=shade(origin.xz);
 if(fog<.05)discard;
 vec3 c=texture(base_map,UV).rgb;
 if(leaf){
  c=mix(c,c.ggg*vec3(.82,1.1,.5),.45);
  c*=vec3(.66,.7,.55)*(.65+.6*dye);
  BACKLIGHT=c*vec3(.26,.33,.18)*fog;
 }else{
  // Field stones take the grey of the rock faces. Their own paint is close to brass.
  c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.3)*vec3(.74,.71,.66);
 }
 if(tundra)c=mix(c,vec3(.23,.285,.34),.85*smoothstep(.25,.95,sky));
 if(units>0.){
  vec2 n=texture(relief,UV).xy*2.-1.;
  NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,NORMAL,n*(leaf?.47:.86),0.);
  AO=mix(.53,1.,UV2.x);
 }
 ALBEDO=c*fog;
 ROUGHNESS=.92;
 SPECULAR=.17;
}
