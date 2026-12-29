// Shoulder, wrist and six articulated fingers share their actual edges with the pressurised web.
const vec3 wrist=vec3(.483,.606,-.15);
const vec3 hand[7]=vec3[](
 vec3(.013,.0,-.004),vec3(.254,-.331,-.183),vec3(.526,-.431,-.294),vec3(.818,-.262,-.255),
 vec3(1.097,-.174,-.197),vec3(1.298,.064,-.144),vec3(1.223,.399,-.025));
const vec3 knuckle[7]=vec3[](
 vec3(.144,.456,-.138),vec3(.31,.37,-.113),vec3(.497,.322,-.12),vec3(.737,.34,-.113),
 vec3(.904,.394,-.126),vec3(1.014,.494,-.131),vec3(.831,.746,-.118));
const vec3 nail[7]=vec3[](
 vec3(.224,.153,-.094),vec3(.277,-.076,-.237),vec3(.469,-.017,-.312),vec3(.859,.033,-.239),
 vec3(1.17,.113,-.18),vec3(1.351,.308,-.138),vec3(1.061,.613,-.081));
vec3 finger_at(int i,float u){
 float a=1.-u;
 return wrist*(a*a*a)+3.*u*a*(knuckle[i]*a+nail[i]*u)+hand[i]*(u*u*u);
}
vec3 web_at(int i,float u,float v,vec4 m){
 float arc=sin(PI*v);
 float slot=float(i);
 float wind=sin(u*8.67-m.x*4.68+slot*.47);
 float ridge=sin(v*PI*6.+.931*slot+wind*.592);
 float taut=sin(PI*u)*arc;
 float bevel=pow(unit(arc),.69);
 float bay=.289+.046*sin(slot*2.38)+.046*float(i==2);
 float hem=bevel*(bay+.021*sin(v*9.64+4.038*slot));
 float trim=i==0?.038*bevel:hem+.071*smoothstep(.0,.18,bevel);
 float end=u-trim*pow(u,4.);
 vec3 p=mix(finger_at(i,end),finger_at(i+1,end),v);
 if(i==0)p.y-=.058*bevel*pow(u,3.);
 p.y+=.056*bevel*pow(u,4.)*float(i>2);
 float belly=.48+.487*abs(m.z)+.32*gather(m.w);
 p.z+=taut*(.019*ridge-.124*belly+.076*wind*belly);
 p.z+=arc*u*u*(.042*wind+.026*ridge);
 p.y-=taut*(.037+.073*max(.0,-m.z));
 return p;
}
// A thick flexor under a scuted forearm. The outer thumb and diminishing hooks curve out of that ridge.
vec3 casing(int i,float u,float v){
 float a=TAU*v;
 float hinge=sin(PI*u);
 float joint=i==0?.387:(i==6?.386:.58+.084*sin(float(i)*3.03));
 float knurl=1.-smoothstep(.0,.136,abs(u-joint));
 vec3 p=finger_at(i,u);
 vec3 forward=normalize(finger_at(i,u+.002)-finger_at(i,u-.002));
 vec3 across=normalize(vec3(-forward.y,forward.x,.0));
 vec3 face=cross(forward,across);
 float width=.009+.021*pow(1.-u,4.)+.009*knurl+.005*hinge;
 if(i==0)width=.029+.018*knurl+.022*hinge;
 if(i==6)width=.021+.017*knurl+.032*pow(1.-u,2.);
 float taper=i==0?1.-.083*smoothstep(.807,1.,u):1.-smoothstep(i==6?.627:.819,1.,u);
 float ridges=cos(a*5.+2.7*u)*.081+sin(a*3.+11.6*u)*.09;
 float plates=.051*sin(69.*u+.9*sin(a*3.11));
 vec3 ring=across*(cos(a)*(i==0?1.13:.831))+face*sin(a)*1.11;
 return p+ring*(width*taper*(1.+ridges+plates));
}
vec3 spine(int i,float u,float v){
 bool inner=i<6;
 float joint=i==6?1.:.0;
 float id=inner?float(i):float(i-7);
 float base=i==6?.0:(inner?.092+.137*id:.073+.113*id);
 float seed=random2(vec2(float(i),36.48));
 vec3 root=finger_at(inner?0:6,base);
 vec3 axis=inner?vec3(-.074,.968,-.087):vec3(.731,.576,.017);
 if(i==6)axis=vec3(.591,.831,.039);
 float height=(.079+.082*seed+.136*joint)*(1.-.083*id);
 float curl=.916*joint+(.183+.16*seed)*(1.-joint);
 vec3 p=root+height*(axis*u+vec3(-curl*u*u+.18*sin(PI*u),.16*sin(PI*u),.09*u*u));
 float width=(.038+.019*seed+.017*joint)*pow(1.-u,.73);
 float a=v*TAU;
 return p+vec3(cos(a),.117*sin(a),sin(a)*.713)*width*(.927+.136*sin(4.*a));
}
