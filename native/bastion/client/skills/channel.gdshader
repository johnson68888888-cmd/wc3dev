// The hot return stroke draws a vertical channel of steam and blue-white corona around each contact.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 tint;
varying flat vec3 seed;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float d=random2(vec2(id,21.46));
 float u=UV.x;
 float core=1.-step(.5,id);
 float th=id*2.4+u*(2.+3.43*d)+f.y*4.12;
 float width=(.147+.87*d*d)*(1.-core)*(.12+.96*smoothstep(.0,.67,u));
 vec2 xy=vec2(cos(th),sin(th))*width;
 vec3 q=vec3(xy.x,u,xy.y);
 vec4 at=MODELVIEW_MATRIX*vec4(q,1.);
 vec2 path=MODELVIEW_MATRIX[1].xy;
 float r=length(MODEL_MATRIX[0].xyz);
 vec2 side=normalize(vec2(path.y,-path.x)+.00001);
 at.xy+=side*(UV.y-.5)*r*mix(.021+.016*a,1.3,core);
 POSITION=PROJECTION_MATRIX*at;
 tint=COLOR.rgb*vec3(.21,1.19,2.28);
 seed=vec3(core,f.x*(.47+a),f.y+a);
}
void fragment(){
 float n=cloud(vec2(UV.x*13.1-seed.z*14.1,seed.z*2.71));
 float d=abs(UV.y*2.-1.);
 float main=exp(-d*5.87)*(.59+1.26*n);
 ALBEDO=tint+vec3(.27,.26,.15)*main;
 ALPHA=seed.y*main*mix(.46,.77,seed.x)*(1.-smoothstep(.43,1.,UV.x));
}
