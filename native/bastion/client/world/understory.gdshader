// Local grasses bend. Debris and rock keep fixed contact with the terrain.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
uniform sampler2D base_map : source_color,filter_linear_mipmap,repeat_disable;
uniform float seconds;
uniform bool leaf;
uniform float stand;
varying vec3 origin;
varying float dye;
varying float sky;
void vertex(){
 origin=MODEL_MATRIX[3].xyz;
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
  c=mix(c,c.ggg*vec3(.82,1.2,.5),.3);
  c*=vec3(.69,.79,.6)*(.65+.69*dye);
 }else{
  c=c*.75*vec3(.95,.9,.8);
 }
 if(tundra)c=mix(c,vec3(.23,.285,.34),.85*smoothstep(.25,.95,sky));
 ALBEDO=c*fog;
 ROUGHNESS=.92;
 SPECULAR=.17;
}
