// Rock that burns from below. Plates of black stone lie still in the world. Heat only opens the joints between them, so a
// lord who walks on lights new cracks and never drags a pattern behind him.
vec2 toss(vec2 p){return vec2(random2(p),random2(p+17.31));}
// Metres to the nearest joint, in cells of the pattern, and a number of the plate one stands on.
vec3 plates(vec2 p){
 vec2 n=floor(p),f=p-n,near=vec2(0.),way=vec2(0.);
 float best=9.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 g=vec2(float(i),float(j)),r=g+toss(n+g)-f;
  float d=dot(r,r);
  if(d<best){best=d;near=g;way=r;}
 }
 float edge=9.;
 vec2 side=vec2(0.);
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
  vec2 g=near+vec2(float(i),float(j)),r=g+toss(n+g)-f,to=r-way;
  if(dot(to,to)<1e-4)continue;
  float d=dot(.5*(way+r),normalize(to));
  if(d<edge)edge=d;
 }
 return vec3(edge,n+near);
}
vec3 blaze(float k){
 return mix(vec3(.13,.006,.001),vec3(.95,.095,.004),smoothstep(.05,.5,k))
  +vec3(.95,.3,.016)*smoothstep(.5,.95,k)+vec3(.8,.62,.12)*smoothstep(.95,1.4,k);
}
struct Rock{vec3 skin;vec3 glow;vec2 slope;float cover;float shine;};
// `heat` 0..1.4 opens the joints, `burnt` 0..1 is how much of the ground is stone, `pool` how much of it has melted.
Rock basalt(vec2 at,float heat,float burnt,float pool,float clock){
 Rock o;
 float rough=(surf(at*.62)-.5)*2.,grit=(cloud(at*5.4)-.5)*2.,fine=cloud(at*21.);
 float flow=(surf(at*.8+vec2(clock*.05,-clock*.04)+rough*.3)-.5)*2.;
 float patch_=smoothstep(.3,.68,cloud(at*.42+clock*.012));
 vec2 bent=vec2(rough,-rough*.7)*.42+grit*.045;
 vec3 trunk=plates(at*.38+bent);
 vec3 twig=plates(at*1.2+vec2(grit*.1,rough*.55));
 float warm=heat*mix(.4,1.,patch_);
 float wide=1.-smoothstep(0.,.007+.034*warm*(.4+patch_),trunk.x);
 float near=clamp((1.-smoothstep(.02,.3,trunk.x))*patch_+smoothstep(.75,1.15,warm)*.8,0.,1.);
 float thin=(1.-smoothstep(0.,.008+.04*warm,twig.x))*near;
 float seam=max(wide,thin*.85);
 float k=min(seam*warm*(1.+.7*flow),1.15);
 // Rafts of crust drift on what has melted.
 float raft=smoothstep(.03,.26,plates(at*1.7+vec2(clock*.06,-clock*.045)+rough*.5).x+flow*.13);
 float wet=smoothstep(.32,.6,pool+flow*.2+grit*.06-min(trunk.x,.4)*.35);
 o.glow=blaze(k)*smoothstep(.05,.3,k);
 // The joints redden the stone beside them.
 o.glow+=vec3(.42,.032,.002)*warm*warm*(exp(-trunk.x*13.)*.8+exp(-twig.x*16.)*near*.45)*(.5+fine);
 o.glow=mix(o.glow,blaze(pool*.55+flow*.35+.25-raft*.6),wet);
 float dark=max(1.-smoothstep(0.,.05,trunk.x),(1.-smoothstep(0.,.045,twig.x))*.8);
 // Worn edges catch the light just beside the dark joint.
 float worn=smoothstep(.04,.09,trunk.x)*(1.-smoothstep(.09,.2,trunk.x))+smoothstep(.04,.08,twig.x)*(1.-smoothstep(.08,.16,twig.x))*.6;
 float slab=random2(trunk.yz);
 o.skin=mix(vec3(.022,.019,.018),vec3(.06,.05,.046),fine*.3+.35*slab+.35*surf(at*1.7))*(1.-.85*dark)*(1.+.7*worn);
 // Ash lies grey on the outer plates where it is not hot any more.
 o.skin=mix(o.skin,vec3(.115,.105,.1)*(.7+.5*fine),smoothstep(.55,.8,surf(at*.9+4.))*.4*(1.-smoothstep(.2,.8,warm)));
 float e=.06;
 float here=cloud(at*1.5);
 o.slope=vec2(here-cloud((at+vec2(e,0.))*1.5),here-cloud((at+vec2(0.,e))*1.5))*2.6;
 here=cloud(at*7.);
 o.slope+=vec2(here-cloud((at+vec2(.02,0.))*7.),here-cloud((at+vec2(0.,.02))*7.))*.9;
 o.slope+=(toss(trunk.yz)-.5)*.5+(toss(twig.yz)-.5)*.3;
 o.shine=mix(.86,.5,dark);
 float torn=burnt+rough*.24+grit*.09;
 o.cover=smoothstep(.2,.46,torn);
 // The line where fresh ground catches.
 float line=smoothstep(.12,.24,torn)*(1.-smoothstep(.26,.4,torn))*min(heat*1.6,1.);
 float live=smoothstep(.42,.72,cloud(at*1.1+clock*.22)+grit*.1);
 o.glow+=blaze(line*live*.8)*line*live;
 o.cover=max(o.cover,line*live*.9);
 return o;
}
