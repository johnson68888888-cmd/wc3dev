// Feathered contact and cloud shadows follow the real terrain. The outer penumbra stays soft at low sun.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://world/terrain.gdshaderinc"
varying float density;
void vertex(){
 vec2 surface=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=(terrain_at(surface)-MODEL_MATRIX[3].y+.025)/length(MODEL_MATRIX[1].xyz);
 density=INSTANCE_CUSTOM.r;
}
void fragment(){
 vec2 p=(UV-.5)*2.;
 float d=dot(p,p);
 ALBEDO=vec3(.002,.006,.012);
 ALPHA=(1.-smoothstep(.04,1.,d))*density*exp(-1.9*d);
}
