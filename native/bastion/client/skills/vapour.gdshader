// Lit finite mist volumes represented by turbulent puffs, not bound to a particular view direction.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying vec3 dye;
varying vec2 local;
vec3 plume(float angle,float kind,float t,float u,float b,float e,inout float size,inout float k,out vec2 shape){
 vec2 dir=vec2(sin(angle),cos(angle));
 float rad=.82;
 vec3 q;
 float h=.0;
 shape=vec2(1.);
 if(kind<1.5){
  rad=.61+.57*u+.38*(e-.5);
  h=.872+.267*u+.157*(b-.5)+.083*sin(angle*3.-t*4.7);
  q=vec3(dir.x*rad,h,dir.y*rad);
  q.x+=.743*u*u;
  q.xz*=.79+.184*smoothstep(.53,1.11,t);
  k*=.153*(.61+.536*smoothstep(-.31,.86,dir.x+b*.47));
  size*=1.461;
  shape=vec2(1.22,.81);
 }else if(kind<2.5){
  rad=.43+.79*u+.39*(e-.5);
  h=.01+.31*u+.21*b;
  q=vec3(dir.x*rad,h,dir.y*rad);
  shape.y=.67;
  k*=.077;
 }else if(kind<3.5){
  q=vec3(dir.x*(.02+.087*u),.18-1.08*u,dir.y*(.02+.078*u));
  size*=.32;
  k*=.083;
 }else{
  rad=.19+.61*u;
  q=vec3(dir.x*rad,(.22+.63*e)*u,dir.y*rad);
  k*=.21;
 }
 return q;
}
void vertex(){
 float n=VERTEX.z;
 vec4 fx=INSTANCE_CUSTOM;
 float kind=fx.x;
 float t=fx.y;
 float k=fx.w;
 float id=n+fx.z;
 float a=random2(vec2(id,4.13));
 float b=random2(vec2(id,.91));
 float c=random2(vec2(id,8.7));
 float d=random2(vec2(id,3.11));
 float e=random2(vec2(id,.13));
 float u=fract(c+t*(.7+.73*b));
 float angle=TAU*a-2.42*t;
 float size=.21+.44*d*d;
 vec2 shape;
 vec3 q=plume(angle,kind,t,u,b,e,size,k,shape);
 float shade=.38+.62*b;
 k*=windowed(u,.31);
 f=vec4(k,shade,d*41.-t*.33,kind);
 dye=COLOR.rgb;
 vec4 pos=MODELVIEW_MATRIX*vec4(q,1.);
 local=VERTEX.xy*2.;
 float rot=t*(b-.5)*1.83+TAU*d;
 local=mat2(vec2(cos(rot),sin(rot)),vec2(-sin(rot),cos(rot)))*local;
 pos.xy+=VERTEX.xy*size*length(MODEL_MATRIX[0].xyz)*shape;
 POSITION=PROJECTION_MATRIX*pos;
}
void fragment(){
 float r=length(local);
 float gas=surf(local*1.85+vec2(.67,f.z));
 float fine=cloud(local*9.1+vec2(gas,f.z*1.86));
 float a=unit(.79-r*.79+.68*(gas-.51)+.31*(fine-.5));
 float w=smoothstep(.05,.86,a)*(1.-smoothstep(.62,1.,r));
 ALBEDO=mix(vec3(.479,.634,.711),vec3(.39,.64,.86),step(1.5,f.w))*dye*(f.y+.69*gas);
 ALPHA=f.x*w;
}
