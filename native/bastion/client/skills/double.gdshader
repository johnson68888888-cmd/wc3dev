// Carved silver reflections with eroding edges. Weapon and body always sample the same two poses.
shader_type spatial;
render_mode cull_disabled,unshaded,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap;
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int width;
uniform int rows;
uniform int last;
uniform bool curved=false;
varying vec4 f;
varying vec3 dye;
varying vec3 local;
vec3 lookup(int id,int pose){
 return texelFetch(poses,ivec2(id%width,rows*min(last,pose)+id/width),0).xyz;
}
void vertex(){
 f=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 int i=int(f.x);
 vec3 b=lookup(VERTEX_ID,i);
 vec3 c=lookup(VERTEX_ID,i+1);
 float t=fract(f.x);
 local=mix(b,c,t);
 if(curved&&f.w<.5){
  vec3 a=lookup(VERTEX_ID,max(i-1,0));
  vec3 e=lookup(VERTEX_ID,i+2);
  local=b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-e+t*(3.*(b-c)+e-a)));
 }
 VERTEX=local;
}
void fragment(){
 vec3 norm=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 float rim=unit(1.-abs(dot(norm,VIEW)));
 vec3 paint_tone=texture(paint,UV).rgb;
 float light=dot(paint_tone,vec3(.31,.57,.12));
 float n=field(local*4.71-vec3(.0,f.y*2.6,.0));
 float s=n+.076*sin(local.y*19.1+f.y*7.2)+.64*f.z-.568;
 float sheen=pow(rim,2.)*.61+pow(unit(1.-abs(s)*21.),2.);
 float spark=exp(-abs(fract(local.y*.66-f.y*.57)-.5)*21.);
 vec3 surface=paint_tone*1.38+dye*(.048+.72*light+.54*sheen+.12*spark);
 ALBEDO=surface+vec3(.52,.87,.98)*sheen;
 ALPHA=smoothstep(-.13,.087,s)*f.z*(.84+.14*rim);
}
