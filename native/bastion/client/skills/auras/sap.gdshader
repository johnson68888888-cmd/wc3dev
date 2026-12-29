// Luminous streams carry pollen up and inwards with a short delay between the dust and the sap.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/auras/matter.gdshaderinc"
varying vec4 flow;
varying vec3 tint;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z+.517));
 float b=random2(vec2(id,4.33+f.z));
 float c=random2(vec2(id,3.51));
 float age=fract(b+f.y*(.31+.29*c));
 float u=clamp(age*1.52-(1.-UV.x)*(.19+.37*a),.0,1.);
 float theta=TAU*a+u*(1.63+3.7*b)+f.y*.29;
 float lift=.57+.49*b;
 float len=.469+.434*c;
 float w=UV.y*2.-1.;
 vec3 d=radius_at(theta);
 vec3 p=d*len*(1.-.831*u+.21*sin(PI*u));
 p.y=lift*u+.041*(1.-u)*sin(u*11.+c);
 vec3 outwards=normalize(vec3(d.x,-.8*u,d.z));
 float width=(.031+.049*c)*windowed(UV.x,.19);
 VERTEX=p+w*outwards*width;
 tint=COLOR.rgb;
 flow=vec4(f.w*windowed(u,.13),c,b,age);
}

void fragment(){
 float y=abs(UV.y*2.-1.);
 float thread=exp(-y*18.)+.16*exp(-y*2.86);
 float bud=exp(-square((UV.x-.829)*27.)-y*y*11.);
 float soft=pow(unit(UV.x),1.41)*windowed(UV.x,.147);
 vec3 jade=mix(vec3(.094,1.14,.431),vec3(.539,1.43,.176),flow.y);
 ALBEDO=tint*(jade*thread*.92+vec3(1.92,1.57,.43)*bud*1.4);
 ALPHA=flow.x*soft*windowed(UV.y,.26);
}
