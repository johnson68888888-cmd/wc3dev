// One stretch of a thread of light. Raw row: its two ends with their half widths.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/instance_row.gdshaderinc"
varying flat vec4 tint;
varying float side;
void vertex(){
 vec4 a=instance_row(MODEL_MATRIX,0);
 vec4 b=instance_row(MODEL_MATRIX,1);
 vec4 q=VERTEX.y>0.?b:a;
 vec3 across=normalize(cross(q.xyz-CAMERA_POSITION_WORLD,b.xyz-a.xyz));
 tint=INSTANCE_CUSTOM;
 side=VERTEX.x*2.;
 vec3 along=normalize(b.xyz-a.xyz)*q.w*.25*sign(VERTEX.y);
 VERTEX=(VIEW_MATRIX*vec4(q.xyz+across*q.w*side+along,1.)).xyz;
}
void fragment(){
 float k=max(1.-abs(side),0.);
 float glow=pow(k,1.6);
 float core=smoothstep(.62,.95,k);
 ALBEDO=(tint.rgb*glow*1.5+(tint.rgb+.25)*core*1.4)*tint.w;
 ALPHA=glow*.5*tint.w;
}
