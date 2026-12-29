// Shade the painted recruitment building and its relief.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D relief : hint_normal, filter_linear_mipmap_anisotropic;
uniform sampler2D orm : filter_linear_mipmap_anisotropic;
uniform bool shrine=false;
uniform float clock;
uniform float gust;
uniform vec2 wind;
uniform float duty;
varying float level;
float suspended(vec3 p){
 float x=abs(p.x);
 float y=p.y;
 float w=y<2.3?2.2:(y>3.08?2.26:2.31);
 if(x<.22 && abs(p.z+.8)<.23)return clamp((y-1.26)/.51,0.,1.);
 if(y<1.83 || x>w)return 0.;
 if(y<2.08 && x<1.8)return x<.5 && abs(p.z+.8)<.52?1.:0.;
 if(y>3.66 || x<1.35)return 1.;
 if(x+.36*y>3.03)return clamp(y-2.66,0.,1.);
 return clamp((y-1.83)/1.29,0.,1.);
}
float hanging(float x,float drop,float lean,float slope){
 float across=x-drop*lean;
 return smoothstep(.1,.85,drop-across*slope)*smoothstep(.06,.27,across);
}
float cloth(vec3 p){
 float x=p.x;
 float y=p.y;
 float z=p.z;
 if(y>2.54 && x>0. && x<1.19 && z<-.22 && z>-.49 && y+.41*x>2.85)return smoothstep(.11,1.11,x);
 if(y<1. || z>-.4)return 0.;
 if(x< -1.8 && z> -1. && x+z< -2.54)return hanging(x+2.25,2.3-y,.096,.75)*smoothstep(1.18,1.46,y);
 if(x< -1.24 && z< -1.18)return hanging(x+1.78,2.48-y,.1,.65)*smoothstep(1.35,1.5,-z)*smoothstep(1.39,1.65,y);
 if(x>2. && z>-.8)return hanging(x-2.13,2.04-y,-.09,.78)*smoothstep(1.,1.29,y);
 if(x>1.24 && z< -1.37)return hanging(x-1.35,2.65-y,-.04,.87)*smoothstep(1.24,1.5,y);
 if(x>1.68 && z< -1.)return hanging(x-1.82,2.36-y,-.11,.86)*smoothstep(1.,1.29,y);
 return 0.;
}
vec3 flutter(vec3 p){
 bool top=abs(p.x)<1.2;
 float phase=top?p.x*5.1-p.y*1.25:-p.y*4.6+p.x*2.4+p.z*3.6;
 float pulse=sin(phase-clock*4.25)+sin(phase*1.91-clock*7.43)*.27;
 float g=gust*.48+.77+sin(clock*1.37)*.12;
 float fold=pulse*g*(top?.22:.145);
 float lift=cos(phase-clock*3.76)*(top?.081:.027)*g;
 vec2 drift=wind*gust*.11;
 return vec3(fold*(top?-.1:.54)+drift.x,lift,fold+drift.y);
}
void vertex(){
 level=VERTEX.y;
 if(shrine)VERTEX.y+=suspended(VERTEX)*sin(clock*TAU/6.4)*.21;
 else VERTEX+=cloth(VERTEX)*flutter(VERTEX);
}
void fragment(){
 vec3 c=texture(paint,UV).rgb;
 c*=clamp(UV2.x*.78+.48,.48,1.13);
 vec3 layers=texture(orm,UV).rgb;
 ALBEDO=c;
 METALLIC=layers.b*.75;
 ROUGHNESS=layers.g;
 NORMAL_MAP=texture(relief,UV).rgb;
 if(shrine)EMISSION=c*max(0.,c.b-c.r)*smoothstep(.8,1.9,level)*(1.26+duty*(1.4+.65*sin(clock*5.)));
}
