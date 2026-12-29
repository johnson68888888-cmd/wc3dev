// Sub-pixel grains and arcing, velocity-aligned embers on the ballistic front.
shader_type spatial;
render_mode blend_add,unshaded,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
varying vec3 gloss;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.71*fx.z;
 float b=random2(vec2(id,.72));
 float e=random2(vec2(id,3.27));
 float u=unit((fx.w-.27*e)/(.27+.49*b));
 if(u<=0.||u>=1.){
  POSITION=vec4(0.,0.,0.,1.);
  gloss=vec3(0.);
 }else{
  float c=random2(vec2(id,.47));
  float d=random2(vec2(id,7.56));
  float phase=TAU*random2(vec2(id,8.7));
  float speed=.21+.84*c;
  vec3 dir=vec3(sin(phase),0.,cos(phase));
  float h=.079+.89*d*d;
  float time=1.-exp(-2.83*u);
  vec3 p=dir*(speed*time+.07);
  p.y=.016+3.93*h*u*(1.-u);
  vec3 speed_vec=dir*speed*2.83*(1.-time)+vec3(.0,3.93*h*(1.-2.*u),.0);
  vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
  vec2 vel=(mat3(MODELVIEW_MATRIX)*speed_vec).xy;
  vec2 tangent=normalize(vel+vec2(.00017));
  float r=length(MODEL_MATRIX[0].xyz);
  float w=(.0014+.0051*pow(c,4.))*r;
  float size=(.0029+.052*pow(b,4.))*r;
  at.xy+=w*vec2(-tangent.y,tangent.x)*VERTEX.x+tangent*VERTEX.y*(w+size*(1.-u)+.0038*length(vel));
  POSITION=PROJECTION_MATRIX*at;
  float kind=(fx.x==3.&&e<.41)?1.:fx.x;
  float pulse=(.87+2.32*d+1.26*e)*windowed(u,.09)*(1.-u*.87);
  gloss=mix(hot(kind),heat(kind),b)*pulse*COLOR.rgb;
 }
}
void fragment(){
 vec2 p=UV*2.-1.;
 float v=unit(1.-p.x*p.x-p.y*p.y);
 ALBEDO=gloss;
 ALPHA=v*v;
}
