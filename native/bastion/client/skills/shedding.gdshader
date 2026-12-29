// Thin curling fins peel off a wet shaft and stretch behind it. Gravity acts in world space.
shader_type spatial;
render_mode unshaded,blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D sky:hint_screen_texture,filter_linear,repeat_disable;
varying vec4 fx;
varying vec3 dye;
varying vec3 pos;
varying vec3 flow_at;
varying vec3 normal_at;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float f=fx.x;
 float t=fx.y;
 float id=VERTEX.z+fx.z;
 float a=random2(vec2(id,1.19));
 float b=random2(vec2(id,2.63));
 float c=random2(vec2(id,4.34));
 float u=UV.x;
 float w=2.*UV.y-1.;
 float angle=a*TAU-u*(2.3+3.54*b)+t*4.73;
 vec2 axis=vec2(sin(angle),cos(angle));
 vec2 tangent=vec2(-axis.y,axis.x);
 float slip=.5+.5*sin(9.*u+16.*c+t*11.41);
 float q=broad(vec2(3.27*u-t*3.11,1.83*w+id*7.1))-.5;
 float curl=sin(PI*min(1.,u*(.86+.34*b)));
 float s=(.012+.039*b+.058*f)*sqrt(max(0.,curl))*(1.+.51*q);
 float stretch=.029*smoothstep(-.461,-.363,t)*(1.-smoothstep(-.273,-.153,t));
 float radius=.016+.083*u+((.076+.115*c)*f+stretch)*curl;
 vec2 point=axis*(radius*(.23+.67*b+.36*slip)+.085*q)+tangent*s*w;
 float release=max(.0,t);
 float lengthwise=.53-.77*a-u*(.27+.146*c+f*(.27+.388*c))-.074*q;
 lengthwise-=.13*u*w+release*1.47;
 vec3 gravity=normalize(inverse(mat3(MODEL_MATRIX))*vec3(.0,-1.,.0));
 VERTEX=vec3(point.x,lengthwise,point.y)+gravity*(.106*u*u+.57*release+1.28*release*release);
 vec3 local=vec3(axis.x,.14*sin(u*11.+c+4.*w),axis.y);
 normal_at=normalize(MODEL_NORMAL_MATRIX*local);
 pos=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 flow_at=vec3(4.21*u-t*4.71,w*1.38+3.1*id,c);
 dye=COLOR.rgb;
}
void fragment(){
 vec2 p=flow_at.xy;
 float n=surf(p*.76);
 float d=surf(p*2.16+1.48*n);
 float e=cloud(p*5.71+d*1.38);
 float w=abs(2.*UV.y-1.);
 float b=.41*n+.31*d+.28*e-.193*w*w-.26*UV.x*UV.x;
 float rim=pow(unit(1.-abs(b-.37)*13.),2.);
 float broken=smoothstep(.317,.439,b);
 vec3 normal=normalize(normal_at+vec3(d-.5,.46*(n-.5),.42*(e-.5)));
 vec3 eye=normalize(CAMERA_POSITION_WORLD-pos);
 vec3 env=reflect(-eye,normal);
 float spec=pow(unit(1.-abs(env.y-.49)),11.);
 float edge=pow(unit(rim_light(eye,normal)),2.);
 vec3 back=texture(sky,SCREEN_UV+.022*(mat3(VIEW_MATRIX)*normal).xy).rgb;
 vec3 colour=vec3(.31,.54,.73)*(.081+.29*d+.41*edge+.84*spec+.72*rim);
 ALBEDO=dye*(colour+vec3(.58,.69,.79)*back);
 float life=windowed(UV.x,.162)*windowed(UV.y,.15);
 ALPHA=fx.w*broken*life*(.302+.274*fx.x)*(.36+.41*rim+.21*edge+.19*spec);
}
