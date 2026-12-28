// The line an arrow ploughs: a torn dark trench with earth heaped on both sides. Light lingers in it for a moment.
// fx: age, seconds of the flight, seed, seconds it stays. The mesh runs along z from the bow (0) to the end (1).
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec2 at;
varying flat vec4 fx;
varying flat vec3 size;
void vertex(){
 fx=INSTANCE_CUSTOM;
 size=vec3(length(MODEL_MATRIX[0].xyz),0.,length(MODEL_MATRIX[2].xyz));
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.04-MODEL_MATRIX[3].y;
}
void fragment(){
 float along=UV.y;
 float metre=along*size.z*2.;
 float age=fx.x-along*fx.y;
 if(age<=0.)discard;
 float n=surf(at*2.7);
 float m=surf(at*8.3);
 float g=cloud(at*37.);
 float x=(UV.x*2.-1.)*size.x+.16*(surf(vec2(metre*1.3,fx.z))-.5);
 float wide=.17+.15*(n-.3)+.05*sin(metre*2.3+fx.z);
 // It skips over the ground first and digs in towards the end.
 float deep=smoothstep(.02,.2,along)*(1.-smoothstep(.965,1.,along))*smoothstep(.3,.52,n+.25*along+.12*m);
 float trench=(1.-smoothstep(wide*.55,wide,abs(x)+.1*(m-.5)))*deep;
 float heap=(1.-smoothstep(.0,.13,abs(abs(x)-wide*1.35)-.06*g))*deep*smoothstep(.42,.6,m);
 float fade=1.-smoothstep(.55,1.,fx.x/fx.w);
 float glow=(1.-smoothstep(.0,wide*.42,abs(x)+.12*(n-.5)))*deep*(.7*exp(-age*24.)+.5*exp(-age*4.)*smoothstep(.5,.72,m)*smoothstep(.45,.6,n));
 vec3 earth=vec3(.022,.017,.013)*trench+vec3(.13,.095,.062)*(.5+.9*g)*heap*.8;
 ALBEDO=(earth*mix(1.,.35,dusk)+vec3(1.6,.58,.1)*glow)*fade;
 ALPHA=(trench*.78+heap*.8*(1.-trench))*fade;
}
