// Matter and light of the horde's blows on cards. Raw row: place and width, way and length (none: flat to the screen),
// seed. The colour and the age or how much of it is gone are in the custom data.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
// 0 dust, 1 vapour, 2 splinters, 3 drops, 4 strokes, 5 joints of a trail, 6 sparks.
uniform int kind;
uniform float clock;
varying flat vec4 tint;
varying flat float seed;
varying flat float broad;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 float wide=MODEL_MATRIX[3][0],tall=MODEL_MATRIX[3][1];
 seed=MODEL_MATRIX[0][2];
 tint=INSTANCE_CUSTOM;
 broad=wide;
 vec3 right=INV_VIEW_MATRIX[0].xyz,up=INV_VIEW_MATRIX[1].xyz;
 if(dot(way,way)>.5){
  up=way;
  right=normalize(cross(way,CAMERA_POSITION_WORLD-p));
 }
 if(kind==6){
  // A wide light stands a little nearer to the eye, so that the ground does not cut a line through it.
  vec3 to=CAMERA_POSITION_WORLD-p;
  float near=min(wide*.45*smoothstep(.2,.6,wide)/length(to),.5);
  p+=to*near;
  wide*=1.-near;
  tall*=1.-near;
 }
 // Strokes and trails begin at their foot.
 float y=VERTEX.y+(kind==4||kind==5?.5:0.);
 VERTEX=(VIEW_MATRIX*vec4(p+right*VERTEX.x*wide+up*y*tall,1.)).xyz;
}
void billow(vec2 p,float r,float u,out vec3 c,out float a){
 // Vapour has a lit and a shaded side in every billow, and holes: an even cloud of colour is paint.
 float n=cloud(p*1.9+vec2(seed*3.7,u*1.6-clock*.25));
 float curl=cloud(p*4.6+n*2.4+vec2(-u*1.2,seed*5.1));
 float fine=cloud(p*11.+curl*2.7);
 float lit=cloud(p*1.9+vec2(seed*3.7+.32,u*1.6-clock*.25-.4));
 float body=smoothstep(.08,.75,1.-r+(n-.5)*1.25+(curl-.5)*.8)*smoothstep(.3,.6,curl*.6+fine*.25+n*.2);
 a=body*ebb(1.,.72,r)*smoothstep(0.,.12,u)*ebb(1.,.1,u)*.4;
 float relief=clamp(.5+(n-lit)*2.6+p.y*.2,0.,1.);
 float edge=filament(curl-.5,9.,2.);
 c=tint.rgb*mix(vec3(.16),vec3(1.),relief)*(.55+.55*fine)*dim(.55)*a+tint.rgb*edge*relief*a*.55;
}
void slime(vec2 uv,vec2 p,float u,out vec3 c,out float a){
 // Flung slime: a heavy uneven head, a neck that thins and tears into beads. Dirty and dull, lit only through its rim.
 float bend=swell(vec3(uv.y*2.6,seed*7.,1.))*.34*(1.-uv.y);
 float neck=mix(.07,.72,smoothstep(.3,.8,uv.y))*sqrt(ebb(1.,.8,uv.y));
 float half_=neck*(1.+swell(vec3(uv.y*8.,seed*3.,2.))*.7)*step(-.32,swell(vec3(uv.y*9.,seed*5.,3.))+uv.y*.8);
 float x=(p.x+bend)/max(half_,.001);
 float body=ebb(1.,.6,abs(x))*(1.-u);
 float grit=swell(vec3(p*5.,seed*9.))*.5+.5;
 float glow=smoothstep(.3,.95,abs(x));
 float shine=ebb(.35,.05,length(vec2(x+.35,(uv.y-.74)*6.)))*.16;
 vec3 mire=mix(tint.rgb*vec3(.62,.52,.6),vec3(dot(tint.rgb,vec3(.3,.5,.2)))*vec3(.42,.36,.24),.25+.4*grit);
 a=body*mix(.95,.7,glow);
 c=(mire*(.35+.45*grit)+tint.rgb*glow*.3+shine)*dim(.45)*body;
}
void silk_strand(vec2 uv,vec2 p,float u,out vec3 c,out float a){
 float left=max(1.-mix(seed,u,uv.y),0.);
 float body=ebb(1.,.1,abs(p.x)/max(left,.05))*left*left;
 a=body*.18;
 c=tint.rgb*body;
 // Silk is a fibre and not a light: round, dull at its sides, with a gleam here and there.
 float pale=smoothstep(.45,.62,tint.b/max(tint.r,.01))*step(tint.b,tint.r);
 if(pale>0.){
  float x=clamp(abs(p.x)/max(left,.05),0.,1.);
  float there=ebb(1.,.72,x)*min(left*1.6,1.);
  float gleam=pow(max(1.-abs(p.x/max(left,.05)+.3),0.),5.)*(.4+.6*sin(uv.y*9.+seed*40.+clock*2.)*.5+.3);
  vec3 fibre_=tint.rgb*(.1+.24*sqrt(1.-x*x))*dim(.4)+tint.rgb*gleam*.35;
  c=mix(c,fibre_*there,pale);
  a=mix(a,there*.82*min(tint.r*1.5,1.),pale);
 }
}
void fragment(){
 vec2 uv=vec2(UV.x,1.-UV.y);
 vec2 p=uv*2.-1.;
 float u=tint.w;
 float r=length(p);
 vec3 c=vec3(0.);
 float a=0.;
 if(kind==0){
  float n=surge(vec3(p*1.4+seed,u*1.8+clock*.1));
  float lump=swell(vec3(p*3.3-seed,u*2.));
  float body=smoothstep(.08,.7,1.-r+n*.65+lump*.15-u*.3);
  a=body*ebb(1.,.78,r)*smoothstep(0.,.06,u)*ebb(1.,.35,u)*.55;
  c=tint.rgb*max(p.y*.35+lump*.25+.8,.3)*dim(.32)*a;
 }else if(kind==1){
  billow(p,r,u,c,a);
 }else if(kind==2){
  float blade=abs(p.x)+p.y*p.y*.62-.42;
  float sliver=max(abs(p.x)-.16+swell(vec3(p*5.,seed))*.07,abs(p.y)-.95);
  float shape=fract(seed)>.5?sliver:blade;
  a=ebb(.02,-.05,shape)*(1.-u);
  c=tint.rgb*(p.y*.2+.85-ebb(.05,0.,abs(p.x))*.25)*dim(.32)*a;
 }else if(kind==3){
  slime(uv,p,u,c,a);
 }else if(kind==4){
  float width=uv.y*.85+.15;
  float body=ebb(1.,.15,abs(p.x)/width)*smoothstep(0.,.55,uv.y-u*.5)*ebb(1.,.92,uv.y)*(1.-u);
  a=body*.18;
  c=tint.rgb*body;
 }else if(kind==5){
  silk_strand(uv,p,u,c,a);
 }else{
  // A small one is a spark. A wide one burns: strands wind up out of a small heart, it is never a smooth ball.
  float ball=pow(max(1.-r,0.),2.2)+ebb(.4,0.,r);
  float wide_=smoothstep(.16,.42,broad);
  vec4 great=wide_>0.?plasma(p,clock*1.3,fract(broad*7.3),tint.rgb):vec4(0.);
  c=mix(tint.rgb*ball,great.rgb,wide_);
  a=great.a*wide_*min(max(tint.r,max(tint.g,tint.b)),1.);
 }
 ALBEDO=c;
 ALPHA=a;
}
