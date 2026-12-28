// Paths for torn ropes of spray, shared by the mesh strips and droplets at their tips.
vec3 eddy(float angle,float v,float t,float id,float layer){
 float a=angle-v*(1.68+layer*.16)-t*3.87;
 vec2 dir=vec2(sin(a),cos(a));
 float phase=broad(vec2(id*1.33,t*1.83-v*.83));
 float l=broad(dir*4.13+v*1.83+vec2(-t*2.1,id));
 float k=broad(dir*13.+v*5.-vec2(1.,t*2.1));
 float noise=phase-.5+.43*(l-.5)+.13*(k-.5);
 float h=v;
 float r=.5;
 if(layer<.5){
  // Fine helical streams peel away from the neck.
  float u=fract(id*.3782+t*.47);
  h=clamp(.19+u*.87-v*.29+.04*noise,.005,1.);
  r=.51+h*h*(.32+.52*h)+.56*exp(-h*11.6)+(noise+.11)*.31+.023*sin(a*4.);
 }else if(layer<1.5){
  h=.814+.223*sin(v*2.84)-.047*v+.24*noise;
  r=.77+v*.53+noise*.51;
  r*=.64+.36*smoothstep(.81,1.43,t);
 }else{
  h=.023+(sin(v*2.54)*.46+.1+v*.16)*(.47+phase*1.51)+noise*.24;
  r=.42+.76*v+noise*.49;
 }
 return vec3(dir.x*r,h,dir.y*r);
}
vec3 jet(float id,float v,float t,float phase){
 float amp=broad(vec2(2.*v+t*2.1,id))-.5;
 float a=phase+v*4.7+t*11.+amp*1.94;
 float w=.006+.043*v+amp*.052+.013*sin(v*11.+id);
 return vec3(sin(a)*w,.37-v*(.81+.46*phase/TAU),cos(a)*w);
}
