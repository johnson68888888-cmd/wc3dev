// Fire blown out from the sword. The leading parcels brake against the ground and roll up into the plume.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec4 info;
varying vec3 flow;
varying vec3 dye;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.23*fx.z;
 float a=random2(vec2(id,1.63));
 float b=random2(vec2(id,2.39));
 float c=random2(vec2(id,1.46));
 float d=random2(vec2(id,3.31));
 float e=random2(vec2(id,4.16));
 float t=max(0.,fx.y-.094*a*a);
 float u=unit(t/(.28+.58*c));
 float rush=1.-exp(-18.7*t);
 float turn=(b<.5?-1.:1.);
 float ang=6.28*b+turn*.23*u;
 vec2 dir=vec2(cos(ang),sin(ang));
 float fan=.54+.54*abs(dir.x);
 float distance=(.076+(.234+.473*d)*rush+.178*u+.052*sin(u*5.41))*fan;
 float curl=sin(u*5.48+c*1.38);
 float h=(.043+.461*e*e)*rush+.79*u*(.49+.63*c)+.128*curl;
 h+=(.061+.177*c)*sin(ang+.37)*rush;
 vec3 p=vec3(dir.x*distance,h,dir.y*distance);
 vec3 at=(MODEL_MATRIX*vec4(p,1.)).xyz;
 float base=textureLod(terrain,at.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 at.y+=base-MODEL_MATRIX[3].y;
 float radius=length(MODEL_MATRIX[0].xyz);
 float span=(.127+.286*pow(c,1.3)+.157*d)*(.21+.84*rush+.21*u)*radius;
 vec4 q=VIEW_MATRIX*vec4(at,1.);
 vec2 local=VERTEX.xy*2.;
 q.xy+=local*vec2(1.14,.84+.67*a)*span*.5;
 POSITION=PROJECTION_MATRIX*q;
 float angle=turn*(u*4.21+b*2.3);
 vec2 seed=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)))*local;
 flow=vec3(seed*1.54+34.6*d,floor(id)+2.03*u);
 info=vec4(u,a,windowed(u,.116),d);
 dye=COLOR.rgb;
}
void fragment(){
 float d=length(2.*UV-1.);
 float b=field(flow);
 float n=field(flow*2.12+b*1.61);
 float m=cloud(flow.xy*8.21+n*1.13);
 float cloudiness=.451*b+.328*n+.221*m;
 float density=cloudiness+.083+.097*info.y-.66*d;
 float edges=smoothstep(.0,.24,density)*(1.-smoothstep(.71,.99,d));
 float k=info.z*edges*(1.-smoothstep(.24,.94,info.x));
 float hot=cloudiness+.109*density-.638*info.x+.227*(info.w-.51);
 vec3 smoke=vec3(.127,.064,.038)*(.46+.67*n);
 vec3 gas=mix(smoke,vec3(1.49,.241,.004),smoothstep(.07,.34,hot));
 gas=mix(gas,vec3(3.11,1.24,.063),smoothstep(.28,.49,hot));
 gas=mix(gas,vec3(4.38,2.66,.41),smoothstep(.46,.64,hot));
 ALBEDO=gas*dye*k*(.197+.069*smoothstep(.28,.44,info.x));
 ALPHA=k*.577;
}
