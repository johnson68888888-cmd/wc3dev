// The eye of doom that hangs over a dying king: a black sun with a slit of ember, its torn violet corona dragged
// towards the pupil. Raw row: place and radius, how far open. After the web game's eclipse.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,
 cull_disabled,depth_draw_never,skip_vertex_transform,shadows_disabled,fog_disabled;
#include "res://deeds/swell.gdshaderinc"
uniform float clock;
varying flat float open;
void vertex(){
 vec3 p=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float r=MODEL_MATRIX[3][0];
 open=MODEL_MATRIX[0][1];
 VERTEX=(VIEW_MATRIX*vec4(p,1.)).xyz+vec3(VERTEX.xy*2.*r,0.);
}
float line(float x,float w){return exp(-x*x/(w*w));}
void fragment(){
 vec2 p=vec2(UV.x,1.-UV.y)*2.-1.;
 float far=length(p);
 // An almond with pointed corners.
 float r=length(vec2(p.x*.79,abs(p.y)*1.13+abs(p.x)*.29));
 float a=atan(p.y,p.x);
 float n=surge(vec3(cos(a)*3.9,sin(a)*3.9,(r-clock*.76)*2.6));
 float torn=surge(vec3(p*4.4,clock*.58)+n*.54);
 float rim=r-.466+torn*.07;
 float veins=pow(abs(sin(a*22.+n*9.)),4.);
 float haze=line(rim-torn*.066,.12)*(n+.57)*(veins*.85+.4);
 float lip=line(rim+n*.02,.013)*1.7+line(rim,.045)*.6;
 float flares=smoothstep(.05,.54,torn+n*.57)*(veins+.25)*ebb(1.,.5,r);
 float black=ebb(.018,-.02,rim);
 float pupil=length(vec2(p.x*(4.1/max(open,.12)),p.y*1.13))+n*.06;
 float iris=line(pupil-.31,.045)*1.3+line(pupil-.4,.15)*veins*.5;
 float outside=smoothstep(.386,.486,r)*ebb(1.,.62,far);
 float k=(haze*1.3+lip*.55+flares*1.5)*outside;
 vec3 violet=vec3(.52,.1,2.49);
 vec3 c=violet*k+vec3(.7,.6,.95)*k*k*.35;
 // Threads of light sink from the rim into the slit.
 float fall=pow(max(0.,1.-abs(swell(vec3(cos(a)*5.,sin(a)*5.,r*3.+clock*1.7)))*7.),2.)*black*smoothstep(.12,.42,r);
 c+=violet*fall*.35+vec3(2.6,.62,.05)*iris*black*open;
 ALBEDO=c*dim(.7);
 ALPHA=clamp(black*.96+k*.3,0.,1.);
}
