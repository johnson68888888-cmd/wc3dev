// Ground that has gone soft: rafts of black crust drift on the melt and tear open over it. A circle or a lane with
// round ends, by its two sides. fx: heat, how far it has spread 0..1, seed, clock.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/ramp.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
varying flat vec2 size;
void vertex(){
 fx=INSTANCE_CUSTOM;
 size=vec2(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[2].xyz));
 VERTEX.xz*=1.1;
 pos=VERTEX.xz*size;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.036+.01*fract(fx.z*.37)-MODEL_MATRIX[3].y;
}
void fragment(){
 float r=min(size.x,size.y);
 float d=length(max(abs(pos)-(size-vec2(r)),0.))/r;
 vec2 p=at*.62+fx.z*.13;
 vec2 bend=vec2(surf(p*1.3+fx.w*.035),surf(p*1.3+9.-fx.w*.028))-.5;
 float a=surf(p+bend*1.7);
 float b=surf(at*2.4+bend*2.6);
 float g=cloud(at*29.);
 float rim=d+.75*(surf(at*.9+fx.z)-.5)+.25*(b-.5);
 float cover=1.-smoothstep(fx.y*.92-.26,fx.y*.92,rim);
 if(cover<.004)discard;
 float inner=1.-smoothstep(0.,.75,rim/max(fx.y,.05));
 float torn=(.02+.2*smoothstep(.38,.68,cloud(p*1.9+3.)))*(.35+.9*inner)*smoothstep(0.,.7,fx.x);
 float raft=abs(a-.5)+(b-.5)*.09;
 float gap=1.-smoothstep(torn*.35,torn+.012,raft);
 float vein=(1.-smoothstep(0.,.02,abs(b-.5)))*smoothstep(.45,.62,a)*.55;
 float breathe=.62+.75*cloud(at*.8+vec2(fx.w*.6,-fx.w*.4));
 float k=fx.x*(gap*(.45+.75*inner)+vein*inner*.8)*breathe;
 float warm=exp(-max(raft-torn,0.)*22.)*fx.x*inner;
 vec3 crust=mix(vec3(.012,.010,.009),vec3(.07,.058,.05),smoothstep(.5,.78,b)*(.35+.8*g))*mix(1.,.35,dusk);
 crust+=vec3(.42,.035,.003)*warm*warm*(.3+.7*g);
 float black=cover*mix(.25,.95,smoothstep(.25,.75,cover*(.5+b*.9)));
 ALBEDO=(crust*(1.-gap)+molten(k)*max(gap,vein))*black;
 ALPHA=black;
}
