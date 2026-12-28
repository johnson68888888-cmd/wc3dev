// Power that leaps over an awakened hero: jagged threads that jump from place to place, each alive for a blink.
// Basis: the reach round him and his height. fx: kind of the hero, strength, seed, 0.
shader_type spatial;
render_mode unshaded,blend_add,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform float clock;
varying vec2 at;
varying float life;
varying flat vec4 fx;
vec3 seat(float a){
 float turn=random2(vec2(a,1.7))*TAU,h=random2(vec2(a,5.1));
 return vec3(sin(turn)*mix(.5,.26,h),h*.95,cos(turn)*mix(.5,.26,h));
}
vec3 path(float s,float id,vec3 a,vec3 b){
 vec3 p=mix(a,b,s);
 // It bows out round the body and breaks at every joint.
 p.xz*=1.+.45*sin(s*PI);
 float bend=sin(s*PI);
 float k=floor(s*8.),f=fract(s*8.);
 vec3 j0=vec3(random2(vec2(id,k)),random2(vec2(id+3.,k)),random2(vec2(id+7.,k)))-.5;
 vec3 j1=vec3(random2(vec2(id,k+1.)),random2(vec2(id+3.,k+1.)),random2(vec2(id+7.,k+1.)))-.5;
 float m=floor(s*33.+.5);
 vec3 fine=vec3(random2(vec2(id+1.,m)),random2(vec2(id+5.,m)),random2(vec2(id+9.,m)))-.5;
 return p+(mix(j0,j1,f)*.17+fine*.075)*bend;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 float rate=5.+3.*random2(vec2(VERTEX.z,fx.z));
 float beat=clock*rate+random2(vec2(VERTEX.z+3.,fx.z))*9.;
 float id=VERTEX.z*17.+mod(floor(beat),83.)*3.1+fx.z;
 float u=fract(beat);
 float s=UV.x;
 vec3 a=seat(id),b=seat(id+40.);
 // Every other one strikes the ground.
 if(random2(vec2(id,11.))>.55){float t=random2(vec2(id,2.2))*TAU;b=vec3(sin(t),.02,cos(t))*vec3(.72,1.,.72);}
 vec3 p=(MODEL_MATRIX*vec4(path(s,id,a,b),1.)).xyz,q=(MODEL_MATRIX*vec4(path(s+.031,id,a,b),1.)).xyz;
 vec3 eye=normalize(CAMERA_POSITION_WORLD-p);
 vec3 side=normalize(cross(q-p,eye)+vec3(1e-5,0.,0.));
 float w=max(.1,3.*distance(p,CAMERA_POSITION_WORLD)/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y));
 p+=side*(UV.y*2.-1.)*w;
 bool on=random2(vec2(id,8.8))<.62;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(on&&fx.y>.02?p:vec3(0.,-900.,0.),1.);
 at=vec2(s,UV.y*2.-1.);
 life=(1.-u)*step(u,.75)*(.55+.45*step(.3,fract(u*7.)));
}
void fragment(){
 vec3 hue=fx.x<.5?vec3(2.6,1.8,.8):fx.x<1.5?vec3(2.6,.9,.18):fx.x<2.5?vec3(2.6,.22,.16):vec3(.5,1.5,3.);
 float x=abs(at.y);
 float core=smoothstep(.1,.02,x)*(.45+.55*cloud(vec2(at.x*30.+fx.z,clock*9.))),glow_=square(square(unit(1.-x)))*.42;
 float ends=smoothstep(0.,.08,at.x)*smoothstep(1.,.85,at.x);
 ALBEDO=(mix(hue,vec3(3.),.55)*core+hue*glow_)*ends*life*fx.y;
}
