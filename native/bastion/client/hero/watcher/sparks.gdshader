// Each filament has its own length in metres so the gold breaks up close behind the moving point.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform float tail;
varying vec4 plume;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float a=random2(vec2(i,fx.z));
 float b=random2(vec2(i,3.24));
 float core=1.-step(.5,i);
 float span=length(MODEL_MATRIX[2].xyz);
 float back=UV.x*min(fx.x*span,1.52+7.6*b*b+2.*core);
 float u=fx.x-back/max(span,.001);
 float turn=a*TAU+back*(.78+2.1*b)-fx.y*7.;
 float curl=(.25+.66*a)*(1.-core)*smoothstep(.0,.32,back);
 vec2 side=vec2(cos(turn),sin(turn))*curl;
 vec4 at=MODELVIEW_MATRIX*vec4(side,u,1.);
 vec2 axis=normalize(MODELVIEW_MATRIX[2].xy+.00001);
 float radius=length(MODEL_MATRIX[0].xyz);
 at.xy+=vec2(-axis.y,axis.x)*(UV.y-.5)*radius*(.077+.078*a+.19*core);
 POSITION=PROJECTION_MATRIX*at;
 plume=vec4(back,a,core,fx.w);
}
void fragment(){
 float d=plume.x;
 float n=cloud(vec2(d*3.76,plume.y*57.3+UV.y*.23));
 float hot=exp(-d*1.38);
 float rag=smoothstep(.24,.62,n+.21*plume.z);
 float strength=(1.-smoothstep(.07,tail,plume.w))*(1.-smoothstep(.51,1.,UV.x));
 float width=1.-abs(2.*UV.y-1.);
 ALBEDO=mix(vec3(.56,.12,.016),vec3(3.6,1.86,.36),hot)*(.65+n);
 ALPHA=strength*width*rag*(.36+.77*hot)*smoothstep(.01,.24,d);
}
