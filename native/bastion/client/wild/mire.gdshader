// The same soaked floor inside one circle, for a cast. fx: how full, how far it has spread 0..1, seed, clock.
// dye: how hard the roots beat.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/gorse.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
void fragment(){
 float r=min(size.x,size.y);
 float d=length(max(abs(pos)-(size-vec2(r)),0.))/r;
 float loose=(surf(at*.8+fx.z)-.5)*.6*min(1.,2.6/r);
 float here=1.-smoothstep(fx.y-.5,fx.y-.02,d+loose);
 here*=1.-smoothstep(.86,.99,d+loose*.2);
 if(here<.01)discard;
 Loam o=bloody(at,mid,fx.x*(1.1-.3*d),here,dye.r,fx.w);
 if(o.cover<.01)discard;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(o.slope.x,1.,o.slope.y)),0.)).xyz);
 ALBEDO=o.skin;
 ROUGHNESS=o.rough;
 SPECULAR=.5;
 EMISSION=o.glow;
 ALPHA=o.cover*smoothstep(0.,.3,here);
}
