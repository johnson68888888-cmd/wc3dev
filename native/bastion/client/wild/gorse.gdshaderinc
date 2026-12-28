// Forest floor that has drunk too much: churned earth, roots under its skin, blood standing in the hollows. It lies still
// in the world. Only the blood moves, in the roots, towards the heart that calls it.
struct Loam{vec3 skin;vec3 glow;vec2 slope;float cover;float rough;};
float root(vec2 p,float bent){
 float a=abs(surf(p*.46+bent*.3)-.5)*2.,b=abs(surf(p*1.25+9.+bent*.45)-.5)*2.;
 float gaps=smoothstep(.34,.56,cloud(p*.5+21.));
 return max((1.-smoothstep(0.,.1,a))*gaps,(1.-smoothstep(0.,.11,b))*.6*(.35+.65*gaps));
}
float relief(vec2 p,float bent){return root(p,bent)*.75+surf(p*2.4)*.5;}
// `full` 0..1.4 is how much blood there is, `torn` 0..1 how far the ground is broken up, `beat` runs along the roots.
Loam bloody(vec2 at,vec2 heart,float full,float torn,float beat,float clock){
 Loam o;
 float rough=(surf(at*.7+3.)-.5)*2.,grit=(cloud(at*6.1)-.5)*2.;
 float r=root(at,rough);
 float hollow=cloud(at*.62+3.)*.66+.26*cloud(at*1.9)+.08*cloud(at*5.)-r*.1;
 float level=mix(.27,.53,clamp(full,0.,1.3));
 float pool=1.-smoothstep(level-.012,level+.008,hollow);
 float shore=1.-smoothstep(level,level+.1,hollow);
 float e=.06,h=relief(at,rough);
 vec2 ground=vec2(h-relief(at+vec2(e,0.),rough),h-relief(at+vec2(0.,e),rough))*4.2;
 vec2 ripple=vec2(cloud(at*3.+clock*.12),cloud(at*3.+7.-clock*.1))-.5;
 o.slope=mix(ground,ripple*.16,pool);
 vec3 earth=mix(vec3(.02,.013,.009),vec3(.055,.036,.025),surf(at*2.3))*(1.+.2*grit);
 vec3 wood=mix(vec3(.03,.012,.01),vec3(.085,.036,.028),cloud(at*vec2(17.,9.)));
 o.skin=mix(earth,wood,smoothstep(.2,.6,r));
 o.skin=mix(o.skin,vec3(.045,.004,.005),shore*.85);
 o.skin=mix(o.skin,mix(vec3(.05,.0008,.0014),vec3(.016,.0002,.0005),smoothstep(0.,.12,level-hollow)),pool);
 o.rough=mix(mix(.9,.38,shore),.05,pool);
 // Pulses that run home through the roots.
 float far=distance(at,heart);
 float run=pow(.5+.5*sin(far*1.35+clock*5.4+rough*1.6),6.);
 float vein=smoothstep(.45,.95,r)*(1.-pool);
 o.glow=vec3(.5,.006,.01)*vein*(run*1.1+.06)*beat*min(full*1.4,1.);
 o.glow+=vec3(.012,.0002,.0003)*pool*full;
 float edge=torn+rough*.24+grit*.08;
 o.cover=smoothstep(.2,.5,edge)*mix(.86,.98,max(pool,vein));
 return o;
}
