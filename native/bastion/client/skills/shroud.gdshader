// Windblown strands of dark vapour cross the lunar disc. The upper folds take light from the crescent.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying flat vec4 data;
varying flat vec3 stain;
varying flat vec4 seed;
void vertex(){
 data=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,9.46+data.z));
 float b=random2(vec2(id,7.139));
 float c=random2(vec2(id,4.72));
 float d=random2(vec2(id,96.41));
 float x=(a-.5)*2.81+.23*sin(.937*data.x+6.9*c);
 float y=-.781+.536*b+.27*abs(x)+.057*sin(.783*data.x+id*14.62);
 float r=length(MODEL_MATRIX[0].xyz);
 vec3 p=vec3(x,y,.094+.31*c);
 vec4 eye=MODELVIEW_MATRIX*vec4(p,1.);
 eye.xy+=VERTEX.xy*vec2(.74+.97*d,.123+.491*c)*r;
 POSITION=PROJECTION_MATRIX*eye;
 float behind=dot(normalize(MODEL_MATRIX[2].xyz),INV_VIEW_MATRIX[2].xyz);
 seed=vec4(b,c,d,(.31+.69*smoothstep(-.94,-.03,behind))*(1.-smoothstep(.091,1.57,abs(x))));
 stain=COLOR.rgb;
}
void fragment(){
 vec2 p=UV*2.-1.;
 float d=dot(p,p);
 if(d>.98)discard;
 vec2 where=vec2(p.x*3.61-data.x*.572,p.y*1.33)+seed.yz*57.;
 float n=surf(where);
 float wave=cloud(where*vec2(3.81,4.27)+n*1.71+vec2(.0,.7*data.x));
 float v=unit((n*.87+.21*wave-.47)*2.71+.363-d);
 float rim=pow(unit(.837-.81*p.y),2.)*seed.x*pow(unit(1.-abs(v-.39)),3.);
 vec3 vapor=mix(vec3(.002,.001,.004),vec3(.041,.011,.023),n);
 vec3 glow=vec3(.716,.037,.031)*(.241+.371*data.w)*(.17+rim*1.17)*seed.w;
 ALBEDO=stain*(vapor+glow);
 ALPHA=unit(v*1.47)*unit(1.-d)*data.y*seed.w*.749;
}
