// Cold falling out of the gate: torn curtains of light and snow round an axis, heaviest at the top, gone before the
// ground. The y axis of the basis runs upwards, the mesh hangs from it. Custom: age, life, seed, strength.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/frost/ink.gdshaderinc"
varying flat vec4 fx;
varying flat float id;
varying float face;
void vertex(){
 fx=INSTANCE_CUSTOM;
 id=VERTEX.z+fx.z;
 float a=random2(vec2(id,2.9))*TAU+(UV.y-.5)*1.5+UV.x*1.1-fx.x*1.6;
 float r=(.35+.65*random2(vec2(id,6.1)))*(1.35-.6*UV.x);
 VERTEX=vec3(cos(a)*r,-UV.x,sin(a)*r);
 vec3 w=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 vec3 o=(MODEL_MATRIX*vec4(0.,VERTEX.y,0.,1.)).xyz;
 face=abs(dot(normalize(w-o),normalize(CAMERA_POSITION_WORLD-w)));
}
void fragment(){
 float u=fx.x/fx.y;
 float fall=smoothstep(UV.x-.08,UV.x+.08,fx.x/.12)*pow(unit(1.-u),1.4);
 float veil=surf(vec2(UV.y*3.+id*2.,UV.x*2.4-fx.x*3.8));
 float snow=smoothstep(.71,.8,cloud(vec2(UV.y*37.+id*5.,UV.x*53.-fx.x*38.)));
 float k=windowed(UV.y,.32)*(1.-smoothstep(.55,1.,UV.x))*smoothstep(0.,.1,UV.x)*fall*pow(unit(face),1.5);
 ALBEDO=cold(.15+veil*.5)*k*(smoothstep(.36,.78,veil)*.42+snow*.7)*fx.w;
}
