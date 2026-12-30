// The bed a piece of ground was torn from: loose dark earth in its own outline. Custom: yaw, seed, how open it is.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://hero/iron/shard.gdshaderinc"
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
#include "res://hero/iron/course.gdshaderinc"
varying vec2 at;
varying float far;
varying float open;
void vertex(){
 vec2 point=VERTEX.xz;
 if(INSTANCE_CUSTOM.w>.5){
  Course slab=course(UV,UV2,INSTANCE_CUSTOM,COLOR,MODEL_MATRIX);
  open=.92*slab.open;
  point.y+=hinge;
  at=slab.bed+yawed(point*slab.width,slab.yaw);
 }else{
  open=INSTANCE_CUSTOM.z;
  float extent=outline(atan(point.x,point.y),INSTANCE_CUSTOM.y);
  at=MODEL_MATRIX[3].xz+yawed(point*extent*length(MODEL_MATRIX[0].xyz),INSTANCE_CUSTOM.x);
 }
 far=length(point);
 vec3 here=vec3(at.x,terrain_at(at)+.03,at.y);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(here,1.);
 NORMAL=normalize((inverse(MODEL_MATRIX)*vec4(0.,1.,0.,0.)).xyz);
}
void fragment(){
 float n=texture(fibre,at*.23).r;
 float m=texture(fibre,at*.9).r;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(n-.5,.8,m-.5)),0.)).xyz);
 ALBEDO=vec3(.052,.037,.024)*(.35+m);
 ROUGHNESS=1.;
 SPECULAR=0.;
 ALPHA=open*(1.-smoothstep(.86,1.,far+.25*(n-.5)));
}
