// Capillary breakup throws small droplets clear of the large streams and then pulls them into the hand.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/artery.gdshaderinc"
varying vec3 color;
varying float life;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.w+19.88));
 float b=random2(vec2(id,72.32));
 float c=random2(vec2(id,49.78));
 float d=random2(vec2(id,361.74));
 float u=mix(f.z,f.y,fract(a+f.x*(.41+.73*b)));
 float th=id*2.398+f.x*6.13;
 float air=sin(PI*u);
 float curl=(.014+.147*b*b)*air;
 vec3 p=artery(u,f);
 p.xy+=vec2(cos(th),sin(th))*curl;
 p.y-=air*pow(c,6.)*.327;
 float k=windowed(u,.137)*smoothstep(.0,.193,f.y)*(1.-smoothstep(.631,1.,f.z));
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 vec3 slope=artery(u+.001,f)-artery(u,f);
 vec2 dir=normalize((MODELVIEW_MATRIX*vec4(slope,.0)).xy+.000001);
 float r=(.003+.023*pow(d,4.))*k*length(MODEL_MATRIX[0].xyz);
 eye.xy+=r*(dir*VERTEX.x*(1.+.54*b)+vec2(-dir.y,dir.x)*VERTEX.y);
 POSITION=PROJECTION_MATRIX*eye;
 color=COLOR.rgb*(vec3(.36,.001,.008)+vec3(1.37,.087,.027)*d);
 life=k;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float d=dot(p,p);
 float spec=exp(-24.*dot(p+.39,p+.39));
 ALBEDO=color*(.47+.72*d+spec*1.72)+vec3(.7,.27,.14)*spec;
 ALPHA=(1.-smoothstep(.63,1.,d))*life;
}
