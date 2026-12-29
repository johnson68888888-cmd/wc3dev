// Leaves catch on the canopy, then tumble tip-first and settle on the slope below.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec3 dye;
varying vec3 code;
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=VERTEX.z;
 float a=random2(vec2(id,f.z));
 float b=random2(vec2(id,6.31));
 float c=random2(vec2(id,.759));
 float d=random2(vec2(id,9.237));
 float birth=smoothstep(.117+.6*b,.63+1.24*b,f.y);
 float u=unit((f.x-.231*c)/(1.14+.62*d));
 float air=sin(PI*u);
 float r=.697+.237*c-.38*a*b+(.221+d*.57)*u;
 float th=id*2.398+u*1.13*c+.094*sin(2.84*f.y+id)*birth;
 float tilt=1.37+a*1.96-u*6.8+air*.65*sin(21.*u);
 vec3 dir=vec3(cos(th),0.,sin(th));
 vec3 at=dir*r;
 at.y=(.24+.473*a)*birth*(1.-u)+.164*air+.02;
 float life=birth*(1.-smoothstep(1.34,2.1,f.x));
 float fade=(1.-smoothstep(.82,1.,u));
 float roll=th+4.31*d+6.28*u;
 vec3 axis=vec3(sin(roll),0.,cos(roll));
 vec3 up=vec3(0.,1.,0.);
 vec3 side=cross(up,axis);
 float lift=tilt*fade;
 vec3 toward=cos(lift)*axis+sin(lift)*up;
 float w=sin(PI*UV.x);
 float scale=(.013+.073*c*c)*life;
 float bend=.11*w+.27*abs(UV.y-.5)*w+.064*sin(id+UV.x*7.+f.y*4.)*fade;
 vec3 p=at+scale*((UV.x-.51)*toward+w*(UV.y-.5)*side*.541+bend*cross(toward,side));
 vec2 world=(MODEL_MATRIX*vec4(p,1.)).xz;
 p.y+=(terrain_at(world)-MODEL_MATRIX[3].y)/length(MODEL_MATRIX[1].xyz);
 VERTEX=p;
 NORMAL=normalize(cross(toward,side)+side*(UV.y-.5));
 dye=COLOR.rgb;
 code=vec3(a,b,air);
}
void fragment(){
 float side=abs(UV.y-.5);
 float vein=.271*pow(unit(1.-abs(sin(44.*UV.x-17.*side))),3.)+.736*exp(-side*47.);
 vec3 leaf=mix(vec3(.013,.091,.034),vec3(.32,.173,.046),pow(code.y,3.));
 vec3 fresh=mix(vec3(.024,.26,.067),vec3(1.16,.54,.023),code.x);
 ALBEDO=leaf*(1.+vein);
 EMISSION=dye*fresh*(.041+.31*vein+.45*code.z);
}
