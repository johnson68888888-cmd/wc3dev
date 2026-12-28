// Narrow slanted jets, projected with their actual direction in world space.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled,blend_add;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
varying vec4 fx;
varying vec3 dye;
varying vec2 rise;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float id=VERTEX.z+.91*fx.z;
 float a=random2(vec2(id,.441));
 float b=random2(vec2(id,1.1));
 float c=random2(vec2(id,11.51));
 float d=random2(vec2(id,.87));
 float n=unit((fx.w-.23*d)/(.32+.46*b));
 float angle=TAU*a;
 float v=UV.x;
 float pulse=1.-square(1.-n);
 float u=v*pulse;
 float r=.27+.94*d;
 float h=.09+.91*c*c;
 vec3 p=vec3(sin(angle)*r,h,cos(angle)*r);
 vec4 at=MODELVIEW_MATRIX*vec4(p*u,1.);
 vec2 vel=(mat3(MODELVIEW_MATRIX)*p).xy;
 vec2 up=normalize(vec2(-vel.y,vel.x)+vec2(.0001));
 float scale_by=length(MODEL_MATRIX[0].xyz);
 float spread=.016+.084*pow(b,3.);
 float s=vl(vec2(id,u*1.66+fx.y));
 at.xy+=up*scale_by*((UV.y-.5)*spread*(1.-u*.77)+.042*u*(s-.5));
 POSITION=PROJECTION_MATRIX*at;
 dye=COLOR.rgb;
 rise=vec2(windowed(n,.14)*square(1.-n),id);
}
void fragment(){
 float v=UV.x;
 float w=abs(UV.y*2.-1.);
 float s=surf(vec2(v*2.69-fx.y*7.11,UV.y*4.16+rise.y));
 float line=pow(unit(1.-w),7.);
 float jet=pow(unit(1.-w),1.34)*smoothstep(.21,.78,s);
 ALBEDO=dye*(heat(fx.x)*jet+hot(fx.x)*line)*rise.x*(fx.x==2.?.81:2.21);
 ALPHA=windowed(v,.22)*(1.-.57*v);
}
