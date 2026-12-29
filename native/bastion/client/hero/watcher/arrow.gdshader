// An arrow made of light. The facets catch it unevenly, so head, shaft and vanes stay legible inside the glare.
// fx: how far it has formed from the nock to the point, age, seed, strength.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 fx;
varying flat vec3 dye;
varying vec3 pos;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 pos=VERTEX;
}
void fragment(){
 float rim=rim_light(NORMAL,VIEW);
 float n=surf(vec2(pos.z*9.-fx.y*13.,pos.x*21.+fx.z));
 float grown=smoothstep(-.04,.04,fx.x-pos.z);
 float lead=exp(-abs(fx.x-pos.z)*26.)*step(fx.x,1.02);
 float edge=smoothstep(.62,1.,UV.x)+.7*rim*rim;
 vec3 light=dye*(.25+.6*n)*(.3+UV.x*.6)+vec3(5.,3.6,1.5)*edge*(.4+.7*n)+vec3(6.,4.6,2.4)*lead;
 float k=grown*fx.w;
 ALBEDO=light*k;
 ALPHA=k*.72;
}
