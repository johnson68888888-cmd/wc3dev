// The shadow the black sun throws, with two lanes of light left through it.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
// x, z, radius, darkness; the way she looks, how bright the lanes are, calm to the last moment, seconds.
uniform vec4 at_;
uniform vec4 mood;
varying vec3 spot;
void vertex(){
 vec2 at=VERTEX.xz+round(at_.xy);
 spot=vec3(at.x,elevation(at)+.04,at.y);
 VERTEX=(VIEW_MATRIX*vec4(spot+normalize(CAMERA_POSITION_WORLD-spot)*.06,1.)).xyz;
}
void fragment(){
 vec2 p=spot.xz,q=p-at_.xy;
 float d=length(q)/max(at_.z,.01);
 float c=cos(mood.x),s=sin(mood.x);
 float rim=d+swell(vec3(p*.55,mood.w*.5))*.018;
 float inside=ebb(1.,.985,rim);
 // The lanes: whole where a blow spares you, light running along their edges.
 float off=abs(abs(q.x*c-q.y*s)-8.)-1.7;
 float lane=ebb(.06,-.12,off);
 // The edge of a lane is a corona's: it licks a little, bright here and faint there.
 float lick=swell(vec3(p*.9,mood.w*.7))*.16+swell(vec3(p*3.1,mood.w*1.6))*.05;
 float outline=ebb(.05,0.,abs(off+lick))+ebb(.5,0.,abs(off+lick))*.14;
 float curb=(outline)*(smoothstep(-.5,.5,swell(vec3(p*.5,mood.w*.6)))*.8+.35)*inside;
 // Sunlight through a slit is many thin shafts side by side, with dust going by in it.
 float across=abs(q.x*c-q.y*s);
 float beams=pow(swell(vec3(across*3.3,mood.w*.22,1.))*.5+.5,2.);
 float shafts=beams*(swell(vec3(q.x*s+q.y*c-mood.w*1.4,across*1.3,4.))*.35+.75);
 float run=sin((q.x*s+q.y*c)*.9-mood.w*5.)*.5+.5;
 float smoke=surge(vec3(p*.42,mood.w*.35))*.5+.5;
 float dark=inside*(1.-lane)*at_.w*(smoke*.22+.7);
 // Beyond the rim it only grows dim, less and less.
 float dim=(1.-inside)*ebb(2.5,1.,d)*at_.w*mood.z*.62;
 float ember=smoothstep(.62,.9,smoke)*mood.z*.5;
 float brim=ebb(.012,0.,abs(rim-.99))+ebb(.06,0.,abs(rim-.975))*.16;
 vec3 light=vec3(1.7,.98,.34)*brim*(mood.z*.8+.5)+vec3(1.3,.42,.06)*ember*inside*(1.-lane)
  +vec3(1.25,1.05,.66)*(curb*(run*.7+.5)+lane*inside*shafts*.2)*mood.y;
 ALBEDO=light*smoothstep(0.,.7,at_.w);
 ALPHA=clamp(dark+dim,0.,1.);
}
