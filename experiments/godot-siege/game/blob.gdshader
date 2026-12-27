// Contact shadows, one instanced pass per body type, from the same combat buffer.
shader_type spatial;
render_mode blend_mix,cull_disabled,unshaded,depth_draw_never;
void vertex(){VERTEX=vec3(VERTEX.x*1.49,.059,VERTEX.y*1.49);}
void fragment(){
 vec2 d=UV*2.-1.;
 ALBEDO=vec3(.011,.009,.016);
 ALPHA=.54*pow(max(0.,1.-dot(d,d)),2.);
}
