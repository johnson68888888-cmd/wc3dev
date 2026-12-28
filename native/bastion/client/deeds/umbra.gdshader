// The empress's frost, heavy as lava, that rolls over at the crest: a dark glacier with foam for a lip.
shader_type spatial;
render_mode unshaded,cull_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
#include "res://deeds/wall.gdshaderinc"
void fragment(){
 float v=at.z;
 vec3 p=vec3(at.x,v*body.w*.6-clock*.7,at.y)+body.z;
 float flow=surge(p*vec3(1.25,.6,1.25));
 float fine=swell(p*vec3(3.8,1.7,3.8));
 float hair=swell(p*vec3(8.,2.6,8.)+flow*1.5);
 float thin=v*v*v*.62+body.y*.95-.4;
 float left=flow*.6+fine*.26+hair*.08+.4-thin;
 if(left<0.||body.w<.05)discard;
 float young=max(1.08-max(body.x,0.)*.5-body.y*.4,.12);
 float heat=flow*.7+fine*.32+hair*.2+v*.22;
 vec3 dark=mix(mix(vec3(.05,.12,.22),vec3(.22,.42,.58),smoothstep(-.05,.42,heat)),vec3(.75,.98,1.12),smoothstep(.42,.85,heat))*young;
 vec3 face=normalize(cross(dFdx(spot),dFdy(spot)));
 float edge=1.-abs(dot(face,normalize(CAMERA_POSITION_WORLD-spot)));
 float lip=ebb(.2,0.,left)+pow(edge,4.)*smoothstep(-.2,.5,heat)*.35;
 vec3 foam=mix(vec3(.8,1.05,1.25),vec3(1.25,1.5,1.75),ebb(.09,0.,left));
 ALBEDO=dark+foam*lip*young;
}
