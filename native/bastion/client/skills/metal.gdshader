// Dark steel and hammered brass. Warm inlay gleams along a cold moving reflection.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
varying vec4 f;
varying vec3 dye;
varying vec3 local;
void vertex(){
 f=INSTANCE_CUSTOM;
 local=VERTEX;
 dye=COLOR.rgb;
}
void fragment(){
 vec3 base=texture(paint,UV).rgb;
 float n=field(local*16.7);
 float m=length(base);
 float rim=pow(unit(1.-abs(dot(NORMAL,VIEW))),2.4);
 float stripe=pow(unit(.5+.5*sin(8.67*local.y+local.z*4.62-f.x*5.1)),7.);
 float steel=smoothstep(.03,.26,base.b-base.r+.176*m);
 vec3 brass=mix(vec3(.28,.1,.021),vec3(1.18,.752,.274),m);
 vec3 silver=mix(vec3(.137,.22,.319),vec3(.751,.812,.91),steel);
 vec3 metal=mix(brass,silver,steel);
 vec3 hot=vec3(.043,.871,1.73);
 float inlay=smoothstep(.57,.89,m)*.418+.192*stripe+.184*rim;
 if(f.w>.5){
  metal=vec3(.02,.26,.37);
  inlay=.361+.81*n+stripe;
 }
 ALBEDO=dye*metal*(.41+.44*base);
 EMISSION=dye*f.y*(hot*inlay*(.49+.69*f.z)+.26*metal+vec3(1.143,.432,.041)*rim);
 METALLIC=.74;
 ROUGHNESS=.314+.364*n;
}
