// The quill turns into the wind, pitching independently of its trailing wake.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/auras/breeze.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
varying vec3 dye;
varying vec3 seed;
varying vec3 gloss;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 seed=eddy(VERTEX.z,f.z);
 float age=passage(f.y,seed);
 vec3 tangent=axis_of_quill(age,seed);
 float len=length_of_quill(age,seed)*f.w;
 vec3 p=calamus(age,seed,len,tangent);
 vec3 outward=normalize(cross(tangent,vec3(0.,1.,0.)));
 vec3 up=cross(tangent,outward);
 float pitch=seed.x*TAU+3.97*age+.57*sin(age*8.1+seed.z*TAU);
 pitch+=.497*sin(10.19*age+seed.y*TAU-2.41*UV.x)*UV.x;
 vec3 side=outward*cos(pitch)+up*sin(pitch);
 vec3 n=cross(side,tangent);
 float u=UV.x;
 float x=UV.y*2.-1.;
 float w=shape(smoothstep(.082,1.,u))*(.113+.044*seed.x);
 w+=.008*(1.-u);
 float bend=.167*sin(PI*u)-.331*abs(x)*w;
 bend+=.051*u*u*sin(f.y*6.37+seed.z*TAU-3.147*u);
 VERTEX=p+len*(tangent*u+side*(x*w+.107*u*u)+n*bend);
 dye=COLOR.rgb;
 float tilt=abs(normalize(mat3(MODELVIEW_MATRIX)*n).z);
 gloss=vec3(tilt,f.y,age);
}

void fragment(){
 vec2 vary=clamp(UV,vec2(.0),vec2(1.));
 vec3 vane=feather(vary,seed,.03);
 float cold=dot(vane,vec3(.39,.45,.16));
 float x=vary.y*2.-1.;
 float v=abs(x);
 float row=vary.x-.147*v+.013*sin(vary.x*17.3+seed.x);
 float cut=sin(row*68.+seed.y*37.+sign(x))+.27*sin(113.71*row);
 float tip=smoothstep(.0,.31,vary.x)*(1.-smoothstep(.67,.96,vary.x));
 if(cut>.83&&v>.958-.317*tip*cut)discard;
 float barb=sin(row*267.)*.12*(1.-smoothstep(.13,.74,fwidth(row)*59.));
 float spine=exp(-v*34.)+.17*exp(-v*6.);
 vec3 pearl=mix(vec3(.051,.287,.347),vec3(.81,1.36,1.24),vary.x);
 float rim=pow(v,7.)*windowed(vary.x,.16);
 float side=step(.0,x)*.32;
 float sweep=exp(-abs(vary.x-.42-.48*cos(gloss.y*3.73+TAU*seed.z+1.13*gloss.z))*11.);
 vec3 silk=cold*pearl*(.31+.63*gloss.x+side+barb)+vec3(.31,.57,.61)*spine;
 silk+=vec3(1.66,1.23,.53)*sweep*(.46*spine+.69*rim+.14*tip);
 ALBEDO=dye*(silk+vec3(.34,.68,.768)*rim);
}
