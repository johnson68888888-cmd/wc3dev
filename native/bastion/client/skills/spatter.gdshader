// Wet ink separates into a ragged dark bead and loose chips of gold. Each leaves the brush in world space.
shader_type spatial;
render_mode blend_mix,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/run.gdshaderinc"
varying vec3 dye;
varying vec2 params;
varying float wetness;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*.19;
 float a=random2(vec2(id,12.33));
 float b=random2(vec2(id,37.45));
 float c=random2(vec2(id,4.71));
 float d=random2(vec2(id,11.26));
 float e=random2(vec2(id,2.38));
 float u=fract(fx.y/(.54+.415*b)+a);
 float then=fx.y-u*(.54+.415*b);
 float strip=floor(e*6.);
 vec3 p=position_at(then,fx.w,MODEL_MATRIX)+wake(strip,then,u);
 vec3 speed=vec3(.24+1.14*d,(c-.49)*2.69,(a-.49)*1.91);
 p+=u*(speed-vec3(.0,.81*u,.0));
 p.y+=.29*(b-.5);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 float size=length(MODEL_MATRIX[0].xyz)*(.018+.063*pow(b,4.));
 vec2 dir=normalize(mat3(MODELVIEW_MATRIX)[0].xy+.17*(speed.xy-vec2(0.,1.61*u))+.0001);
 at.xy+=size*(dir*VERTEX.x*(1.+1.87*c)+vec2(-dir.y,dir.x)*VERTEX.y);
 POSITION=PROJECTION_MATRIX*at;
 float gold=step(.819,d);
 wetness=COLOR.a;
 dye=COLOR.rgb*mix(vec3(.00033,.00021,.00014),vec3(1.19,1.014,.758),gold);
 if(e<.156)dye=COLOR.rgb*vec3(.642,.017,.009);
 params=vec2(id,active_at(then)*windowed(u,.21)*smoothstep(.0,.079,p.y));
}
void fragment(){
 vec2 p=UV*2.-1.;
 float grit=cloud(p*2.13+params.x);
 float fringe=cloud(p*4.77-params.x);
 float rim=length(p)+.91*(grit-.5)+.41*(fringe-.5);
 ALBEDO=dye*(.32+.93*fringe);
 ALPHA=wetness*params.y*(1.-smoothstep(.38,.76,rim));
}
