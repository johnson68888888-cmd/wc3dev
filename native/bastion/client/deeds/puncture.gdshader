// A few slivers at the barb, with heavy drops falling back through the wound.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 tint;
void vertex(){
 float i=VERTEX.z+INSTANCE_CUSTOM.y;
 float t=INSTANCE_CUSTOM.x;
 float size=random2(vec2(i,3.71));
 float turn=i*2.399;
 float hot=step(.73,size);
 vec2 ray=vec2(cos(turn),sin(turn));
 vec3 centre=MODEL_MATRIX[3].xyz-MODEL_MATRIX[2].xyz*(.14+.37*t);
 vec4 pos=VIEW_MATRIX*vec4(centre,1.);
 pos.xy+=ray*sqrt(t)*(.12+size*.41);
 pos.y-=.37*t*t*(1.-hot);
 vec2 side=vec2(-ray.y,ray.x);
 pos.xy+=(ray*VERTEX.x*(.054+hot*.079)+side*VERTEX.y*(.023-hot*.014))*(1.-t);
 POSITION=PROJECTION_MATRIX*pos;
 tint=vec4(mix(vec3(.39,.005,.004),vec3(2.1,.46,.064),hot),1.-t*t);
}
void fragment(){
 ALBEDO=tint.rgb;
 ALPHA=tint.a;
}
