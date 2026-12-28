// A torn wall of lit water. Its row is raw data, not a transform: x z yaw rx / rz high out age / rise hang fall seed.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
const vec3 DEEP=vec3(.008,.034,.042);
const vec3 CLEAR=vec3(.04,.16,.17);
const vec3 FOAM=vec3(.62,.68,.68);
varying vec4 at;
varying vec4 body;
varying vec3 spot;
void vertex(){
 vec4 a=vec4(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0],MODEL_MATRIX[3][0]);
 vec4 b=vec4(MODEL_MATRIX[0][1],MODEL_MATRIX[1][1],MODEL_MATRIX[2][1],MODEL_MATRIX[3][1]);
 vec4 l=vec4(MODEL_MATRIX[0][2],MODEL_MATRIX[1][2],MODEL_MATRIX[2][2],MODEL_MATRIX[3][2]);
 float v=UV.y,seed=l.w,age=b.w;
 vec2 round_=vec2(sin(UV.x),cos(UV.x));
 vec2 foot=round_*vec2(a.w,b.x);
 // Thrown up fast, held, then pulled down harder and harder.
 float drop=max(age-l.x-l.y,0.)/l.z;
 float up=1.-clamp(age/l.x,0.,1.);
 float lift=(1.-up*up*up)*max(1.-drop*drop,0.);
 float broad=swell(vec3(foot*.33+round_*.8,seed));
 float finger=swell(vec3(foot*1.5+round_*2.6,seed+age*.5));
 float tall=clamp(broad*.35+finger*.164+.86,.1,1.5);
 float high=b.y*tall*lift;
 float thrown=min(max(age,0.)/(l.x+l.y+l.z),1.);
 float wobble=swell(vec3(foot*.9,v*2.2-clock*1.7+seed))*.3;
 float out_=pow(v,1.7)*b.z*(thrown*.8+.35)*tall;
 float belly=pow(1.-v,3.)*high*.16;
 vec2 flat_=foot+round_*(out_+belly+wobble*v*min(high,1.4));
 float c=cos(a.z),s=sin(a.z);
 vec2 q=a.xy+vec2(flat_.x*c+flat_.y*s,flat_.y*c-flat_.x*s);
 spot=vec3(q.x,elevation(q)+v*(high+.25)+wobble*high*.12-.25,q.y);
 at=vec4(foot,v,lift);
 body=vec4(age,drop,seed,high);
 VERTEX=(VIEW_MATRIX*vec4(spot,1.)).xyz;
 NORMAL=vec3(0.,0.,1.);
}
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
