// The rim of the father's clock, its weights and the chips that hang in the stopped air: worn brass, or a red stone.
shader_type spatial;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
varying vec3 at;
varying flat vec2 own;
void vertex(){
 at=VERTEX;
 own=INSTANCE_CUSTOM.xy;
}
void fragment(){
 NORMAL=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 if(dot(NORMAL,VIEW)<0.)NORMAL=-NORMAL;
 float n=surge(at*4.5+own.y*9.);
 float rim=pow(rim_light(NORMAL,VIEW),2.2);
 float vein=exp(-33.*abs(n+at.y*.13));
 float shine=vein*.62+rim*.47+smoothstep(.54,1.19,at.y)*.71;
 ALBEDO=mix(vec3(.33,.15,.024),vec3(.42,.016,.02),own.y)*(n*.3+.83);
 METALLIC=mix(.72,.25,own.y);
 ROUGHNESS=mix(.34,.2,own.y);
 EMISSION=mix(vec3(1.44,.76,.21)*shine*.55,vec3(2.19,.046,.045)*(shine*.8+.12),own.y)*own.x;
}
