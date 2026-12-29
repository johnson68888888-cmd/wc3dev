// An almond-shaped iris in three dimensions. Barbs add successive fans of fibres, then the lids close.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,blend_mix;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying vec3 tint;
varying vec3 state;
void vertex(){
 f=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 float id=VERTEX.z;
 float u=UV.x;
 float a=random2(vec2(id,7.4));
 float b=random2(vec2(9.2,id));
 float s=mod(id,2.)<1.?-1.:1.;
 float band=step(2.,id);
 float w=UV.y;
 float radius=sin(u*PI);
 float height=.254*(.497+.56*f.y)*f.w;
 float outwards=.067+.39*a;
 float dx=sin(u*9.69+id+f.x*3.7)*.026+.013*sin(u*23.1-f.x*6.13+id*7.);
 float rim=mix(.73,.76+outwards*.51,band);
 float x=(u-.5)*rim*2.;
 float y=radius*height*s;
 float thin=.006+.029*b*b;
 float lift=radius*(.69*b*b+.039+dx);
 float z=.18*radius*(1.-w*w);
 if(band>.5){
  y+=s*(lift*.347+dx*radius+(w-.5)*thin);
  z=(a-.4)*radius*.41+dx;
 }else y*=w;
 VERTEX=vec3(x,y,z);
 state=vec3(band,a,b);
}
void fragment(){
 float x=(UV.x-.5)*2.;
 float y=UV.y;
 x-=.037*sin(f.x*4.21)*sin(PI*f.y);
 vec3 red=vec3(2.439,.011,.133);
 vec3 violet=vec3(.439,.016,1.29);
 vec3 hot=vec3(3.21,.967,.327);
 float n=surf(vec2(x*6.7+f.x*.39,y*1.17+state.y*11.6));
 float edge=pow(unit(1.-abs(y-.873)*7.6),2.);
 float radius=length(vec2(x*3.67,y));
 float theta=atan(y,x*3.67+.0001);
 float stria=surf(vec2(theta*18.4,radius*2.5-.94*f.x));
 float vessel=exp(-abs(n-.514+.14*sin(7.1*x-1.7*y+f.x))*72.);
 float glint=exp(-length(vec2((x-.06)*4.1,(y-.471)))*18.);
 float pupil=abs(x)*10.3+.92*pow(unit(y),2.74)+f.z*.173;
 float core=1.-smoothstep(.65,.97,radius);
 vec3 flesh=mix(vec3(.024,.002,.023),violet,.127*n);
 flesh+=red*(n*.066+edge*.467+vessel*.32);
  float stripe=sin(89.*theta+11.3*stria);
 vec3 iris=mix(red*.34,hot,stria*stria+.186+.17*stripe)*smoothstep(.61,.71,pupil);
 iris+=hot*.61*exp(-abs(pupil-.713)*13.)+vec3(4.1)*glint;
 vec3 light=mix(flesh,iris,core);
 if(state.x>.5)light=mix(violet,red,state.y)*(.18+1.871*n*n);
 float strength=windowed(UV.x,.092)*smoothstep(.0,.48,f.y)*f.w;
 ALBEDO=tint*light*(1.+f.z*.41);
 ALPHA=strength*mix(1.,windowed(y,.47)*(.3+.63*state.z),state.x);
}
