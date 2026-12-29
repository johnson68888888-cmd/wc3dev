// Shared billow field for the banner and attached trailing ribbons. The hoist cannot drift away from the staff.
vec3 sail(float u,float h,float depth,vec4 f){
 float t=f.x;
 float tension=unit(f.y+.15*sin(4.1*t-u*.7));
 float lift=sin(t*6.13-u*6.77+h*.87);
 float bend=.117*sin(t*7.68-u*7.47-h*2.61)+.048*sin(u*19.74-11.1*t+h*4.);
 float slack=.74*(1.-tension);
 float x=u*(.953-.693*slack-.054*abs(lift));
 float y=h-u*(.061+slack)+.081*lift*u-.071*u*u+.039*h*sin(8.32*u+3.*t);
 float z=depth+.019+u*bend+.031*sin(14.2*u-4.72*t)*smoothstep(.0,.29,u)+.15*slack*sin(u*17.);
 return vec3(x,y,z);
}
