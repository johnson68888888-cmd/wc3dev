// A lane that is torn open. Hairlines creep along it while the blow is drawn back, then the ground parts to a jagged
// trench with a glowing floor far down. fx: seconds since the blow, seconds the wave needs, seconds it stays, seed.
// dye: 1 for blood, clock, seconds of warning, share of its width that parts.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/ramp.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec2 at;
varying flat vec4 fx;
varying flat vec4 dye;
varying flat vec2 size;
varying vec3 slant;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[2].xyz));
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.055-MODEL_MATRIX[3].y;
 vec3 eye=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz-CAMERA_POSITION_WORLD;
 vec3 x=normalize(MODEL_MATRIX[0].xyz),z=normalize(MODEL_MATRIX[2].xyz);
 slant=vec3(dot(eye,x),eye.y,dot(eye,z));
}
// The course of the crack and how wide it stands open, in metres, `z` metres along it.
float bend(float z){return (broad(vec2(z*2.3,fx.w))-.5)*1.5+(vl(vec2(z*9.,fx.w+4.))-.5)*.42;}
void fragment(){
 float x=(UV.x*2.-1.)*size.x;
 float z=UV.y*size.y*2.;
 float u=UV.y;
 float t=fx.x-u*fx.y;
 float before=clamp(1.+fx.x/dye.b,0.,1.);
 float hair=smoothstep(u-.12,u+.02,before*1.15)*step(fx.x,fx.y+.3);
 float open=clamp(t/.09,0.,1.);
 open=open*(2.-open)*(1.-smoothstep(fx.z*.62,fx.z,fx.x));
 float gone=1.-smoothstep(fx.z*.86,fx.z,fx.x);
 float n=surf(at*2.6),m=cloud(at*16.);
 float taper=smoothstep(0.,.06,u)*pow(1.-u,.3)*smoothstep(1.,.94,u);
 float mid=bend(z);
 float half_=size.x*dye.a*taper*(.55+.9*vl(vec2(z*5.,fx.w+11.)))*open;
 half_=max(half_,.045*hair*taper);
 float side=abs(x-mid)+(n-.5)*.18+(m-.5)*.07;
 float gap=1.-smoothstep(half_-.03,half_+.02,side);
 // Look down past the edge: walls first, the glowing floor behind them.
 vec2 lean=slant.xz/min(slant.y,-.1);
 float down=min(half_*1.5,.9);
 float x2=x-lean.x*down;
 float z2=z-lean.y*down;
 float bed=1.-smoothstep(half_*.45,half_*.95,abs(x2-bend(z2))+.1*(n-.5));
 float run=surf(vec2(x2*1.3,z2*1.1-dye.g*.8)+fx.w);
 float skin=smoothstep(.44,.58,surf(vec2(x2*2.1,z2*1.9-dye.g*.8)+fx.w*2.));
 float cool=t>0.?exp(-t*.75):.8*before;
 float k=(.35+1.*run)*mix(1.15,.45,skin)*(.4+.95*cool);
 vec3 floor_=dye.r>.5?gory(k*1.05):molten(k);
 vec3 wall=vec3(.055,.038,.027)*(.35+m)*mix(1.,.4,dusk)+(dye.r>.5?vec3(.05,.001,.003):vec3(.55,.05,.004))*cool*(1.-smoothstep(0.,half_,half_-side))*0.+ (dye.r>.5?vec3(.03,.0,.002):vec3(.3,.03,.003))*cool;
 vec3 deep=mix(wall,floor_,max(bed,1.-smoothstep(.06,.12,half_)));
 // Cracks that run off sideways, and earth broken up along both lips.
 float comb=abs(fract(z*.55+.35*sin(z*1.7+fx.w)+.5)-.5);
 float slope=abs(x-mid)-half_;
 float twig=(1.-smoothstep(.008,.035,abs(comb-.12*slope*(.4+n)-.06*(m-.5))))*step(0.,slope)*(1.-smoothstep(.5,1.,(slope+half_)/size.x))*smoothstep(.45,.6,cloud(vec2(z*3.,sign(x-mid)*7.+fx.w)));
 float show_=max(open,hair*.8);
 float lip=(1.-smoothstep(0.,.42,slope-.25*(n-.5)))*(1.-gap)*open;
 vec3 earth=vec3(.15,.11,.075)*(.35+m)*mix(1.,.35,dusk);
 vec3 c=deep*gap+(dye.r>.5?gory(k*.8):molten(k*.75))*twig*(1.-gap)*show_+earth*lip*.7;
 float cover=clamp(max(gap*step(.02,show_),twig*show_)+lip*.7,0.,1.)*gone;
 ALBEDO=c*gone;
 ALPHA=cover;
}
