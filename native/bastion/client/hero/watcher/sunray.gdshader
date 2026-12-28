// Sun through a gap in the clouds: a broad soft beam with no edge, cloudy along its length, gone before it meets the ground.
// fx: strength, age, seed, how much of it has come down.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D depth_map:hint_depth_texture,filter_nearest,repeat_disable;
varying flat vec4 fx;
varying flat vec3 dye;
varying flat float wide;
varying vec3 world;
void vertex(){
 fx=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 vec3 axis=MODEL_MATRIX[1].xyz;
 wide=length(MODEL_MATRIX[0].xyz);
 vec3 at=MODEL_MATRIX[3].xyz+axis*UV.x;
 vec3 side=normalize(cross(axis,CAMERA_POSITION_WORLD-at));
 at+=side*(UV.y*2.-1.)*wide*(1.+.3*UV.x);
 world=at;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at,1.)).xyz;
}
void fragment(){
 float v=UV.x;
 float x=UV.y*2.-1.;
 // It leans to one side and wavers, so two beams never look alike.
 x+=.3*(broad(vec2(v*5.+fx.z*3.1,fx.y*.9))-.5);
 float body=square(unit(1.-x*x))*exp(-x*x*1.8);
 float veil=.62+.75*smoothstep(.3,.7,broad(vec2(x*2.1+fx.z*1.7,v*7.-fx.y*.8)));
 float down=smoothstep(0.,.3,v-(1.-fx.w));
 vec4 solid=INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,texture(depth_map,SCREEN_UV).r,1.);
 float touch=smoothstep(0.,1.6,VERTEX.z-solid.z/solid.w);
 float fall=square(1.-smoothstep(.2,1.,v))*smoothstep(0.,.2,v);
 float grain=(fract(52.9829*fract(dot(FRAGCOORD.xy,vec2(.06711,.00584))))-.5)*.004;
 ALBEDO=max(vec3(0.),dye*body*veil*down*fall*fx.x*touch+grain*body*fx.x);
 ALPHA=1.;
}
