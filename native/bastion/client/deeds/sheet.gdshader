// A torn wall of lit water.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
#include "res://deeds/wall.gdshaderinc"
const vec3 DEEP=vec3(.008,.034,.042);
const vec3 CLEAR=vec3(.04,.16,.17);
const vec3 FOAM=vec3(.62,.68,.68);
void fragment(){
 vec3 p=vec3(at.x,at.z*body.w*.8-clock*2.6,at.y)+body.z;
 float broad=surge(p*vec3(.9,.45,.9));
 float strand=swell(p*vec3(3.6,.7,3.6));
 float fine=swell(p*vec3(9.5,3.2,9.5));
 float spray=swell(p*vec3(21.,9.,21.));
 // Near the lip and as it falls the sheet is torn to threads, then to foam.
 float worn=at.z*at.z*.8+body.y*.8;
 float web=broad*.55+strand*.34+fine*.2+spray*.1;
 float cover=smoothstep(-.12,.2,web+.62-worn);
 if(cover<.03||body.w<.05)discard;
 float lip=smoothstep(.42,1.,at.z+web*.5);
 float streak=smoothstep(.22,.62,strand*.5+fine*.34+broad*.4+spray*.16);
 float foam=smoothstep(.2,.95,lip*.72+streak*.5+body.y*.35+spray*.14);
 vec3 flat_=normalize(cross(dFdx(spot),dFdy(spot)));
 vec3 eye=normalize(CAMERA_POSITION_WORLD-spot);
 vec3 n=normalize(flat_*sign(dot(flat_,eye))+vec3(strand,fine*.7,broad)*.42);
 float rim=1.-clamp(dot(n,eye),0.,1.);
 ALBEDO=mix(mix(DEEP,CLEAR,broad*.5+.4),FOAM,foam);
 NORMAL=normalize(mat3(VIEW_MATRIX)*n);
 ROUGHNESS=mix(.14,.8,foam);
 METALLIC=0.;
 float thin=clamp(worn,0.,1.)*(1.-foam);
 EMISSION=(vec3(.16,.22,.25)*rim*rim*rim+CLEAR*thin*.55)*dim(.22);
 // The foot melts into the wet ground instead of ending in a line.
 ALPHA=clamp(cover*mix(.86,.7,at.z)*smoothstep(0.,.1,at.z+web*.05),0.,1.);
}
