// Jets of incandescent powder drag dark grit up behind the first volley of fragments.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
varying vec4 info;
varying vec3 dye;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.y*.711;
 float a=random2(vec2(j,1.53));
 float b=random2(vec2(.92,j));
 float c=random2(vec2(1.417,j));
 float t=max(.0,f.x-.046*a);
 float u=UV.x;
 float phi=2.4*j;
 vec2 d=vec2(cos(phi),sin(phi));
 float launch=1.-exp(-t*6.417);
 float along=u*launch;
 float spread=(.146+.311*b)*(.34+.51*t);
 float width=(UV.y-.5)*spread*(1.-u*.81);
 vec2 x=d*along*(.47+1.11*c)+vec2(-d.y,d.x)*width;
 float y=along*(.43+1.73*a*a)-1.65*t*t*u;
 y+=.117*(a-.51)*sin(13.3*u+j)*u;
 VERTEX=vec3(x.x,max(.013,y),x.y);
 info=vec4(a,b,c,t);
 dye=COLOR.rgb;
}
void fragment(){
 float n=surf(vec2(UV.x*6.31+info.y*43.-info.w*.91,info.x*41.+UV.y*.837));
 float d=abs(UV.y-.5)*2.;
 float heat=.37+UV.x*.57+n*.38-d*.241-info.w*1.63;
 ALBEDO=dye*coals(heat);
 ALPHA=smoothstep(.23,.83,n+.26-d*.537)*windowed(UV.x,.112)*(1.-smoothstep(.24,1.,info.w));
}
