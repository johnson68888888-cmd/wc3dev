// The air driven out from under the wings. A thin bright lip runs over the ground, long torn streaks lag behind it.
// It is broken in seven uneven places. fx: age, seconds to the rim, seed, strength.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying flat vec4 fx;
varying flat vec3 dye;
varying flat float radius;
varying float metres;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 radius=length(MODEL_MATRIX[0].xyz);
 float run=1.-pow(1.-unit(fx.x/fx.y),3.);
 float angle=UV.x*TAU;
 float lead=radius*(.08+.92*run)*(1.-.07*vl(vec2(sin(angle),cos(angle))*4.7+fx.z));
 float back=UV.y;
 float lag=min(lead*.8,.6+3.4*run);
 float r=lead-back*lag;
 vec2 dir=vec2(sin(angle),cos(angle));
 vec2 at=MODEL_MATRIX[3].xz+dir*r;
 float ground=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r;
 float crest=(.55+.055*radius)*exp(-back*2.7)*smoothstep(0.,.16,back)*(.55+.9*vl(vec2(angle*5.,fx.z+back)));
 vec3 p=vec3(at.x,ground+.06+crest,at.y);
 metres=lead;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(p,1.)).xyz;
}
void fragment(){
 float back=UV.y;
 float angle=UV.x*TAU;
 vec2 dir=vec2(sin(angle),cos(angle));
 float gaps=smoothstep(.36,.56,surf(dir*3.1+fx.z*1.7));
 // Fibres run outwards. Their width stays the same however wide the ring has grown.
 float hair=surf(vec2(angle*metres*1.15,back*1.7-fx.x*5.));
 float fine=cloud(vec2(angle*metres*4.1,back*2.4-fx.x*8.));
 float lip=smoothstep(.0,.05,back)*exp(-back*11.)*smoothstep(.36,.7,hair*.75+fine*.25);
 float torn=smoothstep(.44,.74,hair*.7+fine*.3)*exp(-back*2.6)*smoothstep(.02,.1,back);
 float fade=1.-smoothstep(fx.y*.7,fx.y*1.75,fx.x);
 float k=gaps*fade*fx.w*(1.-smoothstep(.8,1.,back));
 ALBEDO=(vec3(1.9,1.3,.62)*lip+dye*torn*.8)*k;
 ALPHA=unit((torn*.22+lip*.3)*k);
}
