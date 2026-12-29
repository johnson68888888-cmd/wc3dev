// Split silk streamers flick behind the crossbar, three gilt strands just above the red ones.
shader_type spatial;
render_mode cull_disabled,unshaded;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/silk.gdshaderinc"
varying vec3 colour;
varying float remaining;
void vertex(){
 float j=VERTEX.z;
 float a=random2(vec2(j,3.74));
 float s=mod(j,2.)<1.?-1.:1.;
 float weight=step(8.5,j);
 float u=UV.x;
 vec4 f=INSTANCE_CUSTOM;
 float h=.219*s+(.016+.045*a)*(UV.y-.5)*(1.-.85*u);
 vec3 p=sail(u*(1.13+.38*a),h,.0,f);
 p.y+=s*u*(.026+.074*a+.038*sin(13.*u-j-f.x*4.51));
 p.z+=sin(f.x*5.1-10.17*u+j)*u*(.047+.18*a);
 VERTEX=p;
 remaining=(f.w-.37)*1.96-u+.057*sin(27.*u+j);
 colour=mix(vec3(.441,.009,.011),vec3(1.31,.573,.067),weight)*COLOR.rgb;
}
void fragment(){
 if(remaining<.0)discard;
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float shine=.368+.73*abs(dot(n,normalize(vec3(.73,.17,.647))));
 ALBEDO=colour*shine*(.94+.086*cos(91.*UV.x));
}
