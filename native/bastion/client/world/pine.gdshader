// The painted fir as the web version grades it: its own bark and needles, muted, with a tint that drifts by grove.
// BROADLEAF cuts leaves out of flat sprays and lifts the paler photographed foliage to the firs' strength.
shader_type spatial;
#ifdef BROADLEAF
render_mode cull_disabled;
const float VIVID=1.05;
const float LIFT=.72;
#else
render_mode cull_back;
const float VIVID=.7;
const float LIFT=.55;
#endif
#include "res://world/ground.gdshaderinc"
uniform sampler2D pine : source_color,filter_linear_mipmap_anisotropic,repeat_disable;
uniform float seconds;
uniform vec3 haze : source_color;
varying vec2 base;
// One look at the fog per tree. An unseen one folds away, so the pixels never have to ask.
varying float vis;
varying vec3 dye;
varying float height;
varying float face;
void vertex(){
 base=MODEL_MATRIX[3].xz;
 vis=shade(base);
 height=clamp(VERTEX.y/5.73,0.,1.);
 face=NORMAL.y;
 float warm=.5+.25*sin(base.x*.19-base.y*.29)+.25*cos(base.x*.31+base.y*.09);
 float lot=fract(dot(floor(base*4.),vec2(.7548,.5698)));
 float v=.82+.38*lot;
 dye=v*vec3(.72+warm*.73,1.,1.21-warm*.58);
 float w=sin(seconds*1.1+base.x*.21+base.y*.17)+.4*sin(seconds*2.3+base.x);
 VERTEX.xz+=vec2(.05,.022)*w*smoothstep(.15,1.,height);
 VERTEX*=step(.02,vis);
}
void fragment(){
 vec4 leaf=texture(pine,UV);
#ifdef BROADLEAF
 if(leaf.a<.4)discard;
 if(!FRONT_FACING)NORMAL=-NORMAL;
#endif
 vec3 c=leaf.rgb;
 c=max(vec3(0.),mix(vec3(dot(c,vec3(.3,.59,.11))),c,VIVID))*LIFT*dye;
 // The crown shades its own foot.
 c*=mix(.5,1.1,smoothstep(0.,.75,height));
 if(tundra)c=mix(c,vec3(.36,.43,.53),smoothstep(.45,.95,face)*.55);
 // The forest beyond the border recedes with the land.
 float remote=smoothstep(0.,72.,max(abs(base.x),abs(base.y))-span*.5);
 ALBEDO=c*vis*(1.-remote);
 EMISSION=haze*remote;
 ROUGHNESS=.85;
 SPECULAR=.3*vis*(1.-remote);
}
