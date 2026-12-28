// Ground the fire has been over: crust in torn rafts, melt in the gaps between them, cooling from the rim inwards.
// fx: heat, age, seed, share of life. A zone (dye.r = 1) smoulders all over and burns along its edge.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
varying flat vec4 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 pos=VERTEX.xz*1.12;
 VERTEX.xz=pos;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.032+.012*fract(fx.z*.37)-MODEL_MATRIX[3].y;
}
void fragment(){
 float n=surf(at*1.15+fx.z*.3);
 float m=surf(at*3.3-fx.z*.7);
 float g=cloud(at*31.);
 float d=length(pos)+.34*(n-.5)+.12*(m-.5);
 float cover=1.-smoothstep(.62,1.,d);
 float crust=smoothstep(.36,.63,n*.5+m*.5+.26*cover-.13*(1.-dye.r));
 float where=smoothstep(.45,.66,cloud(at*2.1+fx.z));
 float gap=(1.-smoothstep(.0,.03+.03*g,abs(n-.5)))*where;
 float vein=(1.-smoothstep(.0,.024,abs(m-.51)))*where;
 float breathe=.6+.8*cloud(at*1.3+vec2(fx.y*.9,-fx.y*.6));
 float rim=smoothstep(.55,.8,d)*(1.-smoothstep(.84,.98,d))*dye.r;
 float heart=square(unit(1.-d*1.15))*(1.-dye.r);
 float heat=fx.x*(gap*.8+vein*.38*smoothstep(.42,.6,n))*cover*(.45+rim*1.4+heart*1.8)*breathe;
 heat+=fx.x*heart*.62*(.4+g)*breathe;
 vec3 glow=mix(vec3(.42,.026,.002),vec3(2.3,.5,.035),unit(heat*heat))*unit(heat*1.5);
 float fade=(1.-smoothstep(.62,1.,fx.w))*smoothstep(0.,.08,fx.y);
 float black=cover*(.3+.68*crust)*mix(.9,.84,dye.r);
 vec3 ash=mix(vec3(.013,.011,.010),vec3(.075,.066,.06),smoothstep(.56,.8,m)*.7*g)*mix(1.,.35,dusk);
 ALBEDO=(ash*black+glow)*fade;
 ALPHA=black*fade;
}
