// The hammering front, trailing embers and the fan of sparks from a shove share one instanced draw.
varying vec3 fire;
vec4 cinder(float id,float seed,vec4 fx,out vec3 glow){
 vec2 key=vec2(id,seed);
 float n=random2(key),m=random2(key+1.3);
 float u=fract(fx.x*(1.4+.51*m)+n);
 float temper=1.-fx.y;
 float flash=max(fx.z,fx.w);
 float power=max(temper,flash);
 vec3 at=vec3((n-.5)*(.23+.51*u),.18*(1.-u)-.09*u*u,.035);
 at.x-=u*.31;
 at+=power*vec3((m-.5)*u,.41*m+u*(1.-u)*.91,.42*u);
 at.y+=fx.y*temper*1.51+flash*m*.41;
 glow=vec3(n,u,sin(PI*u)*(.39+.61*power)*(1.-fx.w));
 return vec4(at,.019+.036*m+power*.044);
}
