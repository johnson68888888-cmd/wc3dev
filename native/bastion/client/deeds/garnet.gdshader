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
 // Each face shows another depth of the stone: most are nearly black, a few let the red through.
 float cut=fract(sin(dot(floor(face*5.+.5),vec3(12.98,78.2,37.7)))*4375.5);
 float cloud_=swell(own*3.1)*.5+.5;
 float open=mix(.17,1.15,cut*cut)*(.45+.8*cloud_);
 ALBEDO=vec3(.06,.001,.003)*open;
 SPECULAR=.5;
 ROUGHNESS=.27;
 EMISSION=garnet(face,-(INV_VIEW_MATRIX*vec4(VIEW,0.)).xyz,own,heat)*open*.7;
}
