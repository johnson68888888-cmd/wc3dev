// A clot of thrown water: never a ball, its skin is drawn into folds and its rim goes to spray.
shader_type spatial;
render_mode blend_mix,cull_back,depth_draw_never,shadows_disabled;
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/brine.gdshaderinc"
varying vec3 rest;
varying vec3 spot;
varying vec3 out_;
varying flat float hot;
varying flat float own;
// Blood in it: what the scarlet mother lays.
varying flat float gore;
void vertex(){
 own=fract(INSTANCE_CUSTOM.x*37.+float(INSTANCE_ID)*.618)*40.;
 float lump=swell(VERTEX*vec3(4.2,2.6,4.2)+own);
 VERTEX*=1.+lump*.75;
 rest=VERTEX;
 spot=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 out_=normalize(MODEL_NORMAL_MATRIX*NORMAL);
 hot=INSTANCE_CUSTOM.x;
 gore=INSTANCE_CUSTOM.y;
}
void fragment(){
 float flow=swell(rest*vec3(5.,2.4,5.)+own);
 float fine=swell(rest*vec3(13.,6.,13.)-own);
 vec3 eye=normalize(CAMERA_POSITION_WORLD-spot);
 vec3 n=normalize(out_+vec3(flow,fine,-flow)*.7);
 float face=clamp(dot(normalize(out_),eye),0.,1.);
 float foam=smoothstep(.2,.8,flow*.7+fine*.5+(1.-hot)*.75+.1);
 // The rim is torn, so that no gob shows an outline.
 float cover=smoothstep(.05,.5,face+flow*.35+fine*.3);
 vec3 v=normalize(mat3(VIEW_MATRIX)*n);
 foam*=1.-gore*.7;
 vec3 dye=mix(vec3(1.),vec3(.75,.07,.09),gore);
 ALBEDO=FOAM*foam*dye;
 NORMAL=v;
 ROUGHNESS=mix(.08,.8,foam);
 SPECULAR=.4;
 EMISSION=through(SCREEN_UV,v,VIEW,-VERTEX.z,.8,foam)*dye+vec3(.045,.003,.006)*gore*face+FOAM*foam*.05*dim(.2);
 ALPHA=cover*mix(.92,.75,foam);
}
