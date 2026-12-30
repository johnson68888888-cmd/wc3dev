// Chisel cuts expose steel on the backs of the hooks. The collar is hot from the last link.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 local;
varying vec3 heat;
void vertex(){
 local=VERTEX;
 heat=COLOR.rgb;
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 float d=cloud(local.xz*18.+local.y*7.);
 float honed=step(1.5,UV.x)*(1.-step(2.5,UV.x));
 ALBEDO=mix(vec3(.048,.042,.036),vec3(.44,.395,.341),honed)*(.47+.71*d);
 METALLIC=.61;
 ROUGHNESS=.54-.26*honed;
 EMISSION=heat*(1.-smoothstep(-.75,-.48,local.z))*(.1+.37*d);
}
