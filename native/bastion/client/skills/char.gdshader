// Charcoal rises from the fallen body, is pulled by the wingbeats and showers back down on the field.
shader_type spatial;
render_mode fog_disabled,cull_disabled,unshaded,blend_add,depth_draw_never,shadows_disabled;
#include "res://skills/furnace.gdshaderinc"
varying vec3 hot;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.z;
 float a=random2(vec2(j,1.7));
 float b=random2(vec2(j,2.4));
 float c=random2(vec2(j,4.3));
 float v=fract(f.x*(.32+.17*a)+c);
 float phi=TAU*a+v*(2.+3.*b);
 float w=1.-smoothstep(.0,.73,f.y);
 float fly=smoothstep(-.3,.81,f.x);
 float d=(.037+1.078*b*v+.142*sin(v*6.3+c))*(.64+.71*fly)+.37*(1.-w);
 float h=.071+(.17+1.12*fly)*mix(1.-v,v,w);
 vec3 p=vec3(cos(phi)*d,h*(.61+.48*b),sin(phi)*d);
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 dir=vec2(sin(phi),cos(phi));
 float size=.024+.074*pow(a,6.);
 at.xy+=size*(dir*VERTEX.x*.61+vec2(-dir.y,dir.x)*VERTEX.y*(1.26+2.11*b));
 POSITION=PROJECTION_MATRIX*at;
 hot=COLOR.rgb*coals(.49+.53*b)*f.w*windowed(v,.241);
}
void fragment(){
 ALBEDO=hot;
 ALPHA=1.-smoothstep(.12,.51,length(UV-.5));
}
