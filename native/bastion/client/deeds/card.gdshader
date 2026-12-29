// Vapour, drops and light on cards. Raw row: place and width, direction and length (none: flat to the screen), seed.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/embers.gdshaderinc"
#include "res://deeds/cutair.gdshaderinc"
// 0 vapour, 1 a drop, 2 light, 3 soot that still burns inside, 4 a spark, 5 a torn strand of soul, 6 dust that stands.
uniform int kind;
uniform float clock;
uniform sampler2D behind:hint_depth_texture,filter_nearest,repeat_disable;
varying flat vec4 tint;
varying flat float seed;
varying flat float broad;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 vec3 way=vec3(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1]);
 float wide=MODEL_MATRIX[3][0],tall=MODEL_MATRIX[3][1];
 seed=MODEL_MATRIX[0][2];
 tint=INSTANCE_CUSTOM;
 // A spark has a hot core. A wide halo is only air that is lit: it never hides the body it hangs on.
 broad=smoothstep(.7,2.6,wide);
 vec3 right=INV_VIEW_MATRIX[0].xyz,up=INV_VIEW_MATRIX[1].xyz;
 if(dot(way,way)>.5){
  up=way;
  right=normalize(cross(way,CAMERA_POSITION_WORLD-p));
 }
 VERTEX=(VIEW_MATRIX*vec4(p+right*VERTEX.x*wide+up*(VERTEX.y+(kind==6?.5:0.))*tall,1.)).xyz;
}
void beaded_drop(vec2 uv,vec2 p,float u,out vec3 color_out,out float opacity_out){
 float half_=smoothstep(0.,.74,uv.y)*sqrt(ebb(1.,.8,uv.y))*.78;
 float beads=sin(seed+uv.y*9.)*.16*ebb(.7,.2,uv.y);
 float body=half_+beads*half_-abs(p.x);
 float a=smoothstep(0.,.2,body)*u;
 float spot=length(vec2(p.x+.22,(uv.y-.78)*2.4));
 color_out=(tint.rgb*mix(1.1,.66,smoothstep(0.,.6,body))+vec3(.1,.1,.09)*ebb(.2,.05,spot))*dim(.34)*a;
 opacity_out=a;
}
void ash_cloud(vec2 p,float u,out vec3 color_out,out float opacity_out){
 float n=surge(vec3(p*1.25+seed,u*1.5+clock*.12+seed));
 float lump=surge(vec3(p*2.7-seed,u+n*.8));
 float body=smoothstep(.05,.75,1.-length(p)+n*.7+lump*.22-u*.34);
 vec3 ash=vec3(.092,.078,.07)*max(p.y*.3+lump*.9+.62,.2)*dim(.34);
 vec3 glow=blaze(lump*.5+.36)*ebb(.36,0.,u)*(.6-p.y*.4)*.4*tint.r;
 float a=body*smoothstep(0.,.07,u)*ebb(1.,.42,u)*.62;
 color_out=(ash+glow)*a;
 opacity_out=a;
}
void plasma_light(vec2 p,out vec3 color_out,out float opacity_out){
 float d=length(p);
 // Small ones are a hot point in a breath of colour, not a ball.
 float point=pow(max(1.-d,0.),5.)*.9+ebb(.17,.02,d)*1.7;
 // A great light is plasma: hot folds over dark ones, never a smooth ball.
 vec4 great=broad>0.?plasma(p,clock*1.3,fract(dot(tint.rgb,vec3(1.7,2.9,.6))),tint.rgb):vec4(0.);
 color_out=mix(tint.rgb*point,great.rgb,broad);
 opacity_out=great.a*broad*min(max(tint.r,max(tint.g,tint.b)),1.);
}
void rising_veil(vec2 uv,vec2 p,float u,out vec3 color_out,out float opacity_out){
 float flow=uv.y*2.1-clock*1.7;
 float bend=surge(vec3(seed,flow*.9,seed+clock*.25));
 float fine=swell(vec3(p.x*2.4+seed,flow*2.2,seed-clock*.5));
 float show=smoothstep(0.,.3,uv.y)*ebb(1.,.62,uv.y)*ebb(1.,.7,abs(p.x))*u;
 float off=p.x+bend*.75;
 float veil=smoothstep(0.,1.1,1.-abs(off)*1.5+fine*.35);
 float twist=bend*1.6+flow*1.4+seed;
 float line=ebb(.34,0.,abs(off-sin(twist)*.24)+fine*.09)+ebb(.26,0.,abs(off+cos(twist)*.3)+fine*.1)*.6;
 color_out=(tint.rgb*(veil*.75+line*line*.7)+vec3(.028,.026,.036)*line*line)*show;
 opacity_out=veil*.5*show;
}
void smoke_column(vec2 uv,vec2 p,float u,out vec3 color_out,out float opacity_out){
 float n=surge(vec3(p.x*1.4+seed,uv.y*1.2-u*1.6,seed+clock*.12));
 float lump=surge(vec3(p.x*3.1-seed,uv.y*2.6-u*2.2,seed));
 float side=1.-abs(p.x+n*.42)/(uv.y*.42+.4);
 float body=smoothstep(.02,.62,side+n*.7+lump*.35-u*.35);
 float a=body*ebb(1.,.8,abs(p.x))*ebb(.98,.3,uv.y+n*.22)*smoothstep(0.,.2,uv.y-p.x*p.x*.3+n*.12)*ebb(1.,.34,u)*.74;
 color_out=tint.rgb*max(lump*.85-p.x*.22+uv.y*.28+.72,.25)*dim(.34)*a;
 opacity_out=a;
}
void fragment(){
 vec2 uv=vec2(UV.x,1.-UV.y);
 vec2 p=uv*2.-1.;
 float u=tint.w;
 if(kind==0){
  float n=surge(vec3(p*1.15+seed,u*1.1+clock*.16+seed));
  float lump=surge(vec3(p*2.6-seed,u+n*.9));
  float r=length(p);
  float body=smoothstep(.06,.9,1.-r+n*.72+lump*.3-u*.42);
  // Vapour thins out where it meets a body or the ground instead of being cut there.
  vec4 q=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(behind,SCREEN_UV).r);
  float gap=soft_depth(VERTEX.z,q,.9);
  float a=gap*body*smoothstep(0.,.14,u)*ebb(1.,.4,u)*ebb(1.,.75,r)*.46;
  ALBEDO=tint.rgb*max(lump+p.y*.3+.72,.22)*dim(.34)*a;
  ALPHA=a;
 }else if(kind==1){
  beaded_drop(uv,p,u,ALBEDO,ALPHA);
 }else if(kind==3){
  ash_cloud(p,u,ALBEDO,ALPHA);
 }else if(kind==4){
  plasma_light(p,ALBEDO,ALPHA);
 }else if(kind==5){
  rising_veil(uv,p,u,ALBEDO,ALPHA);
 }else if(kind==6){
  smoke_column(uv,p,u,ALBEDO,ALPHA);
 }else{
  // Light fades into the ground and the bodies it reaches instead of being cut there.
  vec4 q=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(behind,SCREEN_UV).r);
  ALBEDO=tint.rgb*pow(max(1.-length(p),0.),2.4)*soft_depth(VERTEX.z,q,.9);
  ALPHA=0.;
 }
}
