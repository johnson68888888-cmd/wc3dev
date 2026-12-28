// The empress's curtain of water: a bell that climbs from the ground and gives where it is struck.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
uniform vec4 dents[6];
// How high it has climbed, and how strong it still is.
uniform vec2 life;
varying float hit;
varying float tall;
varying vec3 spot;
varying vec3 out_;
void vertex(){
 float push=0.;
 for(int i=0;i<6;i++)push+=pow(max(dot(NORMAL,dents[i].xyz),0.),26.)*dents[i].w;
 float wave=swell(VERTEX*2.2-vec3(0.,clock*.9,0.))*.05;
 VERTEX+=NORMAL*(wave-push*.34);
 hit=push;
 tall=VERTEX.y;
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 out_=NORMAL;
}
void fragment(){
 float run=surge(vec3(spot.x*.8,spot.y*.55+clock*1.5,spot.z*.8));
 if(tall+run*.16>life.x)discard;
 float fine=swell(vec3(spot.x*3.,spot.y*1.3+clock*3.2,spot.z*3.));
 float rim=1.-abs(dot(normalize(out_),normalize(CAMERA_POSITION_WORLD-spot)));
 float streak=swell(vec3(spot.x*5.5,spot.y*.5+clock*2.4,spot.z*5.5));
 float fall=smoothstep(.02,.6,run*.8+fine*.25+streak*.4);
 float lip=ebb(.16,.02,life.x-tall+run*.16);
 float foam=smoothstep(.5,.95,fall*.8+hit*.8+lip+rim*.3);
 float a=clamp(pow(rim,2.4)*.36+fall*.34+foam*.45+.03,0.,.9)*life.y;
 vec3 c=mix(vec3(.016,.085,.1),vec3(.05,.14,.155),rim)+vec3(.44,.53,.54)*foam*.8;
 ALBEDO=c*dim(.4)*a;
 ALPHA=a;
}
