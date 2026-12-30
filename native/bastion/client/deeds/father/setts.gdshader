// The slab edge lifts as the case arrives. Loose chips land first and leave with the broken face.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/terrain.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
varying vec3 at;
void vertex(){
 at=VERTEX;
 float t=INSTANCE_CUSTOM.x;
 float alive=INSTANCE_CUSTOM.y;
 float lift=clamp((t-.47-UV.x*.14)*2.1,0.,1.);
 float debris=1.-UV.y;
 VERTEX.z+=debris*lift*(.07+UV.x*.09);
 VERTEX.y+=lift*(1.-lift)*(.08+debris*.31)*(.42+UV.x);
 VERTEX.y-=.18*(1.-smoothstep(.16,.54,t)*alive);
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 MODELVIEW_MATRIX[3]=VIEW_MATRIX*vec4(MODEL_MATRIX[3].x,terrain_at(p.xz),MODEL_MATRIX[3].z,1.);
}
void fragment(){
 vec3 n=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 NORMAL=n*sign(dot(n,VIEW));
 float soil=cloud(at.xz*37.+at.y*19.);
 ALBEDO=mix(vec3(.051,.026,.015),vec3(.22,.18,.14),UV.y*(.42+.49*UV.x))*(.51+soil);
 ROUGHNESS=.91;
}
