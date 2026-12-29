// The escapement is burnished where the wheels mesh. Warm gold teeth stand out against the cold face.
shader_type spatial;
render_mode cull_disabled,blend_mix,unshaded,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 state;
varying vec3 colour;
varying vec3 spot;
void vertex(){
 state=INSTANCE_CUSTOM;
 colour=COLOR.rgb;
 spot=VERTEX;
}
void fragment(){
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 float l=abs(dot(n,normalize(vec3(.42,.53,.62))));
 float rim=pow(unit(1.-abs(dot(n,VIEW))),2.);
 float tooth=.5+.5*sin(atan(spot.x,spot.y+.00001)*37.);
 float rust=field(spot*8.27+4.17);
 float value=.107+.28*rust+.21*tooth+rim*.56+.38*pow(l,4.);
 vec3 gold=mix(vec3(.043,.019,.011),vec3(1.73,.826,.109),value*value);
 float hand=step(2.91,state.w);
 if(hand>.5)gold+=vec3(1.2,.793,.26)*(.571+rim+l*l*.41);
 if(state.w==2.)gold=mix(vec3(.016,.172,.24),vec3(.176,1.62,1.69),rim+.118*l);
 ALBEDO=gold*colour;
 ALPHA=state.y*(.81+.19*hand);
}
