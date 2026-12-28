// Fast angular chips behind the larger, fully lit stones.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
varying vec2 px;
varying vec4 data;
varying vec3 dye;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.66;
 float a=random2(vec2(id,.77));
 float b=random2(vec2(id,1.47));
 float c=random2(vec2(id,2.19));
 float d=random2(vec2(id,.24));
 float e=random2(vec2(id,.1));
 float theta=TAU*b;
 float f=unit((fx.w-.16*c)/(.43+.41*a));
 float rad=.054+(.17+1.14*d)*(1.-exp(-3.11*f));
 float h=(.07+e*e)*3.71*f*(1.-f);
 vec3 p=vec3(sin(theta)*rad,h,cos(theta)*rad);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float r=length(MODEL_MATRIX[0].xyz);
 float w=(.004+.018*d*d*d)*r*windowed(f,.07);
 float angle=TAU*c+f*(b-.5)*13.42;
 mat2 spin=mat2(vec2(cos(angle),sin(angle)),vec2(-sin(angle),cos(angle)));
 at.xy+=spin*(VERTEX.xy*w*vec2(.79,1.47));
 POSITION=PROJECTION_MATRIX*at;
 data=vec4(fx.x,e,c,f);
 px=2.*VERTEX.xy;
 dye=COLOR.rgb;
}
void fragment(){
 float d=max(abs(px.y+.41*px.x),abs(px.x+.61*px.y))+.37*abs(px.y-.4*px.x)+.21*px.x;
 float v=cloud(px+data.y*63.);
 float edge=smoothstep(.73,.98,d+.31*(v-.5));
 ALBEDO=vec3(.009,.007,.01)*(.21+v)+dye*hot(data.x)*edge*.14*(1.-data.w);
 ALPHA=smoothstep(.05,.11,data.w)*(1.-smoothstep(.87,1.,d+.31*(v-.5)));
}
