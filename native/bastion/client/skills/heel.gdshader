// Momentum throws droplets back from the foot. The largest ones fall and rebound once.
shader_type spatial;
render_mode blend_add,depth_draw_never,cull_disabled,unshaded,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 dye;
varying float intensity;
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+fx.z*17.4;
 float a=random2(vec2(id,.17));
 float b=random2(vec2(id,1.62));
 float c=random2(vec2(id,9.77));
 float d=random2(vec2(id,6.12));
 float t=max(.0,fx.y-.033*c);
 float scale_by=length(MODEL_MATRIX[1].xyz);
 float phi=a*TAU;
 float lift=(.789+2.16*c*c+.41*b)*sqrt(fx.w);
 float hit=lift/6.33;
 float bounce=max(.0,t-hit);
 float flight=min(hit,t);
 vec3 side=vec3(sin(phi),.0,cos(phi));
 vec3 drift=(side*(.441+1.06*b)-vec3(.763+.33*d,.0,.0))*fx.w;
 vec3 p=side*.071+drift*(flight+.32*bounce);
 vec2 loc=(MODEL_MATRIX*vec4(p,1.)).xz;
 float ground=(terrain_at(loc)-MODEL_MATRIX[3].y)/scale_by;
 p.y=ground+.018+flight*(lift-6.33*flight)+max(.0,bounce*(lift*.311-6.33*bounce));
 vec3 speed=drift*(t>hit?.32:1.);
 speed.y=t>hit?lift*.311-12.66*bounce:lift-12.66*t;
 vec4 pos=MODELVIEW_MATRIX*vec4(p,1.);
 vec2 vel=(MODELVIEW_MATRIX*vec4(speed,.0)).xy;
 vec2 along=vel/max(length(vel),.001);
 float w=(.0076+.019*b*b*b)*scale_by;
 pos.xy+=along*VERTEX.x*(w+.0091*length(vel))+vec2(-along.y,along.x)*w*VERTEX.y;
 POSITION=PROJECTION_MATRIX*pos;
 float age=unit(t/(hit*1.311));
 float k=windowed(age,.169)*(1.-.527*age);
 vec3 blue=mix(vec3(.019,.34,1.03),vec3(.41,1.64,2.76),d);
 vec3 colour=fx.x>.5?mix(vec3(2.31,.018,.009),vec3(2.44,1.12,.237),smoothstep(.744,.972,d)):blue;
 intensity=k*(.689+.86*d);
 dye=COLOR.rgb*colour;
}
void fragment(){
 ALBEDO=dye*intensity;
 ALPHA=1.-smoothstep(.0,1.,length(UV*2.-1.));
}
