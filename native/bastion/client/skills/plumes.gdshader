// Low ochre dust rolls over the dislodged stones in asymmetric jets.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 dust;
varying vec3 dye;
varying vec2 rot;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float i=VERTEX.z+fx.z;
 float a=random2(vec2(i,1.493));
 float b=random2(vec2(i,3.194));
 float c=random2(vec2(i,.27));
 float d=random2(vec2(i,4.02));
 float u=unit((fx.y-fx.x*(.19+.66*d))/(.61+.51*c));
 float r=.12+.61*d+(.36+.41*b)*(1.-square(1.-u));
 float angle=TAU*a;
 vec3 p=vec3(cos(angle)*r,.019+(.053+.217*pow(c,4.))*u,sin(angle)*r);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float w=(.14+.37*b)*(.21+.94*sqrt(u));
 at.xy+=VERTEX.xy*vec2(1.24,.88)*w*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*at;
 float turn=12.3*c+u*(b*4.-2.);
 rot=vec2(cos(turn),sin(turn));
 dust=vec4(i,u,c,windowed(u,.24)*(1.-u*.84));
 dye=COLOR.rgb;
}
void fragment(){
 vec2 p=UV*2.-1.;
 vec2 q=vec2(dot(p,rot),dot(p,vec2(rot.y,-rot.x)));
 vec3 travel=vec3(q*.93+dust.x*1.73,dust.y*1.81);
 float cloudlet=field(travel);
 float detail=field(travel*3.83+.21*cloudlet);
 float mass=unit(1.-dot(p,p)+.98*(cloudlet-.61)+.47*(detail-.46));
 float back=unit(.56-p.y+.41*detail);
 vec3 light=vec3(.84,.38,.117)*back*(1.-dust.y)*(.31+dust.z);
 ALBEDO=vec3(.173,.134,.106)*(.37+detail)+light*dye;
 ALPHA=mass*dust.w*.67*smoothstep(.0,.31,1.-length(p));
}
