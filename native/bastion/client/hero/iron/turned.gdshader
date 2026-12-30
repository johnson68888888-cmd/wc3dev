// A piece torn out of the ground that lies there. It wears the paint of the very spot it came from, so it is paving on
// a road and turf on a meadow, and closes without a seam when it sinks back. Its broken sides show what lies beneath.
// Stomp shares the material. Its entire front fits one draw because every edge is already centred on its hinge.
shader_type spatial;
#include "res://hero/iron/sod.gdshaderinc"
#include "res://hero/iron/course.gdshaderinc"
varying flat float stomp;
void vertex(){
 stomp=INSTANCE_CUSTOM.w;
 deep=-VERTEX.y;
 if(stomp>.5){
  Course slab=course(UV,UV2,INSTANCE_CUSTOM,COLOR,MODEL_MATRIX);
  heat=COLOR.z;
  thick=.41*slab.width;
  rest=slab.root+yawed(VERTEX.xz*slab.width,slab.yaw);
  float c=cos(slab.pitch),s=sin(slab.pitch);
  vec3 dir=vec3(sin(slab.yaw),0.,cos(slab.yaw));
  vec3 up=vec3(0.,1.,0.);
  vec3 right=cross(up,dir);
  lean=mat3(right,up*c+dir*s,dir*c-up*s)*transpose(mat3(right,up,dir));
  vec3 root=vec3(slab.root.x,terrain_at(slab.root)-bite-slab.width*slab.sink,slab.root.y);
  vec3 p=root+lean*vec3(rest.x-slab.root.x,-deep*thick,rest.y-slab.root.y)*step(.001,slab.open);
  VERTEX=(p-MODEL_MATRIX[3].xyz)/vec3(length(MODEL_MATRIX[0].xyz),1.,length(MODEL_MATRIX[2].xyz));
 }else{
  float yaw=INSTANCE_CUSTOM.x,seed=INSTANCE_CUSTOM.y;
  heat=INSTANCE_CUSTOM.z;
  float angle=atan(VERTEX.x,VERTEX.z);
  float ragged=dice(floor(angle*4.+seed),seed+deep*7.);
  VERTEX.xz*=outline(angle,seed)*(1.-step(.05,deep)*(.05+.3*deep)*ragged);
  VERTEX.y*=.7+.5*dice(floor(angle*3.),seed);
  thick=length(MODEL_MATRIX[1].xyz);
  rest=MODEL_MATRIX[3].xz+COLOR.xy+yawed(VERTEX.xz*length(MODEL_MATRIX[0].xyz),yaw);
  lean=slab_tilt(MODEL_MATRIX,yaw);
 }
}
void fragment(){
 vec4 w=land_at(rest);
 Soil s=turf(rest,w,span);
 float under=deep*thick;
 Strata soil=strata(under);
 float grit=soil.grit,coarse_grit=soil.coarse_grit;
 // Stones reach a hand deep, roots of grass a finger.
 vec3 broken=mix(soil.earth,soil.stone,smoothstep(.3,.6,w.b)*(1.-smoothstep(.08,.14,under+.09*(coarse_grit-.5))));
 broken*=mix(1.,.62,smoothstep(.1,.9,deep));
 float side=smoothstep(.02,.07,deep);
 vec3 c=mix(s.a.rgb,broken,side);
 if(stomp>.5)c=mix(s.a.rgb,broken*(.89-.38*deep),side);
 if(rainy)c*=.7;
 vec3 face=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 face*=sign(dot(face,VIEW));
 vec3 lay=normalize((VIEW_MATRIX*vec4(lean*laid(s.n,vec3(0.,1.,0.)),0.)).xyz);
 if(stomp>.5){
  vec3 level=(VIEW_MATRIX*vec4(laid(s.n,vec3(0.,1.,0.)),0.)).xyz;
  lay=normalize(mix(level,lay,.46));
 }
 vec3 rough=normalize(face+(vec3(grit,coarse_grit,texture(fibre,soil.wall.yx*.37).r)-.5)*.9);
 NORMAL=normalize(mix(lay,rough,side));
 ALBEDO=c;
 ROUGHNESS=mix(max(.93,s.n.a*.45+.55),1.,side);
 SPECULAR=.06;
 METALLIC=0.;
 float edge=side*deep*deep*grit;
 if(stomp>.5){
  float lip=abs(deep-.86+.14*(coarse_grit-.5));
  edge=(1.-smoothstep(.015,.086,lip))*smoothstep(.44,.68,grit);
 }
 EMISSION=vec3(1.1,.25,.03)*heat*edge;
}
