// Two wings of light. The feathers overlap as they do on a bird: coverts lie over secondaries, those over primaries,
// and each hides what is under it, so the light never piles up where they cross.
// UV: across, along the feather. UV2: place along the arm, row. VERTEX.x: side, y: number, z: depth in the stack.
// fx: age from the release, erosion, seed, strength.
// With `worn_wings` they are the wings of the awakened watcher: low, wide and thin like a falcon's, long loose fingers at the
// tips. fx is then: beat from -1 to 1, erosion, how far they are swept back, strength.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_always,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform bool worn_wings=false;
varying vec2 uv;
varying flat vec4 fx;
varying flat vec3 mark;
vec2 ray(float a){return vec2(cos(a),sin(a));}
// 0 with the wings lifted, 1 at the bottom of the stroke. The hand comes after the arm.
float stroke(float t,float late){return smoothstep(0.,1.,unit((t+.13-late*.07)/.3));}
// A wing at rest in the air: the arm rises a little, the hand levels out, the fingers part.
vec3 glide(vec3 place,vec2 spot,vec2 at_uv){
 float side=place.x,id=place.y,u=spot.x,row=spot.y;
 float a=random2(vec2(id,3.7));
 float beat=fx.x,swept=fx.z;
 float arm=.62+.13*beat-.12*swept;
 float fore=.2+.17*beat-.16*swept;
 float hand=-.03+.24*beat-.42*swept;
 vec2 elbow=ray(arm)*.42;
 vec2 wrist=elbow+ray(fore)*.74;
 vec2 root=u<.24?elbow*u/.24:(u<.62?mix(elbow,wrist,(u-.24)/.38):wrist+ray(hand)*.52*(u-.62)/.38);
 float bone=mix(mix(arm,fore,smoothstep(.1,.42,u)),hand,smoothstep(.5,.8,u));
 float finger=smoothstep(.56,.9,u);
 float dir=bone-mix(1.42,.04,pow(u,1.7))+(a-.5)*.05-.1*swept*finger;
 float long=mix(.74,1.42,smoothstep(.34,.84,u))*(1.-.22*smoothstep(.86,1.,u))*mix(.6,1.,smoothstep(0.,.16,u));
 float wide=mix(.125,.07,finger);
 if(row>.5){long*=row<1.5?.46:.25;wide*=row<1.5?.9:.75;dir+=.16*row*(1.-finger);}
 // The smallest lie along the bone and close the leading edge.
 if(row>2.5){dir=bone-.03;long=.27;wide=.045;}
 long*=.93+.14*a;
 float v=at_uv.y,x=at_uv.x*2.-1.;
 vec2 d=ray(dir),e=vec2(-d.y,d.x);
 // The air under it bends every finger up.
 vec2 p=root+d*long*v+e*(long*v*v*(.1+.1*finger-.07*beat)+x*wide-wide*(row>2.5?1.:.9*smoothstep(.3,.7,u)));
 vec3 at=vec3(p.x+.07,p.y,place.z*.0011-.04*u);
 // It leans back: the feathers trail behind him, not down his legs.
 at.yz=vec2(at.y*.8-at.z*.6,at.y*.6+at.z*.8);
 at.z-=p.x*mix(.16,.62,swept)+.08*x*x*wide;
 at.x*=side*mix(1.,.8,swept);
 return at;
}
void vertex(){
 fx=INSTANCE_CUSTOM;
 if(worn_wings){
  uv=vec2(UV.x*2.-1.,UV.y);
  mark=vec3(VERTEX.y,UV2.y,UV2.x);
  VERTEX=glide(VERTEX,UV2,UV);
 }else{
  float side=VERTEX.x;
  float id=VERTEX.y;
  float u=UV2.x;
  float row=UV2.y;
  float a=random2(vec2(id,3.7));
  float t=fx.x;
  float open=smoothstep(-.32,-.12,t);
  float w1=stroke(t,0.);
  float w2=stroke(t,.6);
  float w3=stroke(t,1.3);
  float arm=mix(1.12,.12,w1);
  float fore=mix(1.42,.3,w2)+.5*(1.-open);
  float hand=mix(1.05,-.18,w3)-1.1*(1.-open);
  vec2 elbow=ray(arm)*.5;
  vec2 wrist=elbow+ray(fore)*.68;
  vec2 root=u<.26?ray(arm)*.5*u/.26:(u<.62?mix(elbow,wrist,(u-.26)/.36):wrist+ray(hand)*.62*(u-.62)/.38);
  float bone=mix(mix(arm,fore,smoothstep(.1,.42,u)),hand,smoothstep(.5,.8,u));
  // Inner feathers hang across the arm, the outermost runs on in its line.
  float dir=bone-mix(1.75,.1,pow(u,1.5))*mix(.45,1.,open)+(a-.5)*.05;
  float long=mix(.82,1.62,smoothstep(.3,.86,u))*(1.-.2*smoothstep(.88,1.,u));
  float wide=mix(.125,.105,u);
  if(row>.5){long*=row<1.5?.47:(row<2.5?.27:.15);wide*=row<1.5?.86:(row<2.5?.74:.62);}
  long*=.94+.12*a;
  float v=UV.y;
  float x=UV.x*2.-1.;
  // Air pushes the tips back while the wing comes down.
  float press=(w3-stroke(t-.05,1.3))*(.55+.6*u)+.1;
  vec2 d=ray(dir);
  vec2 e=vec2(-d.y,d.x);
  vec2 p=root+d*long*v+e*(long*v*v*press+x*wide);
  float swing=sin(w2*PI)*.55+.16;
  vec3 at=vec3(p.x+.1,p.y,VERTEX.z*.0011-.05*u);
  at.z+=p.x*mix(-.3,swing,.6)-.1*x*x*wide-.12*v*v*long*(row<.5?1.:.3);
  at.x*=side;
  VERTEX=at;
  uv=vec2(x,v);
  mark=vec3(id,row,u);
 }
}
void fragment(){
 float v=uv.y;
 float slant=v-abs(uv.x)*.17;
 // One vane is narrow and cuts the air, the other is broad. Barbs part here and there down to the shaft.
 float torn=smoothstep(.6,.72,cloud(vec2(slant*44.,mark.x*7.3)))*smoothstep(.15,.6,v);
 float body=smoothstep(-.02,.13,v)*sqrt(max(0.,1.-pow(v,5.)));
 float edge=body*(uv.x>0.?.5:1.)*(1.-.4*torn)+.05*(cloud(vec2(slant*120.,mark.x))-.5);
 float fit=abs(uv.x)/max(edge,.001);
 float vane=1.-smoothstep(.72,1.,fit);
 float n=cloud(vec2(uv.x*1.7+mark.x*5.1,v*9.*(1.3-mark.y*.2)));
 // Tips go first and turn to motes, the coverts last.
 float worn=fx.y*1.7-.65*(1.-v)-.12*mark.y;
 float held=smoothstep(worn-.12,worn+.12,n*.7+.3*cloud(uv*vec2(5.,23.)+mark.x));
 float mask=vane*held*(1.-.55*smoothstep(.55,1.,v)*(1.-smoothstep(.5,1.5,mark.y)));
 if(mask<.1)discard;
 float barbs=.72+.28*sin(slant*210.);
 float quill=exp(-square(uv.x*17.))*(1.-v);
 // The lower neighbour lies in the shade of the feather above.
 float shade=mix(.42,1.,smoothstep(-1.,.35,uv.x/max(body,.01)))*(.68+.32*v);
 // Light, not plumage: thin inside, burning along the vanes' edges, the shafts and the tips.
 float rim=smoothstep(.5,.98,fit);
 vec3 light=mix(vec3(.62,.2,.03),vec3(1.05,.55,.16),shade)*barbs*(.12+.4*v*v)*(.45+1.1*n)+vec3(1.9,1.15,.42)*(rim*rim*.95+quill)+vec3(1.5,.8,.24)*smoothstep(.55,1.,v)*.7;
 float k=mask*fx.w;
 if(worn_wings){
  // Gauze: clear in the vane, drawn by its edges and shafts, and fainter towards the tips.
  light=mix(vec3(.5,.2,.05),vec3(.95,.58,.22),shade)*barbs*(.1+.3*n)+vec3(1.9,1.25,.55)*(rim*rim*mix(.8,.26,step(.5,mark.y))*smoothstep(.12,.5,v)+quill*mix(.34,.1,step(.5,mark.y))*smoothstep(.05,.3,v))+vec3(1.3,.8,.32)*smoothstep(.5,1.,v)*.32;
  k*=mix(1.,.5,smoothstep(.35,1.,v))*mix(.85,1.,step(.5,mark.y));
 }
 ALBEDO=light*COLOR.rgb*k*.85;
 ALPHA=k*(worn_wings?.26:.62);
}
