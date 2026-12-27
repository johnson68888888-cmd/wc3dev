// Bounded droplets break from the moving tips. The passive draws them in, the strike sends them out.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying float light;
varying float strength;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float u=hash21(vec2(i,fx.w)),v=hash21(vec2(fx.w+i,18.11)),angle=i*2.4+fx.w;
 float f=fract(v+fx.y*(.51+.63*u));
 bool pull=fx.x<.5;
 float k=pull?1.-f:sqrt(f);
 float d=(.38+.66*u)*length(MODEL_MATRIX[0].xyz)*k;
 angle+=f*.83;
 vec3 p=MODEL_MATRIX[3].xyz;
 p.xz+=vec2(sin(angle),cos(angle))*d;
 float above=length(MODEL_MATRIX[1].xyz);
 float bottom=textureLod(terrain,p.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 p.y=bottom+.11+above*(pull?f*f+.29*(1.-f)*v:(.29+.8*v)*4.*f*(1.-f));
 vec2 side=vec2((pull?.061:.112)*(.46+.65*u),(.08+.22*v)*(.51+abs(1.-2.*f)));
 POSITION=PROJECTION_MATRIX*(VIEW_MATRIX*vec4(p,1.)+vec4(VERTEX.xy*side,0.,0.));
 light=.32+.72*v;
 strength=sin(f*PI)*(pull?.78:1.-smoothstep(.3,1.,fx.y/fx.z));
}
void fragment(){
 float r=length(UV*2.-1.);
 if(r>1.)discard;
 ALBEDO=mix(vec3(.28,.004,.009),vec3(2.56,.19,.145),light*(1.-r*r));
 ALPHA=(1.-smoothstep(.47,1.,r))*strength;
}
