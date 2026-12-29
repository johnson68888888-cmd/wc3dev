// Black volcanic glass with hard faces that each give back a piece of the sky. The night stands in its cracks.
shader_type spatial;
render_mode cull_disabled;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
varying vec3 own;
varying flat float heat;
void vertex(){
 own=VERTEX;
 heat=min(INSTANCE_CUSTOM.x,2.4);
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 n*=sign(dot(n,VIEW));
 NORMAL=n;
 // Broken glass is never quite flat: shallow shells run over each face.
 vec3 shell=vec3(swell(own*7.),swell(own*7.+31.),swell(own*7.+67.));
 vec3 face=normalize((INV_VIEW_MATRIX*vec4(n,0.)).xyz+shell*.085);
 vec3 eye=(INV_VIEW_MATRIX*vec4(-VIEW,0.)).xyz;
 float graze=grazing(face,eye);
 float high=reflect(eye,face).y;
 vec3 low=mix(vec3(.05,.047,.036),vec3(.5,.54,.62),smoothstep(-.12,.12,high));
 vec3 sky=mix(low,vec3(.13,.17,.27),smoothstep(.12,.85,high));
 vec3 mirror=sky*(graze*graze*graze*.8+.11)*((1.-dusk)*.82+.18);
 float vein=swell(own*vec3(3.1,1.7,3.1)+shell*.12);
 float crack=ebb(.055,.004,abs(vein));
 float seam=ebb(.32,0.,abs(swell(own*vec3(3.1,1.7,3.1))));
 vec3 cold=mix(vec3(.34,.08,.95),vec3(1.2,.9,2.2),crack*crack)*crack;
 ALBEDO=vec3(.016,.014,.022);
 ROUGHNESS=.24;
 METALLIC=0.;
 EMISSION=mirror+(cold+vec3(.34,.08,.95)*seam*.035)*heat;
}
