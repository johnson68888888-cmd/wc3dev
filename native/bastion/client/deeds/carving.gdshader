// The star seal in the ground: grooves with walls, a floor deep down and the light that stands in them, cut stroke by
// stroke. It breaks open to a hole with a torn rim, walls of earth and the night far below.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform float clock;
#include "res://deeds/heaven.gdshaderinc"
#include "res://deeds/star.gdshaderinc"
// Where, how big, which way; how much is cut, its light, the hole in it, how much is left.
uniform vec4 seat;
uniform vec4 life;
varying vec3 spot;
const vec3 VIOLET=vec3(.62,.32,1.9);
void vertex(){
 vec2 at=VERTEX.xz+round(seat.xy);
 spot=vec3(at.x,elevation(at)+.04,at.y);
 VERTEX=(VIEW_MATRIX*vec4(spot+normalize(CAMERA_POSITION_WORLD-spot)*.05,1.)).xyz;
}
vec2 own(vec2 w){
 float s=sin(seat.w),c=cos(seat.w);
 vec2 q=w-seat.xy;
 return vec2(q.x*c-q.y*s,q.x*s+q.y*c)/seat.z;
}
void fragment(){
 vec2 at=spot.xz;
 vec3 eye=spot-CAMERA_POSITION_WORLD;
 vec2 slant=eye.xz/max(abs(eye.y),.2);
 float chip=swell(vec3(at*3.1,1.))*.012+swell(vec3(at*9.,4.))*.005;
 float half_=.036*life.w;
 vec2 p=own(at);
 float top=strokes(p,life.x)+chip,deep=strokes(own(at+slant*.34),life.x)+chip;
 float cut=within(top,half_,.004),floor_=within(deep,half_,.006);
 float lip=within(top,half_+.018,.016)*(1.-cut);
 vec3 hot=mix(VIOLET,vec3(1.7,1.45,2.2),ebb(.014,0.,deep))*(swell(vec3(p*4.,clock*1.6))*.3+.8)*life.y*1.3;
 float halo=exp(max(top-half_,0.)*-30.)*(1.-cut)*.16;
 // Its walls are earth, lit from below by what stands on the floor.
 float stone=swell(vec3(at*7.,6.))*.03+.075;
 vec3 wall=vec3(stone,stone*.78,stone*.72)+VIOLET*.05;
 vec3 light=mix(wall,hot,floor_*(within(deep,half_*.55,.012)*.75+.25))*cut+VIOLET*halo*life.y;
 float cover=max(cut*.96,lip*.42)*smoothstep(0.,.06,life.w);
 float hole=within(length(p)+chip*5.,life.z,.006)*smoothstep(0.,.02,life.z);
 if(hole>0.){
  float abyss=within(length(own(at+slant*1.1))+chip*4.,life.z,.015);
  vec3 earth=mix(vec3(.045,.032,.05),vec3(.14,.1,.13),surge(vec3(at*3.,2.))*.5+.5)*(VIOLET*.5+.7);
  vec3 inside=mix(earth,heaven(p*3.,slant*.2)*.9+VIOLET*.1,abyss);
  light=mix(light,inside,hole);
  cover=mix(cover,.98,hole);
 }
 ALBEDO=light;
 ALPHA=cover;
}
