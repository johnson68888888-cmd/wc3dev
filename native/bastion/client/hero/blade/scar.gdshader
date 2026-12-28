// A narrow cut in the ground, hot at first. Its lips are broken earth. Local x runs along it from 0 to 1.
// Custom: age, seconds it lasts, seed, metres. The colour's alpha is its heat.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
global uniform float dusk;
varying vec4 fx;
varying vec4 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR;
 VERTEX=vec3(UV.x,0.,(UV.y-.5)*2.+.55*sin(UV.x*fx.w*1.3+fx.z)*.6);
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=textureLod(terrain,at/float(textureSize(terrain,0).x)+.5,0.).r+.04-MODEL_MATRIX[3].y;
}
void fragment(){
 float u=clamp(UV.x,0.,1.),w=abs(UV.y*2.-1.);
 float x=u*fx.w;
 float n=surf(vec2(x*2.1+fx.z,UV.y*1.4));
 float m=cloud(vec2(x*9.,UV.y*6.+fx.z));
 float full=pow(max(0.,sin(PI*pow(u,.8))),.55);
 float d=w/max(full,.02)+1.15*(n-.5)+.5*(m-.5);
 float run=smoothstep(u-.04,u,fx.x*11.);
 float fade=1.-smoothstep(.55,1.,fx.x/fx.y);
 float core=1.-smoothstep(.1,.24,d);
 float lips=(1.-smoothstep(.4,.8,d))*(1.-core*.4);
 float hot=exp(-fx.x*3.1)*(.5+.9*m);
 float ember=smoothstep(.5,.72,m*.6+n*.4)*exp(-fx.x*1.5);
 vec3 earth=vec3(.075,.052,.036)*(.5+m)*(1.-.7*dusk);
 float k=run*fade;
 float cover=unit(core*.94+lips*.6);
 ALBEDO=(earth*cover+dye.a*dye.rgb*(core*(hot*2.6+ember*.6)+lips*hot*.22))*k;
 ALPHA=cover*k;
}
