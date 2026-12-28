// The night sky as anything may open on it. Needs `clock` and swell.gdshaderinc before it.
float toss(vec2 p,float k){return fract(sin(dot(p,vec2(127.1+k,311.7-k)))*43758.5453);}
float stars(vec2 p,float few){
 vec2 cell=floor(p);
 float big=toss(cell,9.);
 if(big<=few)return 0.;
 float far=length(fract(p)-(vec2(toss(cell,1.),toss(cell,5.))*.7+.15));
 return (1.-smoothstep(0.,(big-few)*.16+.035,far))*(sin(clock*(big*5.+2.)+big*40.)*.25+.8);
}
// The sky as it lies `p` below or behind: dust lanes and three depths of stars.
vec3 heaven(vec2 p,vec2 slip){
 vec2 deep=p+slip*9.;
 float lane=smoothstep(.42,.85,surge(vec3(deep*.11,3.))*.5+.5);
 vec3 veil=mix(vec3(.004,.008,.03),vec3(.03,.12,.46),lane)
  +vec3(.2,.05,.36)*smoothstep(.5,.95,surge(vec3(deep*.17,8.))*.5+.5);
 float points=stars((p+slip*3.)*1.15,.72)*1.7+stars((p+slip*7.)*1.9,.7)*1.05+stars((p+slip*14.)*2.7,.66)*.55;
 return veil+vec3(.85,1.05,1.5)*points;
}
