// A glowing double bevel under the circulating sparks. The crossguard follows a separate swept curve.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_mix,depth_prepass_alpha,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec4 shape;
varying vec3 tint;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float u=UV.x;
 float a=UV.y*TAU;
 vec2 face=vec2(cos(a),sin(a));
 float width=.01+.064*smoothstep(.0,.19,u)+.021*smoothstep(.24,.76,u);
 width*=1.-.18*smoothstep(.61,.66,u)+.23*smoothstep(.696,.735,u);
 width*=1.-.81*smoothstep(.763,.81,u);
 width+=.021*smoothstep(.92,.945,u);
 width*=1.-smoothstep(.949,.994,u);
 float guard=step(.5,VERTEX.z);
 vec2 bevel=face/max(.001,abs(face.x)+abs(face.y));
 vec3 p=vec3(bevel.x*width,u,bevel.y*width*.51);
 if(guard>.5){
  float d=abs(2.*u-1.);
  float y=.781-.089*pow(d,1.71)+.031*smoothstep(.719,1.,d);
  float thick=.014+.017*pow(1.-d,7.)+.008*smoothstep(.59,.79,d);
  thick*=1.-smoothstep(.716,1.,d);
  p=vec3(.746*(u-.5),y+thick*bevel.x,.068*bevel.y*(1.-.77*d));
 }else{
  float turn=.196*sin(u*2.94+t*1.62);
  p.xz=mat2(vec2(cos(turn),sin(turn)),vec2(-sin(turn),cos(turn)))*p.xz;
 }
 shape=vec4(bevel,u,guard);
 VERTEX=p;
 tint=COLOR.rgb;
}
void fragment(){
 float u=shape.z;
 float t=fx.y;
 float w=abs(shape.x);
 float ridge=pow(unit(1.-w),4.);
 float edge=smoothstep(.62,.97,w);
 vec2 at=vec2(u*11.-3.7*t,4.13*shape.x+fx.z);
 float a=surf(at*.68);
 float b=surf(at*2.16+a*1.31);
 float groove=pow(unit(1.-abs(.28-w)*14.),2.)*(1.-shape.w);
 float coals=smoothstep(.14,.71,.57*a+.43*b);
 float pulse=.31+.34*coals+.21*shape.w;
 float seam=unit(1.-abs(coals-.51)*11.);
 vec3 steel=mix(vec3(.41,.021,.002),vec3(1.42,.193,.008),pulse);
 steel+=vec3(2.61,.69,.029)*(.69*ridge+.97*edge+.31*seam+.13*coals);
 steel*=1.-.69*groove;
 steel*=1.-.291*shape.w;
 ALBEDO=tint*steel*(.691+.309*fx.w);
 ALPHA=smoothstep(.041,.88,fx.w)*windowed(u,.021);
}
