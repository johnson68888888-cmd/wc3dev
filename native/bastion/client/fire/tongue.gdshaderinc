// The shape of a single tongue of fire and the grain it is cut from.
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
float dice(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float cloud(vec2 p){return texture(fibre,p*.0625).r;}
// One tongue. `flow`: where in the grain, how far up 0..1, how far across -1..1. `u` is how much of its life is gone.
// How hot it is, how much of it is there, how much of that is soot.
vec3 tongue(vec4 flow,float u,float power){
 float s=flow.z;
 float n=cloud(flow.xy);
 float fine=cloud(flow.xy*vec2(2.6,1.7)+n*1.3+4.7);
 float w=flow.w+(n-.5)*(.35+1.5*s);
 float half_=mix(.62,.86,smoothstep(0.,.26,s))*pow(max(1.-s,0.),.62);
 float body=half_-abs(w)+(fine-.5)*(.4+.75*s)-smoothstep(.35,1.,u)*(.16+.4*s);
 float cover=smoothstep(-.02,.5,body)*smoothstep(0.,mix(.2,.5,u),s+(n-.5)*.34)*smoothstep(0.,.08,s)*(1.-smoothstep(.5,
  .96,abs(flow.w)))*power;
 float k=body*.95+(1.-s)*.24+(n-.5)*.9+(fine-.5)*.3-u*.22;
 // Cold ends leave a little soot instead of light.
 float soot=smoothstep(.3,.95,s)*smoothstep(.3,.9,u);
 return vec3(k,cover,soot);
}
