// Pieces of the ground that hang in the air round an awakened hero, turning slowly, lit from under by his power.
// fx: seed, glow, kind of the hero, 0.
shader_type spatial;
render_mode cull_back,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 fx;
varying vec3 at;
varying vec3 low;
void vertex(){
 fx=INSTANCE_CUSTOM;
 vec3 d=normalize(VERTEX);
 float n=broad(d.xy*3.+fx.x*3.1)*.6+broad(d.zy*4.+fx.x)*.4;
 // Broken along flat faces.
 vec3 cut=normalize(vec3(sin(fx.x*7.),.4,cos(fx.x*3.)));
 VERTEX=d*(.32+.42*n);
 VERTEX-=cut*max(0.,dot(VERTEX,cut)-.16);
 vec3 also=normalize(vec3(cos(fx.x*5.),-.7,sin(fx.x*2.)));
 VERTEX-=also*max(0.,dot(VERTEX,also)-.2);
 at=VERTEX;
 low=(MODEL_MATRIX*vec4(VERTEX,0.)).xyz;
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=dot(n,VIEW)<0.?-n:n;
 float g=field(at*9.+fx.x);
 ALBEDO=mix(vec3(.05,.044,.04),vec3(.17,.15,.13),g);
 ROUGHNESS=.92;
 vec3 hue=fx.z<.5?vec3(1.6,1.,.4):fx.z<1.5?vec3(2.3,.62,.07):fx.z<2.5?vec3(2.1,.12,.06):vec3(.2,.95,2.1);
 float seam=smoothstep(.035,.0,abs(field(at*3.1+fx.x*2.)-.5));
 vec3 wn=(INV_VIEW_MATRIX*vec4(NORMAL,0.)).xyz;
 EMISSION=hue*fx.y*(seam*.7+.16*smoothstep(.1,-.9,wn.y));
}
