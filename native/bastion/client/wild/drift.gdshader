// What comes off a wild lord without end, each speck with its own life and place, so that it can be drawn at any moment.
// 0 embers rise, 2 ash sinks, 3 blood is drawn out of the soil into the heart,
// 4 dead leaves turn as they fall, 5 one burst of drops. Basis: how far round the point, and how high.
// fx: kind, strength, clock (or age), seed. dye: his way in metres a second, 1 for blood.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/ramp.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec4 tone;
varying flat float shape;
float land(vec2 p){return textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r;}
// `u` of its life of `life` seconds; `lies` tells how long it has been on the ground.
vec3 place(int kind,vec3 p,vec3 size,float u,float life,vec4 k,vec2 way,out float lies){
 float turn=TAU*k.x,t=u*life;
 vec3 dir=vec3(sin(turn),0.,cos(turn));
 lies=0.;
 vec3 q=p;
 if(kind==0){
  q+=dir*size.x*sqrt(k.y)*(.6+.7*u)+vec3(.22*sin(u*7.+k.z*20.),size.y*(u*(.5+.7*k.z)+.35*(k.y-.5)),.22*cos(u*6.+k.y*20.));
  q.xz-=way*t*.8;
 }else if(kind==5){
  float up=size.y*(1.2+3.4*k.z);
  q+=dir*size.x*(.15+1.5*k.y)*t;
  q.y+=up*t-5.5*t*t;
  float under=land(q.xz)+.05;
  if(q.y<under){lies=1.;q.y=under;}
 }else if(kind==2){
  q+=dir*size.x*(.3+k.y)+vec3(.5*sin(t*1.1+k.z*9.),size.y*(1.-u*1.1)*(.4+.6*k.z),.5*cos(t*.9+k.x*9.));
  q.xz-=way*t;
  q.y=max(q.y,land(q.xz)+.05);
 }else if(kind==3){
  vec3 from=p+dir*size.x*sqrt(.08+.92*k.y);
  from.xz-=way*t;
  from.y=land(from.xz)+.05;
  float high=(.4+1.7*k.z*k.z)*pow(min(u/.72,1.),1.4);
  float pull=clamp((u-.72)/.28,0.,1.);
  from+=vec3(.16*sin(t*1.7+k.w*9.),high,.16*cos(t*1.3+k.z*9.));
  q=mix(from,p,pow(pull,2.6));
 }else{
  q+=dir*size.x*(.35+.75*k.y)+vec3(.45*sin(t*1.6+k.z*9.),size.y*(1.-u*1.35)*(.55+.45*k.z),.45*cos(t*1.3+k.x*9.));
  q.xz-=way*t;
  float under=land(q.xz)+.06;
  if(q.y<under){lies=1.;q.y=under;}
 }
 return q;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int kind=int(fx.x+.5);
 vec3 size=vec3(length(MODEL_MATRIX[0].xyz),length(MODEL_MATRIX[1].xyz),0.);
 float id=VERTEX.z+fx.w*1.37;
 float r=random2(vec2(id,1.9));
 float life=(kind==0?1.7:kind==2?4.2:kind==3?3.1:kind==4?4.6:1.6)*mix(.75,1.35,r);
 float turn=kind==5?min(fx.z/life,1.):fx.z/life+random2(vec2(id,8.3))*9.;
 float lap=kind==5?0.:mod(floor(turn),89.),u=kind==5?turn:fract(turn);
 vec4 k=vec4(random2(vec2(id+lap,3.1)),random2(vec2(id-lap,.77)),random2(vec2(id+lap*1.7,5.3)),r);
 float lies,before;
 vec3 p=place(kind,MODEL_MATRIX[3].xyz,size,u,life,k,COLOR.rg,lies);
 vec3 q=place(kind,MODEL_MATRIX[3].xyz,size,max(0.,u-(kind==5?.05:.028)/life),life,k,COLOR.rg,before);
 vec4 head=VIEW_MATRIX*vec4(p,1.),tail=VIEW_MATRIX*vec4(q,1.);
 float pixel=1.1*-head.z/(abs(PROJECTION_MATRIX[1][1])*VIEWPORT_SIZE.y);
 float w=(kind==5?.017+.042*r*r*r:kind==3?.013+.03*r*r*r:kind==4?.085+.07*r:kind==2?.02+.03*r:.02+.02*r*r);
 float seen=clamp(w/pixel,.3,1.);
 w=max(w,pixel);
 vec2 dir=normalize(head.xy-tail.xy+vec2(1e-5,2e-5));
 vec4 at=mix(tail,head,UV.y);
 shape=0.;
 if(lies>.5&&kind!=4){
  // Flat on the soil, a small round stain.
  vec3 flat_=p+vec3(UV.x-.5,0.,UV.y-.5)*w*4.6;
  at=VIEW_MATRIX*vec4(flat_,1.);
 }else if(kind==4||kind==2){
  float a=k.x*TAU+(lies>.5?0.:u*life*(2.+3.*k.y)),b=k.y*TAU+(lies>.5?1.4:u*life*(1.4+2.*k.z));
  vec3 x=vec3(cos(a),sin(b)*.7,sin(a)),y=normalize(cross(x,vec3(sin(b),cos(b),.3)));
  if(lies>.5){x=vec3(cos(a),.05,sin(a));y=vec3(-sin(a),.08,cos(a));}
  at=VIEW_MATRIX*vec4(p+x*(UV.x-.5)*w*2.+y*(UV.y-.5)*w*(kind==4?1.05:1.6),1.);
  shape=kind==4?1.:2.;
 }else if(kind==0)at=head+vec4((UV.x-.5)*2.*w,(UV.y-.5)*3.4*w,0.,0.);
 else at.xy+=vec2(-dir.y,dir.x)*(UV.x-.5)*2.*w+dir*(UV.y-.5)*2.*w;
 POSITION=PROJECTION_MATRIX*(fx.y<.02?vec4(0.,-900.,0.,1.):at);
 float there=smoothstep(0.,.1,u)*(1.-smoothstep(.72,1.,u))*seen*step(.001,fx.z);
 bool red=COLOR.b>.5;
 vec3 c;
 float thick;
 if(kind==0){c=molten(1.5-1.05*u)*(.7+.5*sin(fx.z*(7.+9.*k.x)+k.y*40.));thick=.15;}
 else if(kind==2){c=mix(vec3(.03,.026,.025),vec3(.11,.1,.095),k.y)*mix(1.,.35,dusk);thick=.9;}
 else if(kind==4){c=(red?mix(vec3(.17,.012,.012),vec3(.09,.035,.012),k.z):mix(vec3(.035,.062,.03),vec3(.1,.066,.028),k.z))*(.55+.9*k.y)*mix(1.,.4,dusk);thick=1.;}
 else if(red||kind==3){c=gory(kind==3?.6+.65*u:.5+.35*k.y)*mix(1.,.6,dusk);thick=.95;}
 else{float cool=lies>.5?1.-1.1*u:kind==5?1.3-.5*k.y-.7*u:1.25-.5*k.y;c=molten(cool)+vec3(.012);thick=.9;}
 // A spark is light and nothing else: small, soft and never drawn out into a drop.
 if(kind==0){shape=3.;thick=0.;}
 tone=vec4(c*there*min(fx.y,1.),thick*there*min(fx.y,1.));
}
void fragment(){
 vec2 p=UV*2.-1.;
 float k;
 if(shape==1.){
  // A narrow leaf with a rib.
  float side=abs(p.y)-.72*(1.-p.x*p.x)*(1.-.25*p.x);
  k=(1.-smoothstep(-.06,.04,side))*(.72+.4*smoothstep(0.,.14,abs(p.y)));
 }else if(shape==3.){
  float d=length(p);
  k=pow(max(0.,1.-d),2.2)+1.-smoothstep(0.,.42,d);
 }else k=smoothstep(1.,.45,length(p)+(shape==2.?.35*sin(p.x*9.+p.y*5.):0.));
 ALBEDO=tone.rgb*k;
 ALPHA=tone.a*min(k,1.);
}
