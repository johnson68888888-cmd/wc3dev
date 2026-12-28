// The god's shadows: black flame in his shape, burning gold where it is torn, dragged out behind as it flies. Instance:
// pose, how much of it is gone 0..1, metres it is dragged out, how hot its edges are.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
uniform float clock;
varying vec3 spot;
varying flat vec3 course;
varying flat vec4 run;
varying flat float lens;
vec4 frame(int i,int slot){return texelFetch(poses,ivec2(i%width,i/width+slot*rows),0);}
vec3 unfold(float w){
 uint bits=packHalf2x16(vec2(w,0.))&65535u;
 uint code=(bits&32767u)-1024u+(bits>>15u)*30720u;
 vec2 e=vec2(float(code/247u),float(code%247u))/123.-1.;
 vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
 float t=max(-n.z,0.);
 n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
void vertex(){
 int f=int(INSTANCE_CUSTOM.x);
 float t=fract(INSTANCE_CUSTOM.x);
 vec4 here=frame(VERTEX_ID,f),next=frame(VERTEX_ID,f+1);
 VERTEX=mix(here.xyz,next.xyz,t);
 NORMAL=normalize(mix(unfold(here.w),unfold(next.w),t));
 run=INSTANCE_CUSTOM;
 // He is modelled looking along x.
 lens=length(MODEL_MATRIX[0].xyz)/1.15;
 course=normalize(MODEL_MATRIX[0].xyz);
 vec3 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 // Some of it holds the shape, the rest hangs back in tongues.
 float loose=swell(at/lens*.36)*.5+.5;
 at+=-course*loose*loose*run.z+vec3(0.,loose*run.z*.12,0.);
 spot=at/lens;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at,1.)).xyz;
}
void fragment(){
 // It frays in threads along its flight.
 vec3 p=spot-course*dot(spot,course)*.9;
 float flow=swell(vec3(p.x*.5,p.y*.28-clock*2.6,p.z*.5));
 float fine=swell(p*1.3-vec3(0.,clock*4.,0.));
 float left=flow*.34+fine*.16+.5-(run.y*1.15-.08);
 if(left<=0.)discard;
 float graze=1.-min(abs(dot(normalize(NORMAL),VIEW)),1.);
 float edge=max(smoothstep(.8,1.,graze+flow*.05),ebb(.05,0.,left)*.4*smoothstep(.2,.6,run.y));
 ALBEDO=gold(edge*.85)*edge*run.w+vec3(.008,.005,.006);
}
