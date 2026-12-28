// One kind of fire for the whole field. A raw row says where it burns and how strongly, everything else follows from the
// battle clock, so a rewound or paused moment looks the same twice.
// Row: place and reach; height, strength now and before the last change, seed; way back to the last step on x and z, what
// burns, when the strength changed; which way it leaves the surface, and how many of its tongues are drawn.
// What burns: 0 open ground, 1 a bowl, 2 the skin of a building, 3 a tree, 4 a body.
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
uniform sampler2D terrain:filter_linear,repeat_disable;
uniform float clock;
uniform float backtime=0.;
global uniform vec3 gale;
global uniform float dusk;
float dice(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);
 return fract((v.x+v.y)*v.z);
}
float cloud(vec2 p){return texture(fibre,p*.0625).r;}
float slow(vec2 p){return textureLod(fibre,p*.0625,1.).r;}
float land(vec2 p){return textureLod(terrain,p/float(textureSize(terrain,0).x)+.5,0.).r;}
// Soot red, orange, yellow. Only the thickest and lowest part comes near white.
vec3 glow(float k){
 vec3 c=mix(vec3(.16,.006,.001),vec3(.95,.085,.005),smoothstep(.0,.36,k));
 c=mix(c,vec3(1.95,.47,.02),smoothstep(.32,.74,k));
 return mix(c,vec3(2.9,1.5,.17),smoothstep(.76,1.25,k));
}
// One tongue. `flow`: where in the grain, how far up 0..1, how far across -1..1. `u` is how much of its life is gone.
vec4 lick(vec4 flow,float u,float power){
 float s=flow.z;
 float n=cloud(flow.xy);
 float fine=cloud(flow.xy*vec2(2.6,1.7)+n*1.3+4.7);
 float w=flow.w+(n-.5)*(.35+1.5*s);
 float half_=mix(.4,.86,smoothstep(0.,.3,s))*pow(max(1.-s,0.),.62);
 float body=half_-abs(w)+(fine-.5)*(.4+.75*s)-smoothstep(.35,1.,u)*(.16+.4*s);
 float cover=smoothstep(.0,.36,body)*smoothstep(0.,.3,s+(n-.5)*.25)*smoothstep(0.,.06,s)*(1.-smoothstep(.5,.96,abs(flow.w)))*power;
 float k=body*.95+(1.-s)*.24+(n-.5)*.9+(fine-.5)*.3-u*.22;
 // Cold ends leave a little soot instead of light.
 float soot=smoothstep(.3,.95,s)*smoothstep(.3,.9,u);
 return vec4(glow(k)*cover*(1.-.72*soot),cover*mix(.52,.62,soot));
}
