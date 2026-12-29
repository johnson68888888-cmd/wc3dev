// Condensation spirals into the new blade before its plunging stroke. The last strands fall behind the point.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,shadows_disabled,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
varying vec4 light;
varying vec2 flow;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,3.614));
 float b=random2(vec2(id,7.713));
 float c=random2(vec2(id,4.741));
 float u=UV.x;
 float w=UV.y-.5;
 float dt=f.x;
 float arrive=smoothstep(-.68,-.422,dt-.235*c);
 float wet=windowed(arrive,.46);
 float thrust=smoothstep(-.183,-.057,dt)*(1.-smoothstep(.0,.234,dt));
 float angle=id*2.39996+3.46*u+7.19*dt+sin(4.27*u+3.71*c);
 float low=unit(u+.21*b-.316*arrive);
 float width=(.003+.024*a*a)*(1.-.53*u)*windowed(u,.17);
 float spread=.026+.016*c+.021*sin(PI*u)+wet*low*(.378+.237*c);
 vec3 p=vec3(cos(angle)*spread,.162-.663*u,sin(angle)*spread);
 p.y+=low*wet*(.28-.97*b)+thrust*(1.-u)*.193*c;
 p.xz+=w*width*vec2(sin(angle),-cos(angle));
 VERTEX=p;
 float power=f.y*(wet+.091*arrive+.759*thrust)*(1.-smoothstep(.124,.59,dt));
 light=vec4(COLOR.rgb,power);
 flow=vec2(a,b+dt);
}
void fragment(){
 float r=abs(2.*UV.y-1.);
 float n=surf(vec2(flow.x*9.1,3.16*UV.x-flow.y*4.73));
 float edge=windowed(UV.x,.116)*(1.-r*r);
 ALBEDO=light.rgb*mix(vec3(.163,.631,1.49),vec3(.63,2.14,3.43),n);
 ALPHA=edge*light.w*(.282+.639*n);
}
