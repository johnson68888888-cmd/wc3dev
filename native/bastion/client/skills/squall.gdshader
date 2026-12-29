// Wind-driven rain becomes visible under the forks. A drop strikes the ground only at the end of its fall.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 hue;
varying float cover;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,2.36));
 float d=random2(vec2(id,4.33));
 float u=fract(f.y*(1.18+.57*a)+d);
 float drop=1.-min(1.,u*1.12);
 float th=a*TAU;
 vec2 xy=vec2(cos(th),sin(th))*sqrt(b);
 float splat=max(.0,(u-.89)*9.);
 vec3 offset=vec3(xy.x+.26*drop,drop+.098*splat*(1.-splat),xy.y+.053*splat);
 vec4 world=MODEL_MATRIX*vec4(offset,1.);
 world.y+=terrain_at(world.xz)-MODEL_MATRIX[3].y;
 vec4 v=VIEW_MATRIX*world;
 vec3 dir=mat3(VIEW_MATRIX)*vec3(.26+1.7*splat*xy.x,1.-splat,0.);
 float scale=length(MODEL_MATRIX[0].xyz);
 v.xy+=scale*(vec2(.00117*VERTEX.x,0.)+dir.xy*VERTEX.y*mix(.091,.008,splat)*(.42+.74*b));
 POSITION=PROJECTION_MATRIX*v;
 hue=COLOR.rgb*vec3(.39,.71,1.37);
 cover=(.074+.53*f.x)*f.w*(.41+.81*b)*smoothstep(0.,.09,u);
}
void fragment(){
 ALBEDO=hue;
 ALPHA=cover*(1.-smoothstep(.1,.5,abs(UV.y-.5)));
}
