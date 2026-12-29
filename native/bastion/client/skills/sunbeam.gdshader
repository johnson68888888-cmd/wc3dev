// Slender rays converge on the target. Their ends follow the contact clock even through a backwards seek.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec3 color;
varying vec4 data;
varying vec3 phase;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,6.318));
 float c=random2(vec2(id,8.73));
 float u=UV.x*f.y;
 float axis=2.399*id+.14*f.x;
 float core=float(id<.5);
 float spread=(.161+.89*b)*(.81+.19*sin(4.71*f.x+21.42*a))*pow(unit(1.-u),.46);
 vec3 p=vec3(cos(axis)*spread,sin(axis)*spread,u);
 vec4 hub=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 line=normalize((MODELVIEW_MATRIX[2].xy+vec2(.001,.0)));
 float width=mix(.019+.176*a*a,1.236,core);
 hub.xy+=vec2(-line.y,line.x)*(UV.y-.5)*width*(1.43-.91*u)*length(MODEL_MATRIX[0].xyz);
 POSITION=PROJECTION_MATRIX*hub;
 data=vec4(core,a,c,f.w);
 phase=vec3(u,f.x,b);
 color=COLOR.rgb;
}
void fragment(){
 float x=abs(UV.y*2.-1.);
 float soft=pow(unit(1.-x),2.);
 float n=surf(vec2(phase.x*3.268-phase.y*.741,phase.z*27.4));
 float pattern=pow(unit((n-.104)*1.783),1.4);
 float gain=.24+.71*pattern;
 float ends=smoothstep(.0,.44,UV.x)*(1.-smoothstep(.817,1.,UV.x));
 float core=pow(unit(1.-x),7.);
 vec3 light=mix(vec3(1.68,.819,.219),vec3(2.11,1.71,.783),data.z);
 ALBEDO=light*color*(.71+.73*gain);
 ALPHA=(soft+.14*core)*data.w*ends*(.061+.293*data.x+.106*data.y);
}
