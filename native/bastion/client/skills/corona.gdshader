// Clusters of plasma strands leave a pair of footpoints and fold over an oscillating magnetic arc.
shader_type spatial;
render_mode blend_add,cull_disabled,depth_draw_never,unshaded,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 dye;
varying vec3 hot;
varying vec2 flow;
vec3 arc(float u,float t,vec3 axis,vec3 across,vec3 depth,vec4 shape,float strand,float id){
 float h=sin(PI*u);
 float swing=cos(PI*u);
 float warp=vl(vec2(7.31*u-1.41*t,id))-.5;
 float side=swing*(shape.x+h*.197)+shape.y*h*h+.087*strand;
 float radius=.912+h*(shape.z+strand*.111)+.117*h*warp;
 float bow=sin(PI*2.*u+t*2.34+shape.w);
 side+=.043*bow+.084*h*warp;
 return axis*radius+across*side+depth*(.15*strand+.21*h*bow);
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float t=fx.y;
 float id=VERTEX.z+.071*fx.z;
 float group=floor(VERTEX.z/18.);
 float a=random2(vec2(group,1.49));
 float b=random2(vec2(group,3.71));
 float c=random2(vec2(group,5.64));
 float d=random2(vec2(group,6.09));
 float f=random2(vec2(id,3.17));
 float g=random2(vec2(id,4.13));
 float strand=g-.5;
 float angle=.147+.783*group+.37*(b-.5)+.194*t;
 float z=(a-.5)*(group<4.?.61:1.573);
 vec3 up=vec3(cos(angle)*sqrt(1.-z*z),sin(angle)*sqrt(1.-z*z),z);
 vec3 side=vec3(-sin(angle),cos(angle),0.);
 float roll=(c-.5)*1.74+.42*sin(3.1*t+TAU*a);
 vec3 across=side*cos(roll)+cross(up,side)*sin(roll);
 vec3 depth=cross(up,across);
 float cycle=fract(d+t*(.53+.29*b));
 float size=sin(PI*cycle);
 vec4 shape=vec4(.102+.163*b,.371*(a-.5),.187+(.271+.246*c)*size,TAU*d);
 vec3 p=arc(UV.x,t,up,across,depth,shape,strand,id);
 vec3 q=arc(UV.x+.002,t,up,across,depth,shape,strand,id);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 dir=normalize((mat3(MODELVIEW_MATRIX)*(q-p)).xy+vec2(.00001));
 float width=(.0026+.0089*f)*length(MODEL_MATRIX[0].xyz);
 at.xy+=width*(UV.y-.5)*vec2(-dir.y,dir.x);
 POSITION=PROJECTION_MATRIX*at;
 dye=COLOR.rgb;
 flow=vec2(UV.x*7.13-t*(4.73+f*2.71),14.67*c+strand*1.94);
 hot=vec3(fx.w*windowed(cycle,.26),f,g);
}
void fragment(){
 float n=surf(flow);
 float f=cloud(flow*4.72+n);
 float w=abs(2.*UV.y-1.);
 float k=smoothstep(.24,.71,n*.71+f*.47);
 vec3 yellow=mix(vec3(2.64,.259,.023),vec3(4.69,1.71,.17),hot.y);
 ALBEDO=yellow*dye*(1.-w)*hot.x*(.043+.803*k*k*k)*(.39+hot.z);
 ALPHA=windowed(UV.x,.087);
}
