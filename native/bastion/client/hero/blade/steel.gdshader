// The air behind a weapon. Every column of the sheet lies where the baked weapon was that moment before, so the light
// can never leave the steel: full width at the weapon, a thread on the path of its point where it ends.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform vec3 tip[60];
uniform vec3 hilt[60];
varying vec3 dye;
varying vec2 way;
varying float k;
int place(float f){
 int i=int(f);
 return i<40?clamp(i-20,0,19):clamp(i-60,20,59);
}
vec3 along(float pose,float w){
 float first=floor(pose/20.)*20.;
 float t=fract(pose);
 if(first>=100.){
  int base=place(pose);
  int end=min(59,base+1);
  return mix(mix(hilt[base],hilt[end],t),mix(tip[base],tip[end],t),w);
 }
 float next=pose+1.;
 if(next>=first+19.)next=first>99.?first:first+19.;
 float before=pose-1.;
 if(before<first)before=first>99.?before+19.:first;
 float after=next+1.;
 if(after>=first+19.)after=first>99.?first+1.:first+19.;
 // Twenty poses a clip: a smooth curve through them, or a fast blow would show its corners.
 int i=place(before),a=place(pose),b=place(next),j=place(after);
 vec4 f=.5*vec4(-t+2.*t*t-t*t*t,2.-5.*t*t+3.*t*t*t,t+4.*t*t-3.*t*t*t,t*t*t-t*t);
 return mix(hilt[i]*f.x+hilt[a]*f.y+hilt[b]*f.z+hilt[j]*f.w,tip[i]*f.x+tip[a]*f.y+tip[b]*f.z+tip[j]*f.w,w);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float u=UV.x;
 float past=u*fx.z;
 float pose=fx.x-fx.y*past;
 float first=floor(fx.x/20.)*20.;
 if(pose<first)pose=first>99.?pose+19.:first;
 float inner=mix(.3,.93,pow(u,.62));
 float w=mix(inner,1.015,UV.y);
 vec3 p=along(pose,w);
 float back=-COLOR.a*past;
 float bearing=atan(MODEL_MATRIX[2].x,MODEL_MATRIX[2].z)+back;
 float s=sin(back),c=cos(back);
 p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);
 p.y+=u*(.2*(broad(vec2(bearing*5.1,w*2.))-.5)-.05);
 VERTEX=p;
 dye=COLOR.rgb;
 way=vec2(COLOR.a!=0.?bearing:pose*.31,w);
 k=fx.w;
}
void fragment(){
 float u=clamp(UV.x,0.,1.),v=clamp(UV.y,0.,1.);
 vec2 p=vec2(way.x*2.546,way.y*15.);
 float n=cloud(p*vec2(1.,.55));
 float m=cloud(p*vec2(3.,2.6)+n*1.7);
 float fine=cloud(p*vec2(5.,7.3)+m);
 float torn=.52*n+.3*m+.18*fine;
 // It wears through from the back and from the inner edge.
 float comb=cloud(vec2(way.x*2.546,way.y*47.+n*.8));
 float left=smoothstep(.0,.2,torn*.6+comb*.5+.25-.68*u-.3*(1.-v)*(.35+u));
 float hair=exp(-(1.-v)*mix(34.,9.,u))*(1.-.72*u);
 float front=exp(-u*26.);
 float thread=pow(smoothstep(.45,.7,fine*.4+comb*.6),2.)*(1.-u);
 float body=left*(1.-u)*smoothstep(0.,.22,v);
 vec3 light=dye*(body*(.16+.2*n+1.2*thread)+.3*front*smoothstep(0.,.3,v))+(dye*.45+vec3(1.25,1.12,.98))*hair*left*1.5;
 ALBEDO=light*k;
 ALPHA=unit(body*(.24+.4*n+.3*thread)*k);
}
