// Off-plane filaments spiral through the dust; the inner stream orbits much faster than the trailing end.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 hue;
varying vec3 trace;
varying float level;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float i=VERTEX.z+fx.z;
 float a=random2(vec2(i,.637));
 float b=random2(vec2(i,8.69));
 float c=random2(vec2(i,3.127));
 float d=random2(vec2(i,1.3));
 float u=UV.x;
 float tail=UV.y-.5;
 float phase=fract(d+fx.y*(.41+.28*a)+fx.x*.27);
 float life=windowed(phase,.27);
 float r=.281+.84*(1.-phase)*(.43+.59*b);
 float base=r+.24*u*(.42+c);
 float angle=i*2.3999+u*(1.4+2.93*c)-fx.y*(2.49+3.83*(1.-base))-fx.x*2.24;
 float w=(.0018+.011*pow(d,3.))*windowed(u,.19);
 vec2 outwards=vec2(sin(angle),cos(angle));
 float fold=broad(outwards*5.21+i-fx.y*.48)-.5;
 float radius=base+w*tail+fold*.027;
 float h=(a-.5)*(.09+.5*pow(c,4.))-.36*pow(u,3.)*(1.-phase)+fold*.037;
 vec3 pos=vec3(outwards.x*radius,h+w*tail,outwards.y*radius);
 VERTEX=pos;
 vec3 eye=normalize((INV_VIEW_MATRIX[3].xyz-MODEL_MATRIX[3].xyz));
 vec3 v=mat3(MODEL_MATRIX)*pos/length(MODEL_MATRIX[0].xyz);
 float front=dot(v,eye);
 float hidden=smoothstep(.191,.271,length(v-front*eye))*(front<0.?.71:1.);
 hue=mix(vec3(.123,.73,2.97),vec3(1.56,.19,2.42),b)*COLOR.rgb;
 trace=vec3(i,fx.y,r);
 level=.43*life*hidden*fx.w*windowed(u,.24)*(.98+.89*c+1.19*pow(a,5.));
}
void fragment(){
 float strand=1.-abs(2.*UV.y-1.);
 float n=cloud(vec2(UV.x*14.61+trace.y*5.1,trace.x*7.03+UV.y*.51));
 float glow=pow(unit(strand),2.5);
 ALBEDO=hue*(.32+1.74*n)+vec3(.55,.79,.87)*glow;
 ALPHA=level*glow*(1.-smoothstep(.52,1.09,trace.z));
}
