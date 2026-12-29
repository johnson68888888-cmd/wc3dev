// A soft light on something that glows by itself: the beating heart. It only adds, and lies behind whatever stands
// before it. fx: strength.
shader_type spatial;
render_mode unshaded,blend_add,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
varying flat float k;
varying flat vec3 dye;
void vertex(){
 k=INSTANCE_CUSTOM.x;
 dye=COLOR.rgb;
 vec4 mid=VIEW_MATRIX*vec4(MODEL_MATRIX[3].xyz,1.);
 mid.xy+=(UV-.5)*vec2(2.,-2.)*length(MODEL_MATRIX[0].xyz)*(.77+.29*k);
 POSITION=PROJECTION_MATRIX*mid;
}
void fragment(){
 float d=max(0.,1.-length(UV*2.-1.));
 ALBEDO=dye*d*d*k;
}
