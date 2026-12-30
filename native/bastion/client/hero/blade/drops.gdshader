// Stray drops thrown from the casting stroke flatten on the ground at the end of their arcs.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 bead;
void vertex(){
 float id=VERTEX.z+INSTANCE_CUSTOM.z;
 float a=random2(vec2(id,.76));
 float b=random2(vec2(id,4.17));
 float c=random2(vec2(id,2.91));
 float age=INSTANCE_CUSTOM.x;
 float u=unit((age-.09*b)/(.54+.39*c));
 float angle=a*TAU;
 vec2 dir=vec2(sin(angle),cos(angle));
 vec2 xz=MODEL_MATRIX[3].xz+dir*(.39+.55*b+u*(.25+.41*b));
 float rise=(.45+.83*c)*(1.-u)+u*(1.-u)*(2.1+2.6*b);
 vec3 world=vec3(xz.x,terrain_at(xz)+rise+.025,xz.y);
 vec4 eye=VIEW_MATRIX*vec4(world,1.);
 float radius=.026+.116*c*c;
 eye.xy+=VERTEX.xy*radius*vec2(.81,mix(1.61,.47,u));
 POSITION=PROJECTION_MATRIX*eye;
 bead=vec3(c,u,age);
}
void fragment(){
 float d=length(UV*2.-1.);
 float rag=cloud(UV*2.61+bead.x);
 ALBEDO=mix(vec3(.003,.001,.004),vec3(.64,.019,.003),1.-smoothstep(.023,.039,abs(.72-bead.x)));
 ALPHA=(1.-smoothstep(.62,.93,d+.36*(rag-.5)))*(1.-smoothstep(.73,1.,bead.z));
}
