// Shape a torn wall of liquid.
// Row fields are x z yaw rx / rz high out age / rise hang fall seed, far end delay, lens and foot height.
// Lens zero disables refraction. The calm factor smooths the lip.
#include "res://deeds/instance_row.gdshaderinc"
varying vec4 at;
varying vec4 body;
varying vec3 spot;
// Which way it faces, smooth from corner to corner.
varying vec3 side;
uniform float calm=1.;
// 0..1 rolls it over outwards like a breaker, which is never a true circle: it runs ahead here and lags there.
uniform float curl=0.;
void vertex(){
 vec4 a=instance_row(MODEL_MATRIX,0);
 vec4 b=instance_row(MODEL_MATRIX,1);
 vec4 l=instance_row(MODEL_MATRIX,2);
 // Its folds keep their size in the metres it was told in.
 float glass=INSTANCE_CUSTOM.y>0.?INSTANCE_CUSTOM.y:1.;
 a.w/=glass;
 b.xyz/=glass;
 float v=UV.y,seed=l.w;
 vec2 round_=vec2(sin(UV.x),cos(UV.x));
 float age=b.w-INSTANCE_CUSTOM.x*(round_.y*.5+.5);
 vec2 foot=round_*vec2(a.w,b.x);
 if(curl>0.)foot*=1.+curl*(swell(vec3(round_*1.7,seed))*.16+swell(vec3(round_*5.,seed))*.05);
 // Thrown up fast, held, then pulled down harder and harder.
 float drop=max(age-l.x-l.y,0.)/l.z;
 float up=1.-clamp(age/l.x,0.,1.);
 float lift=(1.-up*up*up)*max(1.-drop*drop,0.);
 float broad=swell(vec3(foot*.33+round_*.8,seed));
 float finger=swell(vec3(foot*1.5+round_*2.6,seed+age*.5));
 float tall=clamp(broad*(.75-.4*calm)+finger*(.42-.256*calm)+.62+.24*calm,.1,1.5);
 float high=b.y*tall*lift;
 float thrown=min(max(age,0.)/(l.x+l.y+l.z),1.);
 float wobble=swell(vec3(foot*.9,v*2.2-clock*1.7+seed))*.3;
 float out_=pow(v,1.7)*b.z*(thrown*.8+.35)*tall;
 float belly=pow(1.-v,3.)*high*.16;
 vec2 flat_=foot+round_*(out_+belly+wobble*v*min(high,1.4));
 float c=cos(a.z),s=sin(a.z);
 vec2 q=a.xy+vec2(flat_.x*c+flat_.y*s,flat_.y*c-flat_.x*s)*glass;
 side=normalize(vec3(round_.x*c+round_.y*s,.35-v*.5,round_.y*c-round_.x*s));
 spot=vec3(q.x,elevation(q)+(INSTANCE_CUSTOM.w+v*(1.-pow(v,4.)*curl)*(high+.25)+wobble*high*.12-.25)*glass,q.y);
 at=vec4(foot,v,lift);
 body=vec4(age,drop,seed,high);
 VERTEX=(VIEW_MATRIX*vec4(spot,1.)).xyz;
 NORMAL=vec3(0.,0.,1.);
}
vec3 liquid_noise(out float flow,out float fine){
 vec3 p=vec3(at.x,at.z*body.w*.55-clock*1.1,at.y)+body.z;
 flow=surge(p*vec3(1.3,.7,1.3));
 fine=swell(p*vec3(4.4,1.5,4.4));
 return p;
}
