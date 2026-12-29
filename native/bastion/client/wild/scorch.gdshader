// The ground round the mountain lord. The land is baked dark, and a few thin cracks run through it with heat in
// them, in patches, so no two metres look alike. A torn burning line stands where fresh ground catches, at the edge
// of his reach. What he has burnt is read from the map of the soil. fx: how strongly he burns, clock, radius of his
// reach (0: he left).
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/basalt.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
global uniform float dusk;
void fragment(){
 vec4 mark=soil_mark(at);
 float far=length(at-mid);
 float rough=(surf(at*.62)-.5)*2.,grit=(cloud(at*5.4)-.5)*2.;
 float gap=far-fx.z+rough*.8+grit*.16;
 float line=fx.z>0.?smoothstep(-.34,-.06,gap)*(1.-smoothstep(0.,.1,gap))*fx.x:0.;
 if(mark.g+line<.02)discard;
 float flow=(surf(at*.8+vec2(rough,-rough)*.3+vec2(fx.y*.05,-fx.y*.04))-.5)*2.;
 float patch_=smoothstep(.34,.72,cloud(at*.31+fx.y*.01));
 float warm=mark.r*(.35+.65*patch_)*fx.x;
 float wide=plates(at*.36+vec2(rough,-rough*.7)*.42+grit*.035).x;
 float thin=plates(at*1.15+vec2(grit*.12,rough*.5)).x;
 float trunk=clamp(1.-wide/(.006+.034*warm*(patch_+.5)),0.,1.);
 float near=min((1.-smoothstep(.02,.2,wide))*patch_+.7*smoothstep(.7,1.1,warm),1.);
 float seam=max(trunk,clamp(1.-thin/(.006+.045*warm),0.,1.)*near*.8);
 float k=seam*warm*(.95+.6*flow)*1.35;
 vec3 glow=blaze(k)*smoothstep(.05,.3,k)*1.5+vec3(.3,.026,.002)*warm*warm*(.45*exp(-wide*16.)+.03);
 float ember=line*smoothstep(.4,.72,cloud(at*.7+fx.y*.05)+grit*.12);
 glow+=blaze(ember*.85)*ember*1.2;
 float burn=smoothstep(.04,.5,mark.g+rough*.3+grit*.1);
 float cover=max(burn*clamp(rough*.55+.72,.42,.9),ember*.6);
 float stone=(.6+.4*smoothstep(0.,.05,wide))*(.75+.6*cloud(at*3.4+2.));
 ALBEDO=vec3(.034,.027,.024)*stone*mix(1.,.35,dusk)*cover+glow;
 ALPHA=cover;
}
