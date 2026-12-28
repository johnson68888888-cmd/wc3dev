// A splinter of blood set hard. Instance: how hot it is.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/garnet.gdshaderinc"
varying vec3 own;
varying flat float heat;
void vertex(){
 own=VERTEX;
 heat=INSTANCE_CUSTOM.x;
}
void fragment(){
 // Hard faces.
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 n*=sign(dot(n,VIEW));
 NORMAL=n;
 vec3 shell=vec3(swell(own*5.),swell(own*5.+31.),swell(own*5.+67.));
 vec3 face=normalize((INV_VIEW_MATRIX*vec4(n,0.)).xyz+shell*.1);
 ALBEDO=vec3(.13,.002,.006);
 SPECULAR=.25;
 ROUGHNESS=.34;
 EMISSION=garnet(face,-(INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz,own,heat);
}
