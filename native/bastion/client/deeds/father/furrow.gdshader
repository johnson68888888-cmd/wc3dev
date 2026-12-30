// Tight contact darkening at the incision. A short breath of earth runs out along either side.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never;
#include "res://world/terrain.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
varying vec2 ground;
varying flat vec2 beat;
void vertex(){
 ground=VERTEX.xz;
 beat=INSTANCE_CUSTOM.xy;
 vec3 p=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 MODELVIEW_MATRIX[3]=VIEW_MATRIX*vec4(p.x,terrain_at(p.xz)+.029,p.z,1.);
 VERTEX=vec3(0.);
}
void fragment(){
 float t=beat.x;
 vec2 p=ground-vec2(0.,.075);
 float d=length(p*vec2(1.21,4.4));
 float noise=cloud(p*17.);
 float earth=1.-smoothstep(.51,1.,d+.26*noise);
 float dust=clamp((t-.51)*1.27,0.,1.);
 float drift=cloud(ground*vec2(4.1,9.)-dust*vec2(.0,1.6));
 float puff=smoothstep(.21,.72,drift)*(1.-smoothstep(.48,1.,d*.56))*sin(PI*dust);
 ALBEDO=mix(vec3(.013,.006,.003),vec3(.31,.217,.137),puff);
 ALPHA=min(.83,earth*.83+puff*.57)*beat.y*smoothstep(.02,.32,t);
}
