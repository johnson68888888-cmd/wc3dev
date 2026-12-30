// A hot core leads expanding propellant. Narrow peripheral jets cool faster and curl around the muzzle.
shader_type spatial;
render_mode cull_disabled,shadows_disabled,depth_draw_never,blend_add,unshaded,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 seed;
varying vec4 sample_at;
varying flat vec3 fire;
void vertex(){
 float j=VERTEX.z;
 vec4 shot=INSTANCE_CUSTOM;
 float t=shot.x;
 float a=random2(vec2(j,shot.y+13.41));
 float b=random2(vec2(j,4.13));
 float core=1.-step(.51,j);
 float open=1.-exp(-t*31.);
 float age=clamp(t*(4.71+b*1.743),0.,1.);
 float x=UV.x;
 float reach=mix(.193+.73*a,1.,core)*open;
 float turn=j*2.39996+x*.17+t*3.73;
 float curl=x*x*(.273+.794*b);
 float cone=(.331+.873*b)*x+.071*sin(11.3*x+6.71*b-t*16.);
 vec2 tip=vec2(cos(turn),sin(turn))*(cone+.34*curl)*(1.-core);
 vec4 eye=MODELVIEW_MATRIX*vec4(tip*open,x*reach,1.);
 vec2 ray=MODELVIEW_MATRIX[2].xy;
 vec2 normal=normalize(vec2(-ray.y,ray.x)+.00001);
 float size=length(MODEL_MATRIX[0].xyz);
 float breadth=.178+.417*b+core*.461+age*.34;
 float shape=.331+.77*sin(PI*pow(x,.516));
 eye.xy+=size*normal*(UV.y-.5)*breadth*shape;
 POSITION=PROJECTION_MATRIX*eye;
 sample_at=vec4(x,UV.y*2.-1.,age,t);
 seed=vec4(a,b,core,shot.z);
 fire=COLOR.rgb;
}
void fragment(){
 float x=sample_at.x;
 float y=sample_at.y;
 float t=sample_at.w;
 float age=sample_at.z;
 vec2 f=vec2(x*4.36-t*27.+seed.x*17.,y*1.337+seed.y*29.14);
 float n=surf(f)+.263*surf(f*2.65);
 float heat=(1.-y*y)*pow(1.-x,.416)*n;
 float haze=smoothstep(.042+.459*age,.754,heat);
 float core=smoothstep(.281,.971,heat)*seed.z;
 float rise=smoothstep(.0,.009,t);
 vec3 warm=mix(vec3(.697,.061,.013),fire,haze);
 vec3 light=mix(warm,vec3(3.17,2.61,1.847),core);
 float opacity=haze*(.416+.741*core)*(1.-smoothstep(.36,1.,age));
 ALBEDO=light*opacity*seed.w*rise;
 ALPHA=1.;
}
