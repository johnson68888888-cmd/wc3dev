// The sun rises over the ground: a torn bright front runs out from the hero, streaks of light behind it, and the land it has
// passed lies in gold until the light sinks in. fx: age, seconds to the rim, seed, how long it all lasts.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec2 at;
varying vec2 pos;
varying flat vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 VERTEX.xz*=1.08;
 pos=VERTEX.xz;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.06-MODEL_MATRIX[3].y;
}
void fragment(){
 float d=length(pos),a=atan(pos.x,pos.y);
 float go=1.-pow(1.-clamp(fx.x/fx.y,0.,1.),1.7);
 float n=surf(at*.62+fx.z);
 float fine=surf(at*2.3-fx.z);
 // Seamless round the circle: the angle is read off a ring in the noise.
 vec2 ring=vec2(sin(a),cos(a))*9.+fx.z*3.;
 float comb=cloud(ring*1.7+d*.5),hair=cloud(ring*5.3);
 float edge=d+(comb-.5)*.3+(hair-.5)*.12+(n-.5)*.12;
 float in_=go-edge;
 float front=exp(-abs(in_)*30.)*smoothstep(.36,.6,comb*.6+hair*.4);
 float streak=smoothstep(.5,.75,comb*.55+hair*.5)*smoothstep(-.01,.04,in_)*exp(-max(in_,0.)*2.4);
 float after=max(fx.x-fx.y*d,0.);
 float lit=smoothstep(0.,.06,in_)*exp(-after*2.1)*(.25+smoothstep(.42,.7,fine)*.75);
 float out_=(1.-smoothstep(.94,1.07,d+(comb-.5)*.1))*(1.-smoothstep(fx.w*.55,fx.w,fx.x));
 float run=1.-smoothstep(fx.y*.8,fx.y*2.2,fx.x);
 float k=front*.85*run*(1.-.55*smoothstep(.75,1.,go))+streak*.62*run+lit*.3;
 vec3 c=mix(vec3(1.,.36,.06),vec3(1.8,1.05,.36),smoothstep(.1,.7,k));
 c=mix(c,vec3(2.6,2.1,1.35),smoothstep(.8,1.7,k));
 ALBEDO=c*k*out_;
 ALPHA=clamp(k*.35,0.,.5)*out_;
}
