// Drawn shapes for what noise cannot shape: splats, smoke, soul fire, scorch, flying soil. Raw row: place
// and size, turn,
// and the cell of the picture with its own turn as a fraction. Splats, rings, twirls and scorch lie on the ground.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform sampler2D back:hint_screen_texture,filter_linear_mipmap,repeat_disable;
uniform sampler2D shapes:filter_linear_mipmap_anisotropic,repeat_disable;
varying flat vec4 tint;
varying flat float seed;
varying vec2 uv;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float size=MODEL_MATRIX[3][0],turn=MODEL_MATRIX[0][1];
 seed=MODEL_MATRIX[0][2];
 tint=INSTANCE_CUSTOM;
 uv=VERTEX.xy+.5;
 int cell=int(floor(seed));
 vec3 q;
 if(cell<8||cell==11||cell==13||cell==14){
  vec3 axis=vec3(cos(turn),0.,sin(turn));
  q=p+(axis*VERTEX.x+vec3(axis.z,0.,-axis.x)*VERTEX.y)*size;
  q.y=elevation(q.xz)+fract(p.y)*.02+.06;
 }else q=p+(INV_VIEW_MATRIX[0].xyz*VERTEX.x+INV_VIEW_MATRIX[1].xyz*VERTEX.y)*size;
 VERTEX=(VIEW_MATRIX*vec4(q,1.)).xyz;
}
vec4 read(float cell,vec2 w){return texture(shapes,vec2(mod(cell,4.)+w.x,floor(cell/4.)+1.-w.y)/4.);}
vec3 wet_film(vec2 at,vec4 s,float slope_,float u,vec2 screen,out float cover){
 // Spreads from its thick middle to the drawn edge, then thins: a murky film with the ground
 // showing through it, scum and pits in it, and a narrow wet gleam.
 float curd=read(9.,fract(at*1.7+fract(seed))*.7+.15).x;
 float high=s.y*.5+s.z*.5+(curd-.4)*.16;
 float line=mix(.97,.45,min(u,1.))+max(u-1.,0.)*.52;
 cover=smoothstep(line,line+.09,high);
 float thin=ebb(line+.3,line+.04,high);
 float gleam=smoothstep(.42,.7,slope_+curd*.25);
 float scum=surge(vec3(at*5.5,seed))*.5+.5;
 float grit=swell(vec3(at*31.,seed))*.5+.5;
 vec3 hue=tint.rgb/max(max(tint.r,tint.g),max(tint.b,.001));
 vec3 seen=texture(back,screen+vec2(swell(vec3(at*13.,seed)),slope_)*.004).rgb;
 // Clear and biting at the rim, dull and dirty where it stands deep.
 vec3 film=seen*mix(vec3(.5),hue,.72)*(.62+.3*thin);
 vec3 mud=vec3(dot(tint.rgb,vec3(.3,.5,.2)))*vec3(.42,.36,.24);
 vec3 mire=mix(tint.rgb*vec3(.62,.5,.7),mud,.35+.45*scum)*(.35+.8*grit*scum+min(slope_,0.)*.8);
 float deep=(1.-thin)*(.45+.45*scum)+.12;
 vec3 c=mix(film,max(mire,vec3(0.))*dim(.45),deep)+vec3(.5,.52,.44)*gleam*.3*dim(.45)*(1.-.5*scum);
 c*=cover;
 cover*=.97;
 return c;
}
void fragment(){
 float cell=floor(seed),u=tint.w;
 float a=fract(seed)*6.2832;
 vec2 p=uv-.5;
 vec2 q=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));
 // No drawn outline survives: the shape runs into the joints and frays.
 vec2 coarse_fray=vec2(swell(vec3(q*7.,seed)),swell(vec3(q*7.,seed+9.)))*.045;
 vec2 fray=coarse_fray+vec2(swell(vec3(q*21.,seed)),swell(vec3(q*21.,seed+5.)))*.02;
 vec2 at=q+.5+(cell<8.?fray:vec2(0.));
 vec4 s=read(cell,clamp(at,.01,.99));
 float inside=ebb(.5,.44,max(abs(q.x),abs(q.y)));
 // The slope toward the top of the screen, over a fixed part of the shape whatever the zoom.
 vec2 rise=-dFdy(at);
 vec4 upper=read(cell,clamp(at+rise/max(length(rise),.00001)*.026,.01,.99));
 float slope_=s.z-upper.z+(s.y-upper.y)*.6;
 vec3 c;
 float cover;
 if(cell<8.){
  c=wet_film(at,s,slope_,u,SCREEN_UV,cover);
 }else if(cell<12.){
  // Smoke is eaten from its thin places and lit from above.
  float left=smoothstep(u*.62,u*.62+.42,s.x)*ebb(1.,.5,u)*inside;
  cover=left*smoothstep(0.,.08,u)*.62;
  c=tint.rgb*max(slope_*1.3+.7+s.x*.4,.25)*dim(.45)*cover;
 }else if(cell<15.){
  // The bright lines last longest. Embers go red and then dark as they cool.
  float lit=smoothstep(u*.8,u*.8+.6,s.x)*inside;
  float heat=lit*(1.-u);
  vec3 hue=cell==14.?tint.rgb*vec3(1.,heat,heat*heat):tint.rgb;
  c=hue*heat*(lit*1.2+.5);
  cover=heat*.25;
 }else{
  cover=smoothstep(.25,.4,s.x)*ebb(1.,.6,u)*inside;
  c=tint.rgb*s.x*dim(.45)*cover;
 }
 ALBEDO=c;
 ALPHA=cover;
}
