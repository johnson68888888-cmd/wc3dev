// The quill turns into the wind, pitching independently of its trailing wake.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/auras/breeze.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
varying vec3 dye;
varying vec3 seed;
varying float tilt;

void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 seed=eddy(VERTEX.z,f.z);
 float age=passage(f.y,seed);
 vec3 p=drift(age,seed);
 vec3 tangent=normalize(drift(age+.002,seed)-drift(age-.002,seed));
 vec3 outward=normalize(cross(tangent,vec3(0.,1.,0.)));
 vec3 up=cross(tangent,outward);
 float pitch=seed.x*TAU+3.97*age+.57*sin(age*8.1+seed.z*TAU);
 vec3 side=outward*cos(pitch)+up*sin(pitch);
 vec3 n=cross(side,tangent);
 float u=UV.x;
 float x=UV.y*2.-1.;
 float w=shape(smoothstep(.082,1.,u))*(.113+.044*seed.x);
 w+=.008*(1.-u);
 float bend=.098*sin(PI*u)-.059*abs(x)*w;
 float len=(.079+.229*pow(seed.z,3.))*f.w*windowed(age,.17);
 VERTEX=p+len*(tangent*(u-.47)+side*(x*w+.087*u*u)+n*bend);
 dye=COLOR.rgb;
 tilt=abs(normalize(mat3(MODELVIEW_MATRIX)*n).z);
}

void fragment(){
 vec3 vane=feather(UV,seed,.03);
 float cold=dot(vane,vec3(.39,.45,.16));
 float x=UV.y*2.-1.;
 float v=abs(x);
 float row=UV.x-.147*v+.013*sin(UV.x*17.3+seed.x);
 float cut=sin(row*71.+seed.y*37.+sign(x));
 float tip=smoothstep(.0,.31,UV.x)*(1.-smoothstep(.67,.96,UV.x));
 if(cut>.79&&v>.94-.34*tip*cut)discard;
 float barb=sin(row*267.)*.12*(1.-smoothstep(.13,.74,fwidth(row)*59.));
 float spine=exp(-v*24.)+.36*exp(-v*6.);
 vec3 pearl=mix(vec3(.051,.287,.347),vec3(.81,1.36,1.24),UV.x);
 float rim=pow(v,7.)*windowed(UV.x,.16);
 float side=step(.0,x)*.32;
 vec3 silk=cold*pearl*(.38+.62*tilt+side+barb)+vec3(.39,.89,.76)*spine;
 ALBEDO=dye*(silk+vec3(.25,.81,.83)*rim);
}
