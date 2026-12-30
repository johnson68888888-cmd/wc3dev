// Sparks, chips and dust drawn round by the turning blade. A piece is struck off at the bearing the sword had then,
// is carried on round, falls behind and leaves over the rim. Custom: seconds of turning, seconds it lasts, seed, speed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
global uniform float dusk;
uniform vec3 tips[20];
varying vec3 dye;
varying vec3 look;
varying vec2 px;
vec3 path(float age,float r0,float out_by,float a0,float w,float y0,float vy,float g){
 float slow=(1.-exp(-3.4*age))/3.4;
 float a=a0+w*slow;
 float r=r0+out_by*(1.-exp(-2.6*age));
 return vec3(sin(a)*r,y0+vy*age-g*age*age,cos(a)*r);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.61;
 float a=random2(vec2(id,.73)),b=random2(vec2(id,2.31)),c=random2(vec2(id,5.17)),d=random2(vec2(id,7.9));
 float kind=a<.5?0.:(a<.72?1.:2.);
 float life=kind==0.?.22+.3*b:(kind==1.?.4+.35*b:.5+.5*b);
 float turn=floor(fx.x/life+c);
 float born=(turn-c)*life;
 float e=random2(vec2(id,turn*.37+1.3)),f=random2(vec2(id,turn*.71+4.7));
 float age=fx.x-born;
 float u=age/life;
 float R=length(MODEL_MATRIX[0].xyz);
 bool shown=born>=0.&&born<=fx.y&&u<1.;
 float sample_at=mod(3.+(born+.12)*22.,19.);
 int i=int(sample_at);
 vec3 tip=mix(tips[i],tips[i+1],fract(sample_at));
 float a0=-(min(fx.x,fx.y)-born)*fx.w+atan(tip.x,tip.z)-e*.5;
 float r0,y0,vy,g,w,away;
 if(kind==0.){r0=length(tip.xz)*(.72+.28*f)/R;y0=(tip.y-.1)/R;vy=(e-.35)*3.4/R;g=5./R;w=fx.w*.5;away=.1+.36*e;}
 else if(kind==1.){r0=.36+.4*f;y0=.08/R;vy=(1.7+2.6*e)/R;g=4.9/R;w=fx.w*.36;away=.1+.26*e;}
 else{r0=.42+.42*f;y0=.1/R;vy=(.35+.75*e)/R;g=0.;w=fx.w*.24;away=.08+.2*e;}
 vec3 p=path(age,r0,away,a0,w,y0,vy,g);
 vec3 q=path(age+.012,r0,away,a0,w,y0,vy,g);
 vec3 at=(MODEL_MATRIX*vec4(p,1.)).xyz;
 float ground=terrain_at(at.xz);
 at.y=max(at.y,ground+.03);
 vec4 eye=VIEW_MATRIX*vec4(at,1.);
 vec2 vel=(mat3(VIEW_MATRIX)*(mat3(MODEL_MATRIX)*(q-p))).xy;
 vec2 dir=normalize(vel+vec2(1e-5));
 vec2 size;
 if(kind==0.)size=vec2(.07+3.2*length(vel),.012+.016*d);
 else if(kind==1.)size=vec2(.05+.07*d,.035+.06*d);
 else size=vec2(1.05+1.2*u+.6*d,.34+.45*u);
 size*=shown?1.:0.;
 if(kind==1.)dir=vec2(cos(age*19.+id),sin(age*19.+id));
 eye.xy+=dir*VERTEX.x*size.x+vec2(-dir.y,dir.x)*VERTEX.y*size.y;
 POSITION=PROJECTION_MATRIX*eye;
 px=VERTEX.xy*2.;
 dye=COLOR.rgb;
 look=vec3(kind,u,d*37.+turn);
}
void fragment(){
 float d=length(px);
 if(look.x<.5){
  float core=unit(1.-abs(px.y))*unit(1.-px.x*px.x);
  ALBEDO=mix(vec3(2.6,1.35,.42),vec3(1.5,.32,.05),look.y)*core*core*(1.-look.y)*1.5;
  ALPHA=0.;
 }else if(look.x<1.5){
  float v=cloud(px*1.3+look.z);
  float a=1.-smoothstep(.72,.8,d+.4*(v-.5));
  ALBEDO=vec3(.13,.1,.075)*(.5+v)*(1.-.7*dusk)*a;
  ALPHA=a;
 }else{
  float n=surf(vec2(px.x*1.1,px.y*2.3)+look.z);
  float a=smoothstep(.12,.75,1.-d+.9*(n-.5))*(1.-smoothstep(.6,1.,d))*windowed(look.y,.3)*.3;
  ALBEDO=dye*(.5+.9*n)*(1.-.72*dusk)*a;
  ALPHA=a;
 }
}
