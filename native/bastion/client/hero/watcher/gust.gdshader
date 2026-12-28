// The air driven out from under the wings, flat on the ground. It drags the picture of the ground along with it, and
// torn threads of light run in it. fx: age, seconds to the rim, seed, strength.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform sampler2D view:hint_screen_texture,filter_linear,repeat_disable;
varying flat vec4 fx;
varying flat vec3 dye;
varying vec2 at;
varying vec2 heart;
varying vec3 outward;
varying float lag;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float radius=length(MODEL_MATRIX[0].xyz);
 float run=1.-square(1.-unit(fx.x/fx.y));
 float angle=UV.x*TAU;
 vec2 dir=vec2(sin(angle),cos(angle));
 float lead=radius*(.06+.94*run)*(1.-.13*vl(dir*5.3+fx.z)-.05*vl(dir*19.+fx.z));
 lag=min(lead*.96,.8+.55*radius*run);
 at=MODEL_MATRIX[3].xz+dir*(lead-UV.y*lag);
 heart=at-MODEL_MATRIX[3].xz;
 float ground=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r;
 outward=(VIEW_MATRIX*vec4(dir.x,0.,dir.y,0.)).xyz;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at.x,ground+.07,at.y,1.)).xyz;
}
void fragment(){
 float back=UV.y;
 vec2 dir=normalize(heart);
 float angle=atan(heart.x,heart.y);
 float far=length(heart);
 float gaps=.25+.75*smoothstep(.36,.6,surf(dir*2.3+fx.z*1.7));
 // Threads run along the wind and keep their width while they are carried out.
 vec2 weave=vec2(angle*9.+.5*surf(at*.8),far*.32-fx.x*9.);
 float hair=surf(weave*vec2(2.6,1.));
 float thread=smoothstep(.5,.8,hair)*(.4+.6*cloud(weave*vec2(9.,1.7)));
 float front=smoothstep(0.,.16,back)*exp(-back*3.6);
 float fade=(1.-smoothstep(fx.y,fx.y*2.3,fx.x))*fx.w;
 float k=gaps*fade*front*2.1;
 float cover=unit(k)*(1.-smoothstep(.85,1.,back));
 vec2 aspect=vec2(VIEWPORT_SIZE.y/VIEWPORT_SIZE.x,-1.);
 float pull=(.22+.5*(hair-.4))*cover;
 vec3 under=textureLod(view,clamp(SCREEN_UV-outward.xy*aspect*pull/-VERTEX.z,.002,.998),0.).rgb;
 vec3 glow=dye*(thread*.85+.16)*k*(.6+.4*front);
 ALBEDO=under*cover*(1.+.25*cover)+glow;
 ALPHA=cover;
}
