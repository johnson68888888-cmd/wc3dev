// The ground round the mountain lord. The land stays what it is: it is baked dark, and hairline cracks open in it that run
// from a broad bright mouth to nothing. What he has burnt is read from the map of the soil. fx: how strongly he burns, clock.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/basalt.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
void fragment(){
 vec4 mark=soil_mark(at);
 if(mark.g<.02)discard;
 float rough=(surf(at*.62)-.5)*2.,grit=(cloud(at*5.4)-.5)*2.;
 float torn=mark.g+rough*.3+grit*.1;
 float baked=smoothstep(.16,.62,torn);
 vec2 bent=vec2(rough,-rough*.7)*.6+grit*.05;
 float trunk=plates(at*.36+bent).x,twig=plates(at*.95+vec2(grit*.12,rough*.5)).x;
 // Heat stands in some stretches of the joints and has gone out in others.
 float live=smoothstep(.38,.6,cloud(at*.3+fx.y*.01))*smoothstep(.1,.5,mark.r);
 float wide=.004+.03*live*(.35+.65*cloud(at*1.3));
 float crack=1.-smoothstep(wide*.55,wide,trunk);
 float side=(1.-smoothstep(.0,.012+.012*live,twig))*(1.-smoothstep(.02,.11,trunk))*smoothstep(.5,.75,cloud(at*.8+11.))*live;
 float run=.75+.5*(surf(at*1.1+vec2(fx.y*.07,-fx.y*.05))-.5);
 float hot=max(crack*live,side*.7);
 float deep=1.-smoothstep(0.,wide*.8,trunk);
 vec3 glow=mix(vec3(.9,.09,.004),vec3(2.7,1.02,.12),deep*live)*hot*run;
 // The stone beside a joint is red with it, and cold joints are just black.
 glow+=vec3(.5,.045,.003)*live*(exp(-trunk*17.)*.55+exp(-twig*30.)*.12*step(trunk,.25));
 float cold=(1.-smoothstep(0.,.018,trunk))*(1.-live)*.8;
 float cover=clamp(baked*(.52+.16*grit)+cold*baked*.4,0.,.9);
 ALBEDO=vec3(.018,.014,.013)*cover+glow*baked*fx.x;
 ALPHA=max(cover,hot*baked);
}
