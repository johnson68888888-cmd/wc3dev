// The ground round the crowned stag. The soil within his reach is dead and dark, and blood stands in its hollows
// and along its furrows: smooth pools that catch the sky and swell with his heart. Read from the wild lords' map of
// the soil. fx: strength, clock, beat.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
// Broad swells only: the edge of a pool is smooth.
float swing(vec2 p){return (textureLod(fibre,p*.0625,2.2).r-.5)*3.4;}
// How deep the blood stands above the soil here.
float depth_of(vec2 p,float full){
 float rough=swing(p*.7);
 float hollow=smoothstep(-.12,.62,swing(p*.5+31.)+rough*.3);
 float furrow=(1.-smoothstep(0.,.16,abs(swing(p*.36+rough*.13+5.))))*.72;
 return max(hollow,furrow)-mix(1.02,.42,full);
}
void fragment(){
 vec4 mark=soil_mark(at);
 if(mark.a<.02)discard;
 float full=mark.a*(.62+.35*mark.b);
 float h=depth_of(at,full);
 float pool=smoothstep(0.,.05,h);
 float e=.05;
 vec2 rim=vec2(h-depth_of(at+vec2(e,0.),full),h-depth_of(at+vec2(0.,e),full))*(1.-smoothstep(.03,.2,h));
 vec2 ripple=vec2(cloud(at*2.3+fx.y*.12),cloud(at*2.3+7.-fx.y*.1))-.5;
 vec2 slope=(rim*1.4+ripple*.2)*pool;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(slope.x,1.,slope.y)),0.)).xyz);
 float thick=smoothstep(0.,.3,h);
 // Sky caught on the sunward side of slow ripples: soft broken patches, never lines.
 vec2 drift=vec2(fx.y*.05,-fx.y*.04);
 float sheen=smoothstep(.2,.75,swing(at*1.5+drift)-swing(at*1.5+vec2(.16,.13)+drift))*pool;
 float edge=smoothstep(.05,.5,mark.a+swing(at*1.3)*.2);
 vec3 soil=mix(vec3(.034,.019,.014),vec3(.04,.004,.004),smoothstep(-.35,0.,h))*(.8+.4*cloud(at*5.));
 vec3 blood=mix(vec3(.115,.0018,.0035),vec3(.046,.0008,.0016),thick)*(.86+.28*cloud(at*2.2+3.));
 ALBEDO=mix(soil,blood,pool)+vec3(.075,.03,.032)*sheen;
 ROUGHNESS=mix(.9,.09,pool);
 SPECULAR=mix(.2,.5,pool);
 EMISSION=vec3(.012,.0001,.0003)*pool*(.5+.6*fx.z)*fx.x;
 ALPHA=mix(.78*edge,.96*smoothstep(.02,.2,mark.a),pool)*fx.x;
}
