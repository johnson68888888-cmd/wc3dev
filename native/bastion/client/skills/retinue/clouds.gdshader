// Integrate a bounded plume from its entry face to the first opaque surface. Keep it soft at the shore and keel.
shader_type spatial;
render_mode unshaded,cull_front,blend_mix,shadows_disabled,depth_draw_never,depth_test_disabled,fog_disabled;
#include "res://depth.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D distance_map:hint_depth_texture,repeat_disable,filter_nearest;
varying flat vec4 state;
varying flat vec3 dye;
varying flat vec4 observer;
varying vec3 back;
const vec3 extent=vec3(1.11,.293,1.29);

void vertex(){
 state=INSTANCE_CUSTOM;
 dye=COLOR.rgb;
 observer=vec4(inverse(MODELVIEW_MATRIX)[3].xyz,1./length(MODEL_MATRIX[0].xyz));
 VERTEX*=extent*2.;
 back=VERTEX;
}

float eddy(vec3 p,float t,float level){
 vec2 seed=vec2(state.w+.31*t,t*.889);
 vec2 xy=vec2(p.x-p.y*.64,p.z+p.y*.831);
 float a=fibre_at(xy*3.25+seed,level+.37);
 float b=fibre_at(vec2(p.z-p.y*.429,p.x+p.y)*6.613+seed.yx+.684*a,level+.683);
 float curl=p.y*7.41+t*1.73+4.91*a;
 vec2 spin=vec2(cos(curl),sin(curl));
 float c=fibre_at(xy*11.24+seed*1.46+spin,level+1.11);
 float d=fibre_at(vec2(p.z,p.x+2.13*p.y)*24.51+seed.yx*3.68+spin,level+1.7);
 return a*.412+b*.293+c*.193+d*.102;
}

vec4 sample_fog(vec3 p,float t,float level){
 float front=length(vec2(p.x*1.091,p.z*1.03+.164));
 if(front>1.071)return vec4(.0);
 float n=eddy(p,t,level);
 float shore=smoothstep(.08,.54,abs(p.x));
 float lift=.022+.091*shore+.037*sin(6.74*p.z+5.*p.x+1.261*t);
 float height=p.y-lift+.096;
 float keel=.13*exp(-9.71*p.x*p.x);
 float shaped=abs(height)*1.76+front*front*.189+keel;
 float amount=smoothstep(.286,.586,n-shaped);
 float veil=1.-smoothstep(.057,.183,abs(height));
 float mass=amount*veil*(1.-smoothstep(.73,1.042,front));
 float light=smoothstep(-.039,.118,height+.476*(.523-n));
 float lip=exp(-21.*abs(.087-height+.212*(n-.372)));
 vec3 dusk=vec3(.021,.091,.167);
 vec3 lit=mix(dusk,dye*.63,light)+vec3(.21,.317,.479)*lip;
 return vec4(lit,mass);
}

void fragment(){
 vec3 ray=back-observer.xyz;
 float len=length(ray);
 ray/=max(.0001,len);
 vec3 inv=1./(ray+vec3(.000001));
 vec3 start=min((-extent-observer.xyz)*inv,(extent-observer.xyz)*inv);
 float entry=max(.0,max(start.x,max(start.y,start.z)));
 vec4 at=view_depth(INV_PROJECTION_MATRIX,SCREEN_UV,texture(distance_map,SCREEN_UV).r);
 float end=min(len,length(at.xyz)*observer.w/max(.000001,abs(at.w)));
 if(end<=entry)discard;
 int steps=state.z>.5?8:21;
 float stride=(end-entry)/float(steps);
 float jitter=fract(52.982*fract(dot(FRAGCOORD.xy,vec2(.06711,.005837))));
 vec3 p=observer.xyz+ray*(entry+stride*(.19+.62*jitter));
 vec4 fog=vec4(.0);
 for(int i=0;i<steps;i++){
  vec4 field=sample_fog(p,state.x,state.z*1.74);
  float density=(1.-exp(-field.a*stride*7.923))*(1.-fog.a);
  fog+=vec4(field.rgb,1.)*density;
  p+=ray*stride;
 }
 ALBEDO=fog.rgb/max(.0001,fog.a);
 ALPHA=fog.a*state.y*.811;
}
