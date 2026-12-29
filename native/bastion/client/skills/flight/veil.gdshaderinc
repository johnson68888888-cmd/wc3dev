// An arm of the galaxy passes through the upper vane. Frayed streams continue beyond the curved surface.
vec3 stardust(vec2 uv,float lane,vec4 m,out vec2 coord){
 float u=uv.x;
 float w=2.*uv.y-1.;
 float t=m.x;
 float bow=sin(PI*u);
 float ripple=sin(8.93*u-1.79*t+.79*lane);
 float twist=cos(4.83*u+1.57*t-.586*lane);
 float bead=pow(unit(sin(PI*pow(u,.867))),.873);
 vec3 p;
 float reach=.891;
 // Both folds of the crest start in the spiral, then separate as the tip catches up with the wrist.
 float crown=float(lane==3.||lane==13.);
 if(lane<1.5||crown>.5){
  float low=float(lane==1.);
  float sort=lane<1.5?.0:(lane==3.?1.:-1.);
  float lift=smoothstep(.43,.986,u);
  float y=mix(.781,-.231,low)*u+(.049+.044*low)*sin(PI*u*2.21);
  float width=bead*(.383-.147*low)*(.737+.419*u)*(1.-.617*smoothstep(.63,1.,u));
  width*=mix(1.-.147*lift,.259,crown);
  float fold=sin(8.963*u-1.542*t+1.11*w);
  float split=.031*sin(15.61*u+4.861*w-.921*t)+.031*ripple;
  p.x=(1.193-.326*low)*u+width*w*(.253-.538*low);
  p.y=y+width*w+bead*(.092*fold+.061*twist+split)+(.089-.134*low)*pow(u,3.)*twist+.079*(1.-low)*u*u*u;
  p.z=-.131*u-.241*low*u+bead*(.106*w*w+.132*ripple)+.167*u*bead*w;
  if(low<.5){
   float sweep=smoothstep(.29,1.,u);
   float point=smoothstep(.68,1.,u);
   p.x+=.098*point+.031*lift*sort-.036*crown*lift;
   p.y+=.081*point-.113*lift+.067*point*sort-.016*lift*crown;
   p.y+=bead*sort*(.051+.136*sweep)+.028*sweep*sin(13.7*u-1.317*t);
   p.z+=.061*sort*bead;
  }
 }else{
  float a=fract((lane-1.72)*.618034);
  float b=random2(vec2(13.91,lane));
  float c=random2(vec2(.47,lane));
  float jet=step(12.5,lane);
  float phase=t*1.57+TAU*b;
  float long_tip=.047*sin(phase)+.114*cos(lane*3.444);
  float width=bead*(.063+.063*b)*(1.-.641*jet);
  vec2 stem=vec2(.049+.312*a,-.104+.394*a);
  vec2 tip=vec2(.339+1.042*pow(a,.73)+long_tip,-.245+1.111*pow(a,2.53));
  tip.y+=.074*sin(phase-2.17*lane)+.084*jet;
  reach=mix(.633,1.104,smoothstep(.391,1.431,tip.x));
  vec2 axis=tip-stem;
  vec2 normal=normalize(vec2(-axis.y,axis.x));
  float crest=(.094+.13*a)*bow*cos(3.84*u-.946*a+1.16*b);
  float stream=smoothstep(.61,.961,u);
  float wind=bead*(.046*ripple+.037*twist)+.011*sin(19.41*u-2.33*t);
  wind=mix(wind,.018*sin(phase+3.53*u),stream);
  width*=1.-.437*stream;
  p.xy=mix(stem,tip,u)+normal*(width*w+crest+wind);
  p.z=-.031+(.431*c-.233)*u+(.146*twist+.11*w)*bead;
  // Let the middle streams catch the crest before the tips curl back into the slipstream.
  float join=(1.-jet)*smoothstep(.061,.394,a)*(1.-smoothstep(.66,.891,a));
  p.x+=.119*join*bead+(.097+.047*b)*stream;
  p.y+=.061*join*bow+.064*join*u*u+.114*stream*(a-.139);
  p.z-=.068*join*bow;
 }
 float collar=1.-smoothstep(.0,.224,u);
 if(lane<1.5){
  p.y+=w*.078*collar;
  p.z+=.047*collar*(w*w-1.);
 }
 p.x+=.014*(1.-.74*collar);
 coord=p.xy;
 // Light fans out along the whole stream. Bend at its centreline so the two edges never turn independently.
 float flight=max(m.z,.0);
 m.z-=.436*flight;
 bool upper=lane<.5||crown>.5;
 float span=upper?1.16:reach;
 float pulse=upper?.0:.017*lane;
 p.z-=bow*flight*.107;
 p.y+=flight*bead*.046*sin(2.91*t-4.12*u+pulse);
 p=sail_at(p,m,upper?.537:.619,pulse,u*span);
 return p;
}
