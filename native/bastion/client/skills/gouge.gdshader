// Fixed boot furrows appear behind the dragged feet. Their lips cool in place after the links break.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,blend_mix,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec2 ground;
varying vec2 coord;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 VERTEX.z=VERTEX.z*.5+.5;
 coord=VERTEX.xz;
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 ground=p.xz;
 p.y=terrain_at(ground)+.048;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
}
void fragment(){
 float n=surf(ground*5.71+fx.z);
 float grain=cloud(ground*31.);
 float curl=.061*sin(15.*coord.y+fx.z)+.097*(n-.5);
 float d=abs(abs(coord.x+curl)-.148-.125*(grain-.5));
 float front=fx.y-coord.y;
 float edge=exp(-abs(d-.067)*57.)*smoothstep(.29,.62,grain);
 float glow=exp(-abs(front)*16.2)*(n*.47+.67*grain);
 vec3 red=vec3(1.21,.09,.021)*dye;
 ALBEDO=vec3(.039,.021,.013)*(.49+grain)+vec3(.179,.098,.051)*edge+red*glow*edge;
 float cover=(1.-smoothstep(.027,.12,d))*windowed(coord.y,.047)*smoothstep(.0,.04,front);
 ALPHA=(.31+.65*n)*cover*(1.-smoothstep(.6,.99,fx.w));
}
