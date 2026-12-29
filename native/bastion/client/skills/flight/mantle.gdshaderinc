// A stiff leading hook carries the eye. The wet barbs along its underside shed into moving threads.
vec3 shiver(vec3 p,vec4 m,float l){
 float u=p.x;
 float chase=max(-m.z,.0);
 float air=max(m.z,.0);
 float bend=stroke(m,.57,.16*l);
 float wrist=smoothstep(.659,1.413,u);
 float whip=stroke(m,.869+.37*u,.16*l);
 float twist=.142+.723*chase+.1*air+.116*sin(1.973*m.x-1.54+.16*l);
 twist+=wrist*(.419*(bend-whip)-.183*air+.062*cos(2.971*m.x-2.969*u));
 p.z-=.117*smoothstep(.0,.38,u)+air*.076*sin(PI*unit(.796*u));
 p.y+=wrist*(whip-bend)*.357;
 p.xy=turn2(p.xy,.571*bend+.09*chase);
 p.xz=turn2(p.xz,-twist-.831*(1.-m.y));
 return p;
}
vec3 mantle(vec2 uv,float l,vec4 m,out vec3 pattern){
 float u=uv.x;
 float v=uv.y;
 float t=m.x;
 float bow=pow(unit(sin(PI*u)),.83);
 float ripple=sin(9.36*u-2.67*t+.69*l);
 float drift=cos(4.91*u+1.84*t+1.62*l);
 float stroke_width=bow*(.527-.264*l)*(.812+.516*u);
 stroke_width*=1.-.451*smoothstep(.67,1.,u);
 float hook=step(.5,l);
 float crest=mix(.723,.059,hook)*pow(u,1.121);
 crest+=bow*(.191-.193*hook+.037*ripple+.036*drift)+.063*pow(u,3.)*drift;
 crest+=pow(u,6.)*(.113-.273*l);
 float crown=pow(unit(sin(14.63*u+.39*ripple-.76*l)),3.4);
 float barb=pow(unit(.51+.493*sin(53.83*u-2.76*l+.36*ripple)),1.61);
 float tear=pow(unit(.49+.507*sin(27.19*u-.113*drift+.39*l)),1.18);
 float bill=bow*(.166*crown+.013*barb);
 float fringe=pow(1.-v,3.21)*bow;
 vec3 p;
 float collar=1.-smoothstep(.0,.18,u);
 p.x=.039-.036*collar+(1.201-.121*l)*u+.086*pow(u,6.);
 p.x+=fringe*(.148+.063*barb+.046*tear)-bill*pow(v,4.)*.287;
 p.y=crest-stroke_width*(1.-v)+.032+bill*pow(v,4.)+.127*(v-.74)*collar;
 p.y-=fringe*(.076*barb+.129*tear)+l*.104*bow;
 float vein=1.-.864*smoothstep(.09,.316,min(v,1.-v))*(1.-l);
 p.z=-.161*u-.195*l*bow+vein*bow*(.094*sin(3.61*v+u*4.87+.641*t)+.076*ripple);
 p.z+=fringe*(.086*barb+.041*sin(t*3.41-19.32*u))+.184*bow*(v-.5);
 pattern=p;
 return shiver(p,m,l);
}
