// The empress's liquids, heavy as lava, that roll over at the crest, value for value as in the web game: fire nearly
// black red with gold only where it tears, as the rim of an eclipse, and frost, a dark glacier with foam for a lip.
// The fire parts where a lane of light runs.
shader_type spatial;
render_mode unshaded,cull_disabled,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
uniform bool cold;
// x, z of the shadow it burns in, its radius, whether there is one; the way she looked.
uniform vec4 at_;
uniform vec4 mood;
#include "res://deeds/wall.gdshaderinc"
void fragment(){
 float v=at.z;
 vec3 p=vec3(at.x,v*body.w*.6-clock*(cold?.7:2.4),at.y)+body.z;
 float flow=surge(p*vec3(1.25,.6,1.25));
 float fine=swell(p*vec3(3.8,1.7,3.8));
 float hair=swell(p*vec3(8.,2.6,8.)+flow*1.5);
 // Metres from the edge of the nearest lane; the wall sinks towards it and is gone inside.
 float off=9.;
 if(!cold&&at_.w>.001){
  vec2 q=spot.xz-at_.xy;
  off=abs(abs(q.x*cos(mood.x)-q.y*sin(mood.x))-8.)-1.7;
 }
 float low=ebb(2.4,.1,off);
 float thin=v*v*v*.62+body.y*.95+low*(v*1.3+.12)-.4;
 float left=flow*.6+fine*.26+hair*.08+.4-thin;
 if(left<0.||off<0.||body.w<.05)discard;
 float young=max(1.08-max(body.x,0.)*.5-body.y*.4,.12);
 float heat=flow*.7+fine*.32+hair*.2+v*.22;
 vec3 low3=cold?vec3(.05,.12,.22):vec3(.035,.004,.006);
 vec3 mid3=cold?vec3(.22,.42,.58):vec3(.85,.12,.012);
 vec3 hot3=cold?vec3(.75,.98,1.12):vec3(1.7,.55,.08);
 vec3 dark=mix(mix(low3,mid3,smoothstep(-.05,.42,heat)),hot3,smoothstep(.42,.85,heat))*young;
 vec3 face=normalize(cross(dFdx(spot),dFdy(spot)));
 float edge=1.-abs(dot(face,normalize(CAMERA_POSITION_WORLD-spot)));
 float lip=ebb(.2,0.,left)+pow(edge,4.)*smoothstep(-.2,.5,heat)*.35;
 vec3 gold=mix(cold?vec3(.8,1.05,1.25):vec3(1.5,.42,.05),cold?vec3(1.25,1.5,1.75):vec3(2.4,1.7,.8),ebb(.09,0.,left));
 ALBEDO=dark+gold*lip*young;
}
