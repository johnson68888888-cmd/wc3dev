// A stationary strip. Ignition time varies along the path so the near end cools first.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 f;
varying vec3 tint;
varying vec4 loc;
void vertex(){
 f=INSTANCE_CUSTOM;
 tint=COLOR.rgb;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.032-MODEL_MATRIX[3].y;
 loc=vec4(at,VERTEX.x,VERTEX.z*(1.+f.z*.5)+f.z*.5);
}
void fragment(){
 float s=clamp(loc.w,0.,f.z*min(1.,f.x));
 float d=length(vec2(loc.z,loc.w-s));
 if(d>.96)discard;
 float n=surf(loc.xy*3.1);
 float fume=cloud(loc.xy*13.+n);
 float age=f.y-s/max(.001,f.z)*f.y/max(f.x,.001);
 float dark=1.-smoothstep(.23,.824,d+.41*(n-.5)+.21*(fume-.54));
 float split=pow(unit(1.-abs(n+.14*fume-.49)*11.),3.);
 float heat=(.471+.55*split+.24*(fume-.5))*(1.-smoothstep(.08,2.84,age));
 ALBEDO=coals(heat)*tint*(.324+.573*fume);
 ALPHA=dark*unit(.76+.49*fume)*f.w;
}
