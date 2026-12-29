// A fast hot core entrains broad, slower outer billows. The upper vortex lags behind its moving foot.
#include "res://skills/fibre.gdshaderinc"
vec3 pyre(float h,float angle,float r,float t,float travel){
 vec2 d=vec2(cos(angle),sin(angle));
 float lean=.116*sin(h*6.57-t*2.46)+.12*cos(8.1*h-1.87*t);
 float wind=(.74+.19*sin(t*2.6))*(1.-smoothstep(.97,1.,travel)*.7);
 float swirl=.46+.39*exp(-h*9.1)+.71*h*h+.062*sin(3.*angle+t*5.77+5.1*h);
 vec2 axis=vec2(lean*h*1.76,-h*h*wind);
 vec2 point=axis+d*r*swirl;
 return vec3(point.x,h,point.y);
}
vec3 coals(float x){
 vec3 low=mix(vec3(.019,.009,.012),vec3(.38,.031,.008),smoothstep(.13,.49,x));
 vec3 red=mix(low,vec3(1.84,.204,.014),smoothstep(.42,.646,x));
 vec3 amber=mix(red,vec3(3.52,.87,.051),smoothstep(.58,.81,x));
 return mix(amber,vec3(4.67,2.91,.71),smoothstep(.79,1.03,x));
}
