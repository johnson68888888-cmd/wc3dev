// The same burning rock inside one circle, or a lane with round ends, for a cast. fx: heat, how far it has spread 0..1,
// seed, clock. dye: how much of the ground turns to stone, the fine burnt line at its rim, how much of it melts.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/basalt.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
void fragment(){
 float r=min(size.x,size.y);
 float far=length(max(abs(pos)-(size-vec2(r)),0.));
 float d=far/r;
 float loose=(surf(at*.8+fx.z)-.5)*.42;
 float front=fx.y;
 float here=1.-smoothstep(front-.3,front-.04,d+loose*min(1.,2.6/r));
 // Heat runs ahead in the cracks, the stone follows.
 float crest=exp(-pow((d-front*.94)*r*.9,2.))*step(front,.99);
 float line=dye.g*exp(-pow((far-r*.95+loose*.5)*11.,2.));
 here*=1.-smoothstep(.9,.99,d);
 if(here+line<.01)discard;
 Rock o=basalt(at,fx.x*(1.-.25*d)*here+crest*.5,here*dye.r,dye.b*here*(1.2-d),fx.w);
 float seam=max(max(o.glow.r,o.glow.g),0.);
 float live=.35+.9*smoothstep(.35,.7,cloud(at*1.4+fx.w*.3));
 vec3 glow=o.glow*here+blaze(line*.7*live)*line*live;
 float cover=max(max(o.cover*step(.01,dye.r),smoothstep(.05,.5,seam)*here),line*live);
 if(cover<.01)discard;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(o.slope.x,1.,o.slope.y)),0.)).xyz);
 ALBEDO=o.skin;
 ROUGHNESS=o.shine;
 SPECULAR=.4;
 EMISSION=glow/max(cover,.3);
 ALPHA=cover*.97;
}
