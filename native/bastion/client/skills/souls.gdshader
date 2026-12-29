// Thin curls run along the rim and reach into the air on the near side of the membrane.
shader_type spatial;
render_mode blend_add,cull_disabled,depth_draw_never,shadows_disabled,unshaded;
#include "res://skills/fibre.gdshaderinc"
varying vec4 f;
varying vec3 dye;
varying flat vec2 seed;
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,4.73));
 float u=UV.x;
 float th=id*2.4+u*(1.37+3.73*b)+f.x*(.93+1.23*a);
 float width=(.008+.046*a*a)*(UV.y-.5);
 float n=vl(vec2(a*41.,u*3.4-f.x*.61));
 float r=.328+u*(.059+.212*a)+width+.079*(n-.5);
 float z=.03+.071*a+b*b*u*.43;
 VERTEX=vec3(cos(th)*r,sin(th)*r,z);
 seed=vec2(a,b);
}
void fragment(){
 float n=cloud(vec2(seed.x*41.+UV.y*.13,UV.x*9.66-f.x*3.37));
 ALBEDO=mix(vec3(.019,1.366,.743),vec3(.472,2.416,2.371),n)*dye;
 float light=windowed(UV.x,.284)*pow(unit(1.-abs(UV.y*2.-1.)),2.);
 ALPHA=light*f.w*(.19+.68*seed.y)*smoothstep(.31,.66,n);
}
