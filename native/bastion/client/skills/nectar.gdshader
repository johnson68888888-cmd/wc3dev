// A stain of green-gold reflected light spreads over the soil with the first roots, then recedes.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec4 fx;
varying vec2 ground;
varying vec3 dye;
void vertex(){
 dye=COLOR.rgb;
 fx=INSTANCE_CUSTOM;
 ground=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(ground)-MODEL_MATRIX[3].y+.034;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float r=length(p);
 float t=fx.y;
 float n=surf(ground*3.74+fx.z);
 float rock=cloud(ground*19.91);
 vec2 dir=normalize(p+.00001);
 float u=cloud(dir*3.47+vec2(.41,.92)*r*1.94-t*.19+n*.74);
 float spread=fx.x>.5?smoothstep(.0,.24,t):smoothstep(-.53,.81,t);
 float width=unit(spread-r+.16*(n-.42));
 float leaf=pow(unit(1.-abs(u-.54)*6.31),2.);
 float tip=exp(-abs(r-.68*spread)*7.);
 vec3 colour=mix(vec3(.021,.49,.314),vec3(.69,1.27,.15),rock*rock+.17*u);
 ALBEDO=dye*colour*(.12+.41*leaf+.76*tip*leaf)*(.08+n+.22*rock);
 ALPHA=smoothstep(.0,.371,width)*fx.w*(1.-smoothstep(.6,1.,r));
}
