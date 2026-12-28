// Pages as wide as the field: each turns about its hinge, bent by the air it pushes, and lies down on the ground it
// covers. The picture is on the side that ends up on top; on the other are lines of script, or the binding.
shader_type spatial;
render_mode cull_disabled,skip_vertex_transform;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
varying vec3 spot;
varying vec3 plane;
varying vec2 at;
varying flat float side;
// Sheet, heat, how much is gone.
varying flat vec3 look;
void vertex(){
 vec4 seat=vec4(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 vec4 own=vec4(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1],MODEL_MATRIX[3][1]);
 vec4 l=vec4(MODEL_MATRIX[0][2],MODEL_MATRIX[1][2],MODEL_MATRIX[2][2],MODEL_MATRIX[3][2]);
 at=UV;
 side=seat.w;
 look=l.xyz;
 // An arc of even bend, from the hinge outwards.
 float k=own.y/own.z,end=own.x+own.y*UV.x;
 float across=(sin(end)-sin(own.x))/k-sin(end)*l.w;
 float up=(cos(own.x)-cos(end))/k+cos(end)*l.w;
 float s=sin(seat.z),c=cos(seat.z);
 vec2 right=vec2(-c,s)*seat.w;
 vec2 q=seat.xy+right*across+vec2(s,c)*(UV.y-.5)*own.w;
 spot=vec3(q.x,elevation(q)+up+.07,q.y);
 plane=vec3(right.x*-sin(end),cos(end),right.y*-sin(end));
 VERTEX=(VIEW_MATRIX*vec4(spot,1.)).xyz;
 NORMAL=(VIEW_MATRIX*vec4(plane,0.)).xyz;
}
void fragment(){
 float n=swell(vec3(at*5.,3.))*.34+swell(vec3(at*19.,8.))*.16+.5;
 float left=n-look.z*1.1+.05;
 if(left<=0.)discard;
 bool top=dot(plane,CAMERA_POSITION_WORLD-spot)>0.;
 bool spread=look.x==2.;
 vec2 q=vec2(spread?side*at.x*.5+.5:(side>0.?at.x:1.-at.x),1.-at.y)*.985+.0075;
 vec2 cell=(vec2(mod(look.x,2.),floor(look.x/2.))+q)*.5;
 vec3 art=texture(paint,cell).rgb;
 vec3 ink,light;
 if(top||look.x==3.){
  ink=art*.95;
  light=art*mix(.2,.1,dusk)+art*art*look.y;
 }else{
  float grit=swell(vec3(at*46.,2.))*.5+.5;
  if(spread){
   float line=at.y*64.;
   float word=swell(vec3(at.x*60.,floor(line)*7.3,2.));
   float margin=smoothstep(.07,.1,at.x)*ebb(.93,.9,at.x)*smoothstep(.06,.08,at.y)*ebb(.94,.92,at.y);
   float script=ebb(.34,.2,abs(fract(line)-.5))*smoothstep(-.1,.12,word)*margin;
   float edge=max(abs(at.x-.5),abs(at.y-.5));
   float gilt=smoothstep(.462,.468,edge)*ebb(.48,.474,edge);
   ink=vec3(.075,.06,.17)+vec3(.34,.25,.12)*gilt;
   light=(vec3(.62,.5,1.7)*script+vec3(.7,.45,.18)*gilt)*(look.y*.8+.35);
  }else{
   // The other side of a turned page is the ground itself, with its grass and stones and torn roots at its edges.
   float soil=surge(vec3(at*4.,5.))*.5+.5;
   ink=mix(vec3(.15,.108,.07),vec3(.075,.105,.035),smoothstep(.42,.62,soil+grit*.1))*(grit*1.1+1.1);
   float rimmed=min(min(at.x,1.-at.x),min(at.y,1.-at.y))+grit*.02;
   light=vec3(.2,.5,1.5)*ebb(.045,.01,rimmed)*look.y;
  }
 }
 ALBEDO=ink;
 ROUGHNESS=.78;
 METALLIC=0.;
 NORMAL=normalize((VIEW_MATRIX*vec4(plane*(top?1.:-1.),0.)).xyz);
 EMISSION=light+vec3(.5,.95,1.9)*ebb(.07,0.,left)*smoothstep(0.,.04,look.z);
}
