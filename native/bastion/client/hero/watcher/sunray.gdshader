// A shaft of sunlight. The strip turns about its own axis towards the eye and thins out softly on both sides and upwards.
// fx: strength, age, seed, how much of it has come down.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D depth_map:hint_depth_texture,filter_nearest,repeat_disable;
varying flat vec4 fx;
varying flat vec3 dye;
varying flat float wide;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec3 root=MODEL_MATRIX[3].xyz;
 vec3 axis=MODEL_MATRIX[1].xyz;
 wide=length(MODEL_MATRIX[0].xyz);
 vec3 at=root+axis*UV.x;
 vec3 side=normalize(cross(axis,CAMERA_POSITION_WORLD-at));
 at+=side*(UV.y*2.-1.)*wide*(1.+.16*UV.x);
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at,1.)).xyz;
}
void fragment(){
 float v=UV.x;
 float x=UV.y*2.-1.;
 float n=surf(vec2(x*1.9+fx.z,v*.35+fx.y*.13));
 float m=surf(vec2(x*5.3-fx.z,v*.8-fx.y*.21));
 float body=exp(-x*x*4.6)*(1.-x*x);
 float rays=.35+1.5*smoothstep(.34,.72,n*.6+m*.4);
 float reach=smoothstep(0.,.12,v-(1.-fx.w));
 vec4 solid=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,texture(depth_map,SCREEN_UV).r,1.);
 float touch=smoothstep(0.,.9,(VERTEX.z-solid.z/solid.w)/max(.3,wide));
 float fall=(1.-smoothstep(.45,1.,v))*(.7+.3*smoothstep(0.,.1,v));
 ALBEDO=dye*body*rays*reach*fall*fx.x*mix(.4,1.,touch);
 ALPHA=1.;
}
