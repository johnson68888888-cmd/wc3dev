// Ground under a battle of machines: current that crawls, soot, and seams that glow. It stays where it was struck.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform sampler2D field:filter_linear,repeat_enable;
uniform vec2 corner;
uniform float clock;
varying vec2 spot;
void vertex(){
 spot=VERTEX.xz+corner;
 vec3 p=vec3(spot.x,elevation(spot)+.04,spot.y);
 p+=normalize(CAMERA_POSITION_WORLD-p)*.05;
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz;
}
void fragment(){
 vec2 p=spot;
 vec2 off=abs(p-corner);
 float near=ebb(19.,15.,max(off.x,off.y));
 vec2 fray=vec2(swell(vec3(p*1.3,2.)),swell(vec3(p*1.3,6.)))*.55+swell(vec3(p*4.,3.))*.14;
 vec3 mark=textureLod(field,(p+fray)/(128.*.32),0.).rgb*near;
 float volt=mark.x,soot=mark.y,melt=mark.z;
 if(max(volt,max(soot,melt))<.012)discard;
 float rough=surge(vec3(p*.7,0.));
 float grit=swell(vec3(p*3.4,4.));
 vec2 jag=vec2(grit,swell(vec3(p*2.3,9.)))*.16;
 float beat=floor(clock*9.)*.37;
 float vein=border(p*.62+jag+vec2(sin(beat),cos(beat))*.09);
 float arc=ebb(.055,.004,vein)*smoothstep(-.2,.5,swell(vec3(p*.5,beat)));
 float seam=ebb(.09,.01,border(p*.85+jag));
 // The melt shows in the seams and in what is freshly struck. Between them the crust is dark already.
 float crack=ebb(.05,.0,border(p*2.3+jag*2.5))*smoothstep(-.1,.4,rough);
 float skin=smoothstep(.75,1.35,melt+rough*.45+grit*.2);
 vec3 hot=blaze((seam*.75+crack*.3+skin*.32)*melt)*smoothstep(.03,.4,melt)*max(max(seam,crack*.6),skin*.5+.04);
 vec3 current=vec3(.12,.5,1.5)*(arc*1.5+ebb(.3,0.,vein)*.22+.05)*volt;
 float cover=smoothstep(.05,.6,soot+rough*.35+grit*.12)*.78;
 ALBEDO=vec3(.03,.029,.031)*(grit*.4+1.)*dim(.35)*cover+hot+current;
 ALPHA=cover;
}
