// A bright knot of plasma held between fine, restless filaments. Arc and charge share the same position.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec4 p=MODELVIEW_MATRIX[3];
 p.xy+=length(MODEL_MATRIX[0].xyz)*(UV-.5);
 POSITION=PROJECTION_MATRIX*p;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float t=fx.y;
 float size=.774+.314*fx.z;
 vec2 uv=p/size;
 float r=length(uv);
 float warp=surf(uv*3.41+t*2.93+fx.x);
 float ripple=surf(uv*6.3+1.37*warp-t*1.92);
 float plasma=r+.18*(warp-.5)+.084*(ripple-.5);
 float core=exp(-plasma*plasma*147.);
 float arc=pow(unit(1.-abs(plasma-.127)*14.),3.);
 float edge=exp(-abs(plasma-.237)*31.)*ripple;
 float spike=exp(-abs(p.y+p.x*.084)*137.)*exp(-r*4.);
 float beam=exp(-abs(p.x-p.y*.084)*157.)*exp(-r*7.);
 vec3 glow=vec3(.064,.126,1.341)*exp(-r*4.86);
 vec3 light=vec3(.34,.57,2.63)*(.76*spike+.61*beam+.547*arc+.317*edge);
 ALBEDO=dye*(glow+light+vec3(1.79,2.61,4.53)*core)*(.92+.71*fx.z);
 ALPHA=fx.w*(1.-smoothstep(.79,1.,length(p)));
}
