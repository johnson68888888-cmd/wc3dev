// Thin pillars of scattered sunlight lift from the moving edges of the shields.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_add,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/auras/amber.gdshaderinc"
varying vec3 colour;
varying vec2 light;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float i=VERTEX.z;
 float a=random2(vec2(i+f.z,.37));
 float b=random2(vec2(i+f.z,4.71));
 float c=random2(vec2(i+f.z,3.14));
 float cycle=fract(a+f.y*(.34+.36*b));
 float t=UV.x;
 vec3 state;
 vec2 crest;
 float x=.019+.962*a;
 vec3 spot=amber(f,mod(i,4.),vec2(.476+.451*b,x),MODEL_MATRIX,crest,state);
 float bottom=(terrain_at((MODEL_MATRIX*vec4(spot,1.)).xz)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 vec3 xyz=spot+radius_at(state.x)*(.033+.13*b*b)*(1.-t);
 xyz.y=mix(bottom+.016,spot.y,t);
 vec4 view=MODELVIEW_MATRIX*vec4(xyz,1.);
 view.x+=(UV.y-.5)*(.014+.121*c*c)*length(MODEL_MATRIX[0].xyz)*(1.23-.514*t);
 POSITION=PROJECTION_MATRIX*view;
 float fade=amber_front(state.x,CAMERA_POSITION_WORLD-MODEL_MATRIX[3].xyz);
 light=vec2(fade*windowed(cycle,.29)*f.w,c);
 colour=COLOR.rgb*mix(vec3(2.1,.81,.12),vec3(1.24,.81,.34),b);
}
void fragment(){
 float d=abs(UV.y*2.-1.);
 float s=(.519+.441*cos(UV.x*6.28))*windowed(UV.x,.103);
 float dust=cloud(vec2(UV.x,UV.y*3.4)+light.y*57.);
 ALBEDO=colour*(.491*exp(-d*41.)+.139*exp(-d*3.67)+.031*dust);
 ALPHA=light.x*s*windowed(UV.y,.34)*smoothstep(.0,.066,UV.x);
}
