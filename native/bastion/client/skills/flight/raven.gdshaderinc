// Both faces of the dark wing grow from one curved shoulder. Fire leaves the same shafts as the primaries.
const vec2 fingers[10]=vec2[](
 vec2(.907,-.186),vec2(1.014,-.128),vec2(1.147,-.094),vec2(1.113,-.017),vec2(1.227,.047),
 vec2(1.309,.135),vec2(1.248,.218),vec2(1.368,.37),vec2(1.291,.521),vec2(1.214,.697));
vec3 elbow(float s){
 float bow=sin(PI*s);
 float arch=smoothstep(.036,.832,s);
 return vec3(.016+.67*s,.013+.161*s+.259*arch+.097*bow-.029*pow(s,5.),-.013-.072*s-.036*bow);
}
// Lesser coverts wrap over the curved leading edge. Both faces share the same crown at the wrist.
vec3 cape(float s,float seed,float face,float tier,float u,float v,out vec3 axis){
 float stem=.69*s;
 float outer=smoothstep(.47,.92,s);
 float length_by=(.132+.088*seed+.089*outer)*mix(1.,.77,tier-4.);
 float along=stem+u*length_by;
 float envelope=smoothstep(.0,.23,along);
 float crown=tier-4.;
 float arc=sin(PI*u);
 float ends=pow(unit(arc),.672);
 float bend=1.02+.98*u-1.053*crown-.301*outer;
 float theta=bend-v*ends*(.52+.071*seed+.25*crown);
 vec3 centre=elbow(along);
 axis=elbow(along+.003)-elbow(along-.003);
 vec2 up=normalize(vec2(-axis.y,axis.x));
 float radius=(.842+.149*seed+.132*arc+.04*outer+.141*u)*envelope;
 centre.xy+=up*(.061*radius*cos(theta)-.012*u*u+.017*seed+.029*arc*outer);
 centre.z+=face*.102*radius*sin(theta)-.074*envelope;
 centre.z+=face*(.017-.014*abs(v))*arc;
 return centre;
}
// Roots follow the forearm. Secondaries overlap all the way to the back. Primaries split beyond the wrist.
vec3 remex(float index,float seed){
 if(index>=16.)return vec3(fingers[int(index)-16],-.193+.041*sin(index*2.63));
 float x=index/16.;
 float turn=sin(PI*x);
 float tilt=sin(x*6.19);
 float length_by=.112+.797*pow(x,1.36);
 float hem=-.103-.157*turn-.032*x+.024*tilt+.048*sin(11.3*x)+.14*(seed-.5);
 return vec3(length_by,hem,-.019-.097*x-.08*turn);
}
vec3 downstroke(vec3 p,vec4 m,float side,float flex){
 float reach=length(p.xy);
 float delay=reach>.65?.65+.596*(1.-exp((.65-reach)/.596)):reach;
 float air=max(.0,m.z);
 float cover=1.-m.y;
 float chase=max(.0,-m.z);
 float wrist=smoothstep(.486,1.33,reach);
 float wave=sin(m.x*2.21-3.49*delay+.071*side);
 p.y+=reach*(.048*wave+.016*sin(4.49*m.x-delay*2.21))+.044*side*flex*wrist;
 p.x*=.89;
 p.y*=.9;
 p.y-=chase*(.167*wrist+.051*reach);
 p.z+=.074*smoothstep(.21,.91,reach)-.057*flex*wrist;
 m.z*=.68;
 p.z+=smoothstep(.0,.21,reach)*(.057+.068*air);
 p.xy=turn2(p.xy,-cover*(.186+.419*wrist));
 p=sail_at(p,m,.58+.262*wrist,.19+.037*side,delay);
 p.x+=.103*max(.0,-m.z)*smoothstep(.08,.379,reach);
 p.x=side*max(.008,p.x);
 if(p.y<-.198)p.y=-.198-.207*(1.-exp((p.y+.198)*4.831));
 return p*(.41+.59*m.y);
}
vec3 quill(float index,float row,float side,float u,float v,vec4 m,out vec3 axis){
 float tier=ceil(row*.5);
 float face=row<.5?1.:sideOf(row);
 float seed=random2(vec2(index+row*31.,14.24));
 float s=unit((index+.32+.557*(seed-.5)-.318*mod(tier,2.))/25.37);
 float hand=smoothstep(.48,.97,s);
 float primary=smoothstep(15.,22.,index);
 float bare=1.-smoothstep(.0,.27,s);
 float at=s*(.934-.177*hand);
 vec3 root=elbow(at);
 vec3 tip=remex(index,seed);
 float vane=1.-.097*tier;
 float f=pow(.692,tier)*(.873+.226*seed+.048*primary);
 float bow=sin(PI*u);
 float wind=sin(4.17*m.x-3.9*s-2.17*u+side*.14);
 float curl=sin(6.49*m.x+index*2.21+side*1.33-3.37*u);
 float width=.049+.029*hand+.012*seed-.021*bare;
 float curve=-.026-.049*primary-.026*sin(PI*s);
 if(tier>3.5){
  vec3 top=cape(s,seed,face,tier,u,v,axis);
  return downstroke(top,m,side,wind);
 }
 axis=tip-root;
 vec2 up=normalize(vec2(-axis.y,axis.x));
 float waist=pow(unit(sin(PI*pow(u,.823))),.673);
 float w=v*width*vane*waist*(1.17-.274*u-.116*v);
 float ripple=wind*(.021+.037*primary)+.011*curl;
 vec3 p=mix(root,tip,u*f);
 p.xy+=up*(w+curve*bow*sqrt(f)+u*u*ripple*f+.0031*bow*sin(13.81*u+6.18*seed));
 float depth=.004+.034*tier;
 float shoulder=smoothstep(.012,.217,p.x);
 float camber=.028-.024*abs(v);
 p.z+=shoulder*face*(depth*(1.-.179*u)+camber*bow);
 p.z+=w*(.218+.324*seed)+u*u*ripple*f*(.307+.371*primary)-.037*bow*hand;
 p.z-=.071*shoulder;
 return downstroke(p,m,side,wind);
}
vec3 fire_tip(float id,float side,vec4 m){
 float hash=fract(.618034*id);
 float tip=17.+floor(hash*9.);
 float u=.759+.236*fract(.414214*id+.121);
 float v=.09+.74*fract(.73205*id+.33);
 if(mod(id,4.)==.0){
  tip=25.;
  u=.328+.57*hash;
 }
 vec3 direction;
 return quill(tip,.0,side,u,v,m,direction);
}
