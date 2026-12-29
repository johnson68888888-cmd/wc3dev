// Hairline arcs run along a fixed chord. Only loose strands stray from the course of the leading spark.
shader_type spatial;
render_mode unshaded,blend_add,depth_draw_never,cull_disabled,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying flat vec3 seed;
varying float phase;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 float id=VERTEX.z;
 float a=random2(vec2(id,1.277));
 float b=random2(vec2(id,3.451));
 float c=random2(vec2(id,7.173));
 float along=clamp(fx.x-UV.x*fx.w,0.,1.);
 float centre=1.-step(.5,id);
 float wave=sin(PI*along);
 float angle=TAU*a+along*(6.74+b*5.77)-fx.y*(2.2+5.*c);
 float curl=(.043+b*b*.36)*wave*(1.-centre);
 vec2 drift=vec2(cos(angle),sin(angle))*curl;
 drift+=vec2(sin(along*19.+id*7.+fx.y*4.),cos(31.*along+id))*.012*wave*(1.-centre);
 vec3 at=(MODEL_MATRIX*vec4(drift,along,1.)).xyz;
 at.y+=4.*along*(1.-along)*fx.z;
 vec4 eye=VIEW_MATRIX*vec4(at,1.);
 vec3 path=MODEL_MATRIX[2].xyz+vec3(0.,(4.-8.*along)*fx.z,0.);
 vec2 tangent=(VIEW_MATRIX*vec4(path,0.)).xy;
 vec2 side=normalize(vec2(-tangent.y,tangent.x)+.00001);
 float width=mix(.006+.018*a*a,.143,centre)*length(MODEL_MATRIX[0].xyz);
 eye.xy+=side*(UV.y-.5)*width*(1.1-UV.x*.7);
 POSITION=PROJECTION_MATRIX*eye;
 seed=vec3(b,c,centre);
 phase=along;
}
void fragment(){
 float edge=abs(UV.y*2.-1.);
 float head=1.-smoothstep(.0,.211,UV.x);
 float body=pow(unit(1.-edge),mix(1.4,5.5,seed.z));
 float n=cloud(vec2(phase*5.17-fx.y*4.3,seed.y*73.1));
 float k=windowed(phase,.047)*(1.-smoothstep(.21,1.,UV.x));
 ALBEDO=mix(dye,dye*1.1+vec3(1.4,1.,.64),seed.z*.47+head*.35)*(.34+2.1*n+head);
 ALPHA=body*k*(.37+.68*seed.x+.94*seed.z);
}
