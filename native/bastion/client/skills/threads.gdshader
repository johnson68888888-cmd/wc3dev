// Ropes of spray leaving the vortex, its lip, the foot and the trident.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/flow.gdshaderinc"
varying float energy;
varying float random;
varying vec3 dye;
varying float time_at;
void vertex(){
 float id=VERTEX.z+INSTANCE_CUSTOM.z*.51;
 float pick=random2(vec2(id,1.2));
 float salt=random2(vec2(id,7.8));
 float v=UV.x;
 float t=INSTANCE_CUSTOM.y;
 float layer=INSTANCE_CUSTOM.x;
 time_at=t;
 dye=COLOR.rgb;
 random=pick;
 float a=TAU*salt;
 float w=.002+.011*pow(pick,3.);
 vec3 q;
 if(layer>2.5){
  q=jet(id,v,t,a);
  w*=.79;
 }else{
  q=eddy(a,v,t,id,layer);
 }
 float flicker=.6+.4*sin(id*3.+t*17.);
 float life=layer<.5?windowed(fract(id*.3782+t*.47),.24):1.;
 float facing=dot(normalize(vec3(q.x,0.,q.z)),normalize(CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz));
 float strength=layer>2.5?1.:.64*mix(.056,1.,smoothstep(-.31,.4,facing));
 energy=INSTANCE_CUSTOM.w*flicker*life*strength;
 vec3 up=INV_VIEW_MATRIX[1].xyz;
 if(layer>2.5)up=normalize(mix(up,INV_VIEW_MATRIX[0].xyz,.21));
 vec4 pos=MODEL_MATRIX*vec4(q,1.);
 pos.xyz+=up*(UV.y-.5)*w*length(MODEL_MATRIX[0].xyz)*windowed(v,.29);
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*pos;
}
void fragment(){
 float x=UV.x;
 float y=abs(UV.y*2.-1.);
 float water=surf(vec2(x*5.-time_at*3.,UV.y*1.43+random*151.));
 float streak=cloud(vec2(x*16.+time_at,random*84.));
 float glint=smoothstep(.64,.79,water*.54+streak*.46+.067*(1.-y));
 vec3 col=vec3(.23,.48,.66)+vec3(.79,.91,1.)*(.37*water+glint*1.92+pow(y,5.)*.69);
 ALBEDO=col*dye;
 ALPHA=energy*windowed(x,.18)*(1.-smoothstep(.55,.98,y))*smoothstep(.22,.58,water+streak*.19-y*.14);
}
