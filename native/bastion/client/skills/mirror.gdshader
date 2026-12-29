// Each triangle samples a slightly different portion of the live battlefield. Fracture starts at the blade.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform sampler2D opaque:hint_screen_texture,repeat_disable,filter_linear;
uniform vec3 angle;
uniform vec3 offset;
varying flat vec4 info;
varying flat vec3 lens;
varying flat vec3 energy;
varying vec3 pigment;
varying float altitude;

vec3 roll(vec3 raw,vec3 axis,float th){
 return raw*cos(th)+sin(th)*cross(axis,raw)+(1.-cos(th))*dot(raw,axis)*axis;
}
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 vec3 pivot=vec3(UV2,.0);
 vec3 delta=VERTEX-pivot;
 float a=random2(UV2*13.71+3.82);
 float b=random2(UV2*22.47+9.11);
 float c=random2(UV2.yx*9.26-6.5);
 vec3 cuts=abs(cos(angle)*pivot.y-sin(angle)*pivot.x-offset);
 vec3 pulse=smoothstep(vec3(-.014),vec3(.17),f.xyz-.37*cuts);
 vec3 near=(1.-smoothstep(vec3(.0),vec3(.17+.33*a),cuts))*pulse;
 float fault=max(near.x,max(near.y,near.z));
 float r=length(pivot.xy);
 float push=smoothstep(-.321,.04,f.w);
 float crack=unit(fault+.27*push);
 float age=max(.0,f.w-.118*a);
 float speed=.69+.72*b;
 float flight=age*speed;
 vec3 axis=normalize(vec3(a-.52,b-.47,c-.531));
 float spin=(a-.53)*(.29*crack+.412*push+flight*22.);
 vec3 v=roll(delta,axis,spin)*(1.-.046*crack-.13*push);
 pivot.z+=(b-.5)*crack*(.12+.137*push);
 pivot.xy*=1.-.084*push;
 pivot+=vec3(1.94*pivot.x+.42*(c-.5),.85*b+.92*pivot.y,.72*axis.z+.82*c)*flight;
 pivot.y-=1.71*age*age;
 vec2 world=(MODEL_MATRIX*vec4(pivot,1.)).xz;
 float floor_y=(terrain_at(world)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 float settle=1.-smoothstep(floor_y-.13,floor_y+.08,pivot.y);
 pivot.y=max(floor_y+.006,pivot.y);
 v.y*=1.-.98*settle;
 VERTEX=pivot+v;
 altitude=VERTEX.y-floor_y;
 vec3 face=roll(vec3(.0,.0,1.),axis,spin);
 vec3 eye=normalize((MODELVIEW_MATRIX*vec4(face,.0)).xyz);
 float spec=pow(unit(abs(dot(eye,normalize(vec3(-.48,.39,.75))))),23.);
 float twinkle=pow(unit(abs(dot(eye,normalize(vec3(.6,-.3,.41))))),33.);
 float fade=(1.-smoothstep(.74+1.03*b,1.24+.8*b,age))*(1.-smoothstep(.71,1.131,r));
 info=vec4(a,b,crack,fade*min(1.,crack*2.73));
 lens=vec3(eye.xy*(.014+.023*a)*crack+vec2(c-.46,b-.5)*crack*.019,spec+.47*twinkle);
 energy=vec3(push,exp(-abs(f.w)*11.),unit(age*1.78));
 pigment=COLOR.rgb;
}
void fragment(){
 if(info.w<.002||altitude<.001)discard;
 vec3 bary=vec3(UV,1.-UV.x-UV.y);
 vec3 border=bary/max(fwidth(bary),vec3(.0001));
 float edge=min(border.x,min(border.y,border.z));
 float rim=1.-smoothstep(.11,1.296,edge);
 float bevel=exp(-edge*.31);
 vec2 where=clamp(SCREEN_UV+lens.xy,vec2(.01),vec2(.99));
 vec2 split=lens.xy*.115;
 vec3 map=texture(opaque,where).rgb;
 map.r=texture(opaque,where+split).r;
 map.b=texture(opaque,where-split).b;
 vec3 tint=mix(vec3(.051,.539,1.57),vec3(1.013,.071,1.34),info.x);
 float glow=.18+.73*info.z+1.78*energy.y+.38*energy.z;
 vec3 fill=map*(.76+.69*info.y)+tint*info.y*info.y*.056;
 float rimlight=(rim*.362+bevel*.117)*(.14+info.y*.94)*glow;
 vec3 flash=vec3(2.74,3.41,4.21)*lens.z*(.31+.71*energy.x+rim);
 ALBEDO=fill+pigment*(tint*rimlight+flash+.043*energy.x*tint*info.x);
 ALPHA=unit(info.w*(.693+.273*info.z+rim));
}
