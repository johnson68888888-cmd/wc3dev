// Ash and sparks follow the tangent of the wind before peeling away.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
varying vec3 col;
varying float k;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,29.1));
 float c=random2(vec2(id,8.1));
 float u=fract(f.y*(.57+.31*a)+b);
 float th=2.4*id-(3.28+4.1*c)*u;
 float h=u*(.19+.81*a);
 float r=.88+.73*b+1.18*u*u;
 vec3 at=pyre(h,th,r,f.y,f.x);
 vec3 last=pyre(h-.01,th+.078,r,f.y,f.x);
 vec4 pos=MODELVIEW_MATRIX*vec4(at,1.);
 vec2 axis=(mat3(MODELVIEW_MATRIX)*(at-last)).xy;
 float size=length(MODEL_MATRIX[0].xyz)*(.0011+.005*b*b);
 vec2 dir=normalize(axis+.00001);
 pos.xy+=VERTEX.y*axis*(.06+.78*pow(c,3.)) + VERTEX.x*size*vec2(dir.y,-dir.x);
 POSITION=PROJECTION_MATRIX*pos;
 col=COLOR.rgb*coals(.61+.42*b);
 k=windowed(u,.19)*f.w*(.33+2.7*b);
}
void fragment(){
 ALBEDO=col;
 ALPHA=(1.-smoothstep(.0,.49,abs(UV.x-.5)))*windowed(UV.y,.26)*k;
}
