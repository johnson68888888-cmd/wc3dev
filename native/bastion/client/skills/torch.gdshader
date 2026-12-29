// Billowing tongues stay where the vortex ignited them, with separate bluff and ember-dark sides.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 f;
varying vec3 shade;
varying vec2 seed;
void vertex(){
 f=INSTANCE_CUSTOM;
 shade=COLOR.rgb;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,41.+f.z));
 float c=random2(vec2(id,17.71+f.z));
 float angle=id*2.39+f.z;
 float u=UV.x;
 float h=(.061+.92*pow(b,3.))*(.11+.91*f.x);
 float w=.112+.271*c;
 vec2 dir=vec2(cos(angle),sin(angle));
 vec2 base=dir*sqrt(a)*.83;
 vec2 size=dir.yx*vec2(-1.,1.)*w*(UV.y-.5)*(1.-.72*u);
 float n=vl(vec2(id*3.42,u*2.61-f.y*4.71));
 vec2 off=base+size+vec2((c-.5)*.21,.267)*u*u*h+dir*u*.25*(n-.37);
 vec3 p=vec3(off.x,(u-.071)*h*(.56+.94*n),off.y);
 vec2 at=(MODEL_MATRIX*vec4(p,1.)).xz;
 p.y+=(terrain_at(at)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=p;
 seed=vec2(b,c);
}
void fragment(){
 float x=abs(UV.y*2.-1.);
 float n=surf(vec2(UV.x*3.2-f.y*4.9+seed.y,seed.x*21.+UV.y*1.29));
 float d=n+.34-.493*x-.42*UV.x;
 float k=smoothstep(.19,.533,d)*windowed(UV.y,.36)*(1.-smoothstep(.21,1.,UV.x));
 float a=k*f.x*smoothstep(.0,.102,f.w);
 ALBEDO=shade*coals(d+.137*f.x-.27*UV.x)*a;
 ALPHA=a;
}
