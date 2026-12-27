// Only the moving attack front changes position. Cracks and cool material are in world coordinates.
shader_type spatial;
render_mode blend_mix, unshaded, cull_disabled, depth_draw_never, shadows_disabled;
#include "res://hero/grain.gdshaderinc"
uniform sampler2D terrain : filter_linear,repeat_disable;
varying vec4 fx;
varying vec2 world;
varying vec2 rel;
void vertex(){
 fx=INSTANCE_CUSTOM;
 world=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 rel=VERTEX.xz;
 float h=textureLod(terrain,(world+160.5)/321.,0.).r;
 VERTEX.y=h+.052-MODEL_MATRIX[3].y;
}
void fragment(){
 float d=length(rel);
 if(d>1.) discard;
 float t=fx.y,life=fx.z;
 float phase=t/max(.01,life);
 float n=turbulence(world*1.25);
 float fine=grain(world*12.5);
 float rim=d+(n-.5)*.29+(fine-.5)*.04;
 float edge=1.-smoothstep(.69,1.,rim);
 float front=min(1.21,pow(max(.001,t*3.8),.59));
 float start=1.-smoothstep(front-.16,front+.1,rim);
 float wave=1.-smoothstep(.0,.17,abs(front-rim));
 float fade=1.-smoothstep(.38,1.,phase);
 float a=0.;vec3 c=vec3(.0);
 if(fx.x<.5){
  vec2 q=rel+.13*(turbulence(world*.86)-.5);
  float v=atan(q.y,q.x+.00001);
  float branch=abs(sin(v*7.+d*2.+1.4*grain(world*2.)));
  float fissure=pow(max(0.,1.-branch),5.)*smoothstep(.18,.55,n);
  float rime=smoothstep(.31,.74,n+fine*.16);
  c=mix(vec3(.021,.092,.16),vec3(.33,.79,1.2),rime*.26+fissure*.42);
  c+=vec3(.19,.67,1.19)*(wave*1.18+fissure+exp(-t*6.))*fade;
  a=start*edge*(.47+.31*rime+.41*fissure)*fade;
 }else if(fx.x<1.5||fx.x>4.5){
  if(fx.x>5.5)edge*=smoothstep(.35,.64,rim)*smoothstep(.20,.59,n);
  float scorch=smoothstep(.05,.5,phase)*.52;
  float flow=turbulence(world*2.15+vec2(.06*t,-.19*t));
  float hot=smoothstep(.35,.69,mix(n,flow,.43)+.1*fine);
  c=mix(vec3(.022,.011,.008),heat(hot*.71),hot*(1.-smoothstep(.75,1.,phase)));
  a=edge*start*(.89+hot*.1-scorch*.34)*(1.-smoothstep(.89,1.,phase));
 }else if(fx.x<2.5){
  float angle=atan(rel.y,rel.x+.00001);
  float g=sin(angle*6.+3.1*turbulence(world*1.68)+sin(3.*angle)+d*2.3);
  float seam=pow(1.-abs(g),7.)*(.36+.64*n);
  float lit=clamp((seam+wave*.47)*2.4*fade,0.,1.);
  c=mix(vec3(.039,.022,.017)*(.5+fine),heat(lit),smoothstep(.07,.63,lit));
  a=start*edge*min(1.,.58+seam+wave)*fade;
 }else if(fx.x<3.5){
  float angle=atan(rel.y,rel.x+.00001);
  float rays=pow(grain(vec2(angle*6.3,2.1)),4.);
  c=vec3(1.82,.94,.28)*(.31+rays+wave*.29+exp(-6.*d));
  a=edge*start*(.31+.49*rays)*fade;
 }else{
  float scars=smoothstep(.32,.7,n+.15*fine);
  c=vec3(.03,.023,.019)*(.42+scars);
  a=(.25+scars*.43)*edge*fade;
  if(fx.x>5.5){c=vec3(.25,.48,.035)*(.58+n);a*=1.1;}
 }
 ALBEDO=c;
 ALPHA=clamp(a*fx.w,0.,1.);
}
