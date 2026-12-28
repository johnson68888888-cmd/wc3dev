// A torn crescent of moving air on its own: blunt and heavy where it leads, a thread where it trails.
// Custom: half its angle, age, seed, strength. The alpha of the colour is the heat of its edge.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec3 dye;
varying vec4 fx;
varying float heat;
varying float clear;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 heat=COLOR.a;
 float s=UV.x*2.-1.,v=UV.y;
 float a=s*fx.x;
 float full=pow(max(0.,cos(s*1.5708)),.95)*mix(.3,1.,smoothstep(-1.,.45,s));
 float flaw=broad(vec2(s*fx.x*1.5+fx.z,v*.5-fx.y*1.4));
 float ratio=length(MODEL_MATRIX[1].xyz)/length(MODEL_MATRIX[0].xyz);
 float r=1.-v*full*ratio*(.7+.6*flaw);
 float y=full*(.46*v+.34*sin(v*PI))+(flaw-.5)*.3*v;
 VERTEX=vec3(sin(a)*r,y,cos(a)*r);
 vec3 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 float ground=textureLod(terrain,at.xz/float(textureSize(terrain,0).x)+.5,0.).r;
 clear=smoothstep(.0,.22,at.y-ground);
}
void fragment(){
 // At the pinched tips the slivers extrapolate far past the sheet, and exp() would run to infinity there.
 vec2 uv=clamp(UV,0.,1.);
 float s=uv.x*2.-1.,v=uv.y;
 float t=fx.y;
 vec2 p=vec2(s*fx.x*3.1-t*4.6+fx.z*1.7,v*7.);
 float n=cloud(p*vec2(1.,.62));
 float m=cloud(p*vec2(2.7,1.9)+n*1.6);
 float fine=cloud(p*vec2(5.3,6.1)+m*.8);
 float torn=.5*n+.3*m+.2*fine;
 float age=1.-fx.w;
 // Threads run with the motion. Between them the air is open, more so towards the tail and with age.
 float comb=cloud(vec2(s*fx.x*1.1-t*3.+fx.z*3.1,v*19.+n*.12));
 float left=smoothstep(.0,.16,torn*.62+mix(torn,comb,unit(.25+heat*2.))*.5+.1-mix(.62,.95,heat)*v-.52*age-.3*smoothstep(.3,-1.,s));
 float ends=smoothstep(-1.,-.55,s)*(1.-smoothstep(.9,1.,s));
 float hair=exp(-v*mix(38.,15.,age))*unit(1.-1.15*age)*smoothstep(-.35,.6,s)*smoothstep(.3,.52,m+.12);
 float thread=pow(smoothstep(.46,.7,fine*.4+mix(m,comb,unit(.25+heat*2.))*.6),2.);
 float body=left*ends*(1.-smoothstep(.55,1.,v));
 float day=1.-.72*dusk*(1.-heat);
 vec3 lit=dye*body*(mix(.14,.07,heat)+.3*n*n+mix(.4,.8,heat)*thread);
 vec3 edge=(dye*.5+vec3(1.25,1.16,1.06))*hair*left*ends*heat*1.2;
 ALBEDO=(lit*day+edge)*fx.w*clear;
 ALPHA=unit(body*mix(.66,.42,heat)*(1.-.6*v*heat)*(.25+.75*n+.3*thread)*fx.w*clear);
}
