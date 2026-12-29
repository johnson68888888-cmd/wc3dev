// Airborne grit lit by a grazing backlight. The closest dust expands out of focus, conserving brightness.
shader_type spatial;
render_mode unshaded,blend_add,cull_disabled,shadows_disabled,depth_draw_never,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform float age;
uniform float glare;
uniform vec3 radiance;
varying vec4 dust;
void vertex(){
 float i=float(INSTANCE_ID);
 float a=random2(vec2(i,7.11));
 float b=random2(vec2(i,21.341));
 float c=random2(vec2(1.73,i));
 float d=random2(vec2(6.13,i));
 float theta=i*2.39996;
 vec2 radial=vec2(sin(theta),cos(theta));
 vec2 point=radial*(1.43+14.56*sqrt(a));
 float phase=d*TAU+age*(.19+b*.43);
 point+=vec2(.83*sin(phase),.41*cos(c*6.+phase*.79));
 float y=.234+7.38*c*c+.273*sin(phase+a*TAU);
 float j=vl(point*.19+vec2(c,y*.17)+vec2(age*.079,.0));
 vec3 pos=vec3(point.x,y,point.y);
 vec4 eye=VIEW_MATRIX*vec4(pos,1.);
 float z=-eye.z;
 float defocus=1.-smoothstep(.4,6.,z);
 float size=.005+.016*pow(d,4.);
 float blur=defocus*defocus*.047;
 eye.xy+=(UV-.5)*vec2(1.,1.093)*(size*2.+blur);
 POSITION=PROJECTION_MATRIX*eye;
 float energy=(.081+.584*pow(j,3.)+.62*pow(d,8.))*size/(size+blur);
 energy*=smoothstep(.9,3.7,z)*(1.-smoothstep(12.,26.,z))*(1.+.86*glare);
 dust=vec4(radiance*vec3(1.2,.967,.93),energy);
}
void fragment(){
 vec2 h=2.*UV-1.;
 float r=dot(h,h);
 ALBEDO=dust.rgb;
 ALPHA=unit(.59*exp(-r*7.)+.41*exp(-r*2.))*dust.w*(1.-smoothstep(.53,1.,r));
}
