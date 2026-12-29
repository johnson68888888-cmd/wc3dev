// Frozen soul light in small hard pieces: the links that bind the guardian to the knight, his crown of ice,
// the seals that
// hang in the chains and the slits of his eyes. fx: hue (0 ice, 1 violet), strength, seed, glow from inside.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_back,depth_draw_opaque,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 fx;
varying vec3 own;
void vertex(){
 fx=INSTANCE_CUSTOM;
 own=VERTEX;
}
void fragment(){
 vec3 v=normalize(VIEW),m=normalize(NORMAL);
 float face=abs(dot(m,v));
 float rim=pow(1.-face,2.);
 float n=cloud(own.xy*3.1+fx.z*1.3)*.6+cloud(own.zy*7.3+fx.z)*.4;
 float hard=pow(max(dot(reflect(-v,m),normalize(vec3(-.5,.75,.45))),0.),22.);
 vec3 deep=mix(vec3(.02,.1,.24),vec3(.075,.035,.26),fx.x);
 vec3 skin=mix(vec3(.16,.62,1.35),vec3(.46,.27,1.3),fx.x);
 vec3 white=mix(vec3(1.1,1.9,2.4),vec3(1.5,1.35,2.5),fx.x);
 vec3 c=deep*(.7+.8*n)+skin*(rim*1.1+.16+.35*smoothstep(.5,.7,n))+white*hard*.8;
 c+=mix(vec3(.5,1.9,3.1),vec3(1.2,.7,3.),fx.x)*fx.w;
 float a=mix(.8,.96,max(rim,hard));
 ALBEDO=c*fx.y;
 ALPHA=a*fx.y;
}
