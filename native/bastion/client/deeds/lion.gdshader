// The lion of the fourth card. It is made of starlight when it comes and when it goes, and steps out of a card through
// the card's own face. Its poses are baked as those of every fighter are (experiments/godot-siege/game/actor.gdshader).
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map:filter_linear_mipmap_anisotropic;
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
uniform float pose;
uniform float gone;
uniform float grain;
// What lies behind this plane is still in the card.
uniform vec4 front;
varying vec3 spot;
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
 int f=int(pose);
 float t=fract(pose);
 vec4 a=frame(VERTEX_ID,f),b=t>.001?frame(VERTEX_ID,f+1):a;
 VERTEX=mix(a.xyz,b.xyz,t);
 NORMAL=normalize(mix(unfold(a.w),unfold(b.w),t));
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
}
void fragment(){
 vec3 cell=spot*grain;
 float left=swell(cell)*.34+swell(cell*3.3)*.16+.5-gone*1.12+.06;
 float out_=dot(spot,front.xyz)-front.w;
 if(left<0.||out_<0.)discard;
 vec3 ink=texture(paint,UV).rgb;
 // The night of its coat is deep, not bright: only mane and marks are pale.
 ALBEDO=mix(ink*.42,ink,smoothstep(.35,.75,ink.r));
 ROUGHNESS=.78;
 METALLIC=0.;
 float graze=1.-min(abs(dot(NORMAL,VIEW)),1.);
 float seam=ebb(.12,0.,left)*smoothstep(0.,.05,gone)+min(exp(out_*grain*-3.),1.)*.9;
 float stone=smoothstep(.14,.4,ink.b-ink.r*.92)*smoothstep(.25,.6,max(ink.b,ink.g));
 EMISSION=ink*stone*(.16+1.4*gone)*(dusk*.9+.6)+vec3(.5,.4,1.3)*pow(graze,3.)*.34+vec3(1.3,1.05,2.3)*seam;
}
