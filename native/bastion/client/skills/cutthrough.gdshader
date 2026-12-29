// A puncture sprays slivers out of the far side. Flecks at the rim of the cone travel a shorter distance.
shader_type spatial;
render_mode fog_disabled,unshaded,cull_disabled,shadows_disabled,depth_draw_never,blend_premul_alpha;
#include "res://skills/fibre.gdshaderinc"
varying vec3 ink;
varying vec4 exit_wound;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float j=VERTEX.z+f.y;
 float a=random2(vec2(j,5.831));
 float b=random2(vec2(1.327,j));
 float c=random2(vec2(j,3.647));
 float t=max(.0,f.x-.033*a*a);
 float u=UV.x;
 float w=UV.y*2.-1.;
 float phi=2.39996*j;
 vec2 dir=vec2(sin(phi),cos(phi));
 float fast=1.-exp(-t*(13.1+14.93*b));
 float reach=(.17+.884*c*c)*fast;
 float lengthwise=(.167+.281*a)*(1.-smoothstep(.0,.137,t));
 float along=mix(1.-lengthwise,1.,u);
 float flare=smoothstep(.087,.194,t);
 float lane=(.117+.766*b*b)*reach*(.477+.523*along);
 float buckle=.13*sin(PI*along)*b;
 vec3 p=vec3(dir*(lane+buckle*fast),reach*along);
 p.z+=.037*fast;
 p.y-=3.41*t*t;
 vec4 at=MODELVIEW_MATRIX*vec4(p,1.);
 vec3 line=normalize(mat3(MODELVIEW_MATRIX)*vec3(dir*.61,1.));
 vec2 side=vec2(line.y,-line.x);
 float span=length(MODEL_MATRIX[0].xyz);
 float width=(.002+.011*pow(a,4.))*(.19+.81*u)*(1.-.81*flare);
 at.xy+=side*span*w*width;
 POSITION=PROJECTION_MATRIX*at;
 float k=(1.-smoothstep(.046+.058*c,.161+.123*b,t))*smoothstep(.0,.009,t);
 float hot=pow(c,3.)*(1.-smoothstep(.0,.071,t));
 ink=COLOR.rgb*(.42+.713*b)+vec3(1.81,1.67,1.28)*hot;
 exit_wound=vec4(k,a,b,fast);
}
void fragment(){
 float x=abs(UV.y*2.-1.);
 float shine=windowed(UV.x,.142)*(1.-smoothstep(.061,.991,x));
 float taper=.126+.863*UV.x;
 float opacity=shine*exit_wound.x*exit_wound.z*taper;
 ALBEDO=opacity*(ink+vec3(1.73)*pow(unit(1.-x),5.)*(1.-exit_wound.w));
 ALPHA=opacity;
}
