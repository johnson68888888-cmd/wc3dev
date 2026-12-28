// A round gob of water, clear where it is thick and white where it breaks.
shader_type spatial;
render_mode blend_mix,cull_back,depth_draw_never,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
const vec3 CLEAR=vec3(.04,.16,.17);
const vec3 FOAM=vec3(.62,.68,.68);
varying vec3 rest;
varying vec3 spot;
varying vec3 out_;
varying flat float hot;
void vertex(){
 rest=VERTEX;
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 out_=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 hot=INSTANCE_CUSTOM.x;
}
void fragment(){
 float flow=swell(rest*2.6+spot*.7);
 float fine=swell(rest*7.+hot*7.);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-spot);
 vec3 n=normalize(out_+vec3(flow,fine,-flow)*.12);
 float rim=1.-clamp(dot(n,eye),0.,1.);
 float foam=smoothstep(.35,.95,flow*.25+fine*.2+(1.-hot)*.85);
 ALBEDO=mix(CLEAR,FOAM,foam);
 NORMAL=normalize(mat3(VIEW_MATRIX)*n);
 ROUGHNESS=mix(.05,.7,foam);
 METALLIC=0.;
 float r=rim*.8;
 EMISSION=(vec3(.16,.22,.25)*r*r*r+CLEAR*(1.-foam)*.19)*dim(.22);
 ALPHA=min(rim*rim*.3+.36+foam*.3,.9);
}
