// Matter and light of the horde's blows on cards. Raw row: place and width, way and length (none: flat to the screen),
// seed. The colour and the age or how much of it is gone are in the custom data.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
// 0 dust, 1 vapour, 2 splinters, 3 drops, 4 strokes, 5 joints of a trail, 6 sparks.
uniform int kind;
uniform float clock;
varying flat vec4 tint;
varying flat float seed;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 float wide=MODEL_MATRIX[3][0],tall=MODEL_MATRIX[3][1];
 seed=MODEL_MATRIX[0][2];
 tint=INSTANCE_CUSTOM;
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
  float n=surge(vec3(p*1.1+seed,u*1.3-clock*.2));
  float curl=swell(vec3(p*2.1+n*1.4,seed+u));
  float wisp=ebb(.75,.05,abs(curl))*.75+.25;
  float body=smoothstep(.1,.95,1.-r+n*.55)*wisp;
  a=body*ebb(1.,.78,r)*smoothstep(0.,.12,u)*ebb(1.,.1,u)*.26;
  c=tint.rgb*dim(.55)*a;
 }else if(kind==2){
  float blade=abs(p.x)+p.y*p.y*.62-.42;
  float sliver=max(abs(p.x)-.16+swell(vec3(p*5.,seed))*.07,abs(p.y)-.95);
  float shape=fract(seed)>.5?sliver:blade;
  a=ebb(.02,-.05,shape)*(1.-u);
  c=tint.rgb*(p.y*.2+.85-ebb(.05,0.,abs(p.x))*.25)*dim(.32)*a;
 }else if(kind==3){
  float body=ebb(1.,.86,r)*(1.-u);
  float lit=p.y*.3-p.x*.15+.45;
  float through=smoothstep(.35,.95,r)*ebb(.7,-.9,p.y)*.5;
  float shine=ebb(.2,.05,length(p-vec2(-.32,.4)))*.3;
  a=body*.94;
  c=(tint.rgb*(lit+through)+shine)*dim(.45)*body;
 }else if(kind==4){
  float width=uv.y*.85+.15;
  float body=ebb(1.,.15,abs(p.x)/width)*smoothstep(0.,.55,uv.y-u*.5)*ebb(1.,.92,uv.y)*(1.-u);
  a=body*.18;
  c=tint.rgb*body;
 }else if(kind==5){
  float left=max(1.-mix(seed,u,uv.y),0.);
  float body=ebb(1.,.1,abs(p.x)/max(left,.05))*left*left;
  a=body*.18;
  c=tint.rgb*body;
 }else{
  c=tint.rgb*(pow(max(1.-r,0.),2.2)+ebb(.4,0.,r));
 }
 ALBEDO=c;
 ALPHA=a;
}
