// The edge heats at the bind. Streaks ride the flats, locked between the swordsman's hand and the point.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_add,shadows_disabled,depth_draw_never;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying float grain;
varying vec3 hue;
void vertex(){
 f=INSTANCE_CUSTOM;
 hue=COLOR.rgb;
 float a=random2(vec2(VERTEX.z,3.14));
 float u=UV.x;
 float angle=TAU*a+2.13*u+f.x*3.7;
 float lift=smoothstep(-.343,-.011,f.w);
 float pressure=sin(PI*u);
 float r=(.23+.171*a+.37*lift+f.y*.17)*pressure+(.17+.419*a)*(UV.y-.5);
 VERTEX=vec3(vec2(cos(angle),sin(angle))*r,u);
 grain=a;
}
void fragment(){
 float n=surf(vec2(UV.x*5.-6.17*f.x,UV.y*.57+16.*grain));
 float charge=smoothstep(-.37,-.019,f.w);
 ALBEDO=mix(hue,vec3(2.81,.71,.117),grain)*(.39+.82*n+f.y+.73*charge);
 ALPHA=windowed(UV.x,.28)*windowed(UV.y,.41)*f.z*(.391+.28*charge)*n;
}
