// Ice, or amethyst: a body with flat breaks, dark and clear in its depth, clouded at the root, healed cracks
// inside. The
// breaks are found in every pixel. Custom: heat, 1 for amethyst, seed in w.
shader_type spatial;
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/cut.gdshaderinc"
#include "res://deeds/gaze.gdshaderinc"
// Six sides and a tip, as it grows. Otherwise a splinter.
uniform bool grows=false;
uniform bool amethyst=false;
varying flat vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 vec3 d=normalize(VERTEX);
 if(grows){
  // More of the ball for the tip and the edges of a slim body.
  d=normalize(d*vec3(.42,1.,.42));
  own=d*grown_at(d,fx.w);
  VERTEX=own;
 }else{
  own=d*tooth_at(d,fx.w);
  VERTEX=own*.5-vec3(0.,.19,0.);
 }
 GAZE;
}
void fragment(){
 float gem=amethyst?1.:fx.y,heat=min(fx.x,2.5);
 vec3 d=normalize(own);
 vec4 f=grows?grown_face(d,fx.w):tooth_face(d,fx.w);
 vec3 n=f.xyz,lay=normalize(turn*n);
 NORMAL=normalize((VIEW_MATRIX*vec4(lay,0.)).xyz);
 vec3 v=normalize(look),q=grows?own:own*.5;
 vec3 in_=normalize(refract(v,n,.72)+v*.001);
 float cloud=0.,flaw=0.;
 for(int i=0;i<4;i++){
  vec3 p=q+in_*(.03+.075*float(i));
  cloud+=.5+.5*surge(p*vec3(7.,3.4,7.)+fx.w);
  flaw+=ebb(.05,0.,abs(swell(p*vec3(5.,8.,5.)-fx.w)))*(1.-.2*float(i));
 }
 float rime=swell(q*17.+fx.w);
 float root=smoothstep(.15,-.45,q.y+.07*rime);
 float rim=pow(front_rim(NORMAL,VIEW),3.);
 float edge=ebb(.02,0.,f.w+.008*rime);
 // Snow of its own breath lies where it is flat enough.
 float snow=(1.-gem)*smoothstep(.45,.85,lay.y+.25*rime)*.75;
 vec3 ice_color=mix(vec3(.02,.1,.19),vec3(.2,.43,.56),cloud*cloud*.07);
 vec3 deep=mix(ice_color,mix(vec3(.035,.008,.1),vec3(.2,.06,.4),cloud*cloud*.07),gem);
 vec3 milk=mix(vec3(.6,.74,.82),vec3(.4,.32,.5),gem)*(.35+.16*cloud);
 ALBEDO=mix(mix(deep,milk,root*.6),vec3(.78,.86,.92),snow);
 ALBEDO+=vec3(.2,.27,.3)*edge*(1.-gem);
 ROUGHNESS=mix(mix(.1,.45,root),.85,snow);
 SPECULAR=.6;
 vec3 glow=mix(vec3(.05,.3,.62),vec3(.3,.05,.85),gem),line=mix(vec3(.3,.62,.95),vec3(.65,.4,1.1),gem);
 EMISSION=(glow*(cloud*cloud*.018+.06*flaw)*(1.-.5*root)+line*rim*.2)*(.25+.75*heat)*(1.-snow)*(1.-.35*dusk);
}
