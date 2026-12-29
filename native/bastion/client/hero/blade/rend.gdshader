// One long cut through the air, left standing where the sword went. The steel's line is hard, what hangs
// from it is torn
// and blows off, first where he set out. Axes: the whole way, the height, the lean. Custom: age, metres,
// seed, strength.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float u=UV.x,v=UV.y;
 float full=pow(max(0.,sin(PI*pow(u,1.35))),.7);
 float gone=max(0.,fx.x-.05);
 float flaw=broad(vec2(u*fx.y*.8+fx.z,v*.6-fx.x*1.2));
 float lift=v*full*(.42+.75*flaw+gone*1.1);
 VERTEX=vec3(u,.13*sin(u*PI*1.6+.4)+lift,(.32*sin(u*4.1)+.7*v*v*full+(flaw-.5)*v*(.5+2.*gone)));
}
void fragment(){
 float u=clamp(UV.x,0.,1.),v=clamp(UV.y,0.,1.),t=fx.x;
 vec2 p=vec2(u*fx.y*1.15-t*1.9+fx.z,v*4.6+fx.z);
 float n=cloud(p*vec2(1.,.7));
 float m=cloud(p*vec2(2.8,2.1)+n*1.6);
 float fine=cloud(p*vec2(6.1,6.7)+m);
 float torn=.5*n+.3*m+.2*fine;
 float run=smoothstep(u-.1,u,t*15.);
 float age=unit((t-.03-.13*u)/.36);
 float comb=cloud(vec2(u*fx.y*.42-t*1.1+fx.z,v*17.+n*.15));
 float left=smoothstep(.0,.17,torn*.6+comb*.55+.12-.62*v-.95*age);
 float ends=smoothstep(0.,.1,u)*(1.-smoothstep(.93,1.,u));
 float hair=exp(-v*mix(46.,20.,age))*unit(1.1-1.25*age);
 float thread=pow(smoothstep(.46,.7,fine*.35+comb*.65),2.);
 float body=left*(1.-smoothstep(.45,1.,v));
 float k=fx.w*run*ends*(1.-smoothstep(.82,1.,age));
 ALBEDO=(dye*body*(.1+.2*n+1.1*thread*(1.-age))+(dye*.4+vec3(1.5,1.3,1.1))*hair*(.35+.65*left)*1.7)*k;
 ALPHA=unit(body*(.12+.4*n+.3*thread)*k);
}
