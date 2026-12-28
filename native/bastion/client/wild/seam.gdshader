// Branching cracks with something running in them: melt under the mountain lord, blood under the stag.
// fx: metres it has run, heat, how much of it is there, seed. dye: 1 for blood, clock.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/ramp.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec2 at;
varying float far;
varying flat vec4 fx;
varying flat vec4 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 far=length(at-MODEL_MATRIX[3].xz);
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.05-MODEL_MATRIX[3].y;
}
void fragment(){
 float n=surf(at*2.3);
 float m=cloud(at*15.);
 float open=smoothstep(far-.6,far+.15,fx.x+(n-.5)*1.4)*fx.z;
 float v=UV.x+.6*(n-.5);
 float thin=mix(.4,.07,smoothstep(.5,1.,UV.y))*smoothstep(0.,.6,open);
 float w=abs(v)+.45*(m-.5);
 float gap=1.-smoothstep(thin*.7,thin+.1,w);
 float lip=(1.-smoothstep(thin+.12,1.,w))*(1.-gap);
 float run=surf(at*1.7+vec2(dye.g*.21,-dye.g*.16));
 float deep=1.-smoothstep(0.,thin+.02,w);
 float k=fx.y*(.12+1.25*smoothstep(.3,.7,run))*(.25+.95*deep);
 vec3 glow=dye.r>.5?gory(k*1.15):molten(k);
 vec3 earth=vec3(.105,.078,.054)*(.35+m)*mix(1.,.35,dusk);
 // The heat that comes out of it reddens the soil beside it.
 vec3 near_=(dye.r>.5?vec3(.05,.001,.002):vec3(.22,.018,.002))*fx.y*fx.y*lip*lip*(.2+run);
 ALBEDO=(glow*gap+earth*lip*.5+near_)*open;
 ALPHA=clamp(gap*.97+lip*.52,0.,1.)*open;
}
