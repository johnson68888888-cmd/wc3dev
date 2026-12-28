// The witch's cards as things: thick, round at the corners, the picture on one side and the winged star on the other.
// Custom data: the picture, its light, how much of it is gone, seed.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
const float WIDE=.62;
varying vec3 own;
varying flat float face;
varying flat vec4 lot;
void vertex(){
 own=VERTEX;
 face=NORMAL.z;
 lot=INSTANCE_CUSTOM;
}
void fragment(){
 float n=swell(vec3(own.xy*9.,lot.w))*.36+swell(vec3(own.xy*30.,lot.w))*.14+.5;
 float left=n-lot.z*1.1+.05;
 if(left<0.)discard;
 vec3 glow=vec3(.55,.45,.95)*.4;
 vec3 art=vec3(.5,.46,.6);
 if(abs(face)>.5){
  float cell=face>.5?lot.x:5.;
  vec2 q=vec2(own.x/WIDE*sign(face)*.955+.5,.5-own.y*.965);
  art=textureGrad(paint,(vec2(mod(cell,3.),floor(cell/3.))+q)/vec2(3.,2.),dFdx(q)/vec2(3.,2.),dFdy(q)/vec2(3.,2.)).rgb;
  glow=art*mix(.24,.12,dusk)+art*art*lot.y*.5;
  art*=.85;
 }
 ALBEDO=art;
 ROUGHNESS=.62;
 SPECULAR=.22;
 EMISSION=glow+vec3(1.4,1.1,2.4)*ebb(.09,0.,left)*smoothstep(0.,.04,lot.z);
}
