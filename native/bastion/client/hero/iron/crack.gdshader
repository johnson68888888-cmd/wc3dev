// The ground breaks open from the blow outwards: black gaps with raised lips. Deep inside it glows for a moment.
// Custom: age, seconds it lasts, metres a second it runs, heat.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec2 at;
varying vec4 fx;
varying float far;
varying float down;
void vertex(){
 fx=INSTANCE_CUSTOM;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 far=length(at-MODEL_MATRIX[3].xz);
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.043-MODEL_MATRIX[3].y;
 down=UV.y;
}
void fragment(){
 float n=surf(at*2.7);
 float m=cloud(at*17.);
 float v=UV.x+.55*(n-.5);
 float w=abs(v)+.5*(m-.5);
 float open=smoothstep(far-.7,far+.1,fx.x*fx.z)*(1.-smoothstep(.62,1.,fx.x/fx.y));
 float gap=(1.-smoothstep(.36,.52,w))*smoothstep(1.,.86,down);
 float lip=smoothstep(.95,.6,w)*(1.-gap);
 float cool=exp(-fx.x*4.2);
 float deep=(1.-smoothstep(.0,.21,abs(v)))*(1.-.75*down);
 vec3 earth=vec3(.16,.115,.075)*(.4+m)*step(0.,v)*(1.-.7*dusk);
 vec3 melt=mix(vec3(.5,.035,.003),vec3(2.7,.8,.1),cool*deep)*deep*(.35+m)*(cool+.1*smoothstep(1.,.4,fx.x/fx.y))*fx.w;
 float cover=unit(gap*.95+lip*.5)*open;
 ALBEDO=(vec3(.008,.006,.005)*gap+earth*lip*.6+melt*gap)*open;
 ALPHA=cover;
}
