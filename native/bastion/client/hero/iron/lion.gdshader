// Closed, double-sided bronze moulding. Only the crest reaches welding heat.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://hero/iron/cinders.gdshaderinc"
uniform sampler2D bump:filter_linear_mipmap;
uniform sampler2D runes:source_color,filter_linear_mipmap;
varying vec4 heat;
varying vec3 tone;
varying vec3 face;
varying vec3 relief;

void vertex(){
 heat=INSTANCE_CUSTOM;
 tone=COLOR.rgb;
 relief=NORMAL;
 if(UV2.y<0.){
  vec3 glow;
  vec4 spark=cinder(UV2.x,tone.y,heat,glow);
  fire=glow;
  vec4 eye=MODELVIEW_MATRIX*vec4(spark.xyz,1.);
  eye.xy+=VERTEX.xy*spark.w*vec2(.55,1.+glow.y);
  POSITION=PROJECTION_MATRIX*eye;
  face=vec3(0.,0.,2.);
 }else{
  fire=vec3(0.);
  float rim=step(-.06,VERTEX.z);
  face=vec3(VERTEX.xy,mix(VERTEX.z,1.,rim));
  VERTEX.z=VERTEX.z*rim+.088-.84*VERTEX.x*VERTEX.x;
  vec2 cell=floor((UV2+vec2(.31,0.))*5.+vec2(.13,.38));
  float split=random2(cell+tone.y);
  float end=heat.w;
  vec2 middle=cell*.2+vec2(-.24,.024);
  VERTEX.xy=mix(VERTEX.xy,middle,end*.61);
  VERTEX+=end*vec3((middle.x+split-.5)*.92,.49*split-.57*end,.45*split);
  POSITION=PROJECTION_MATRIX*MODELVIEW_MATRIX*vec4(VERTEX,1.);
 }
}

vec3 moulding(vec2 p,vec2 uv,float wear,float strike){
 float angle=atan(p.x,.55-p.y);
 float phase=3.*angle+tone.y-heat.x*1.28;
 float drift=sin(phase+.73*sin(5.*angle+heat.x*.83))+.26*(wear-.5);
 float hot=smoothstep(.13,.91,drift);
 float leap=max(strike,.67*heat.w);
 float ember=mix(.091,1.,max(hot,leap));
 float lip=uv.x;
 float flank=step(1.5,abs(uv.y));
 float sky=.5+sign(uv.y)*(p.y-.55);
 float light=(.45+.36*sky+.36*wear+.13*lip)*(1.-.48*flank);
 vec3 bronze=mix(vec3(.1,.045,.015),vec3(.112,.032,.011),tone.z)*light;
 float white=tone.z*max(1.-smoothstep(.076,.15,heat.x),smoothstep(.43,.96,heat.z));
 vec3 orange=mix(vec3(.9,.32,.05),vec3(1.22,.185,.014),tone.z);
 vec3 gold=mix(vec3(1.48,.69,.224),vec3(1.47,1.21,.99),white);
 float burn=smoothstep(.45,1.,lip);
 float crest=smoothstep(.85,1.,lip);
 vec3 fireline=mix(orange,gold,crest*tone.z);
 return bronze+fireline*burn*ember*(.72+.43*wear);
}

vec4 lion(vec2 p,vec2 uv,float wear,float strike){
 vec2 ridge=texture(bump,uv).xy*2.-1.;
 float rune=dot(texture(runes,uv).rgb,vec3(.53,.34,.13));
 vec3 n=normalize(relief+vec3(ridge*.47,0.));
 float boss=1.-smoothstep(.106,.158,length((p-vec2(0.,.63))*vec2(1.07,.84)));
 float raised=-face.z-.1+.49*square(p.x)-.062;
 float rays=smoothstep(.001,.012,raised);
 float cut=smoothstep(.28,.61,length(n.xy-vec2(.98*p.x,0.)));
 float mark=max(boss,max(rays,unit(.74*cut+1.8*rune)));
 float sun=unit(.28+.89*n.y-.25*n.x);
 float glint=smoothstep(.44,.97,n.y+.42*abs(n.x)+.19*length(ridge));
 float shine=glint*(.54+.66*boss)+rune*.64;
 vec3 metal=mix(vec3(.024,.009,.004),vec3(.26,.104,.027),sun)*(.67+.61*wear);
 vec3 red=mix(vec3(.83,.259,.036),vec3(1.17,.49,.071),tone.z);
 vec3 bronze=metal+red*shine*(.72+.53*strike);
 float veil=.042+.074*wear;
 return vec4(mix(vec3(.21,.082,.024),bronze,mark),mix(veil,.93,mark)*tone.x);
}

void fragment(){
 if(face.z>1.5){
  ALBEDO=mix(vec3(1.14,.23,.024),vec3(1.65,.59,.095),.65*tone.z+.35*fire.x);
  ALPHA=fire.z*(1.-smoothstep(.21,.52,length(UV-.5)));
 }else{
  vec2 p=face.xy;
  float grain=cloud(p*34.+tone.y);
  float pit=cloud(vec2(p.x*8.+tone.y,p.y*7.));
  float wear=smoothstep(.28,.79,.61*pit+.39*grain);
  float top=1.25*heat.y-.05-p.y+.23*(pit-.5);
  float strike=max(heat.z,1.-smoothstep(.0,.17,abs(top)));
  float live=smoothstep(-.037,.035,top)*(1.-smoothstep(.51,1.,heat.w));
  if(face.z>.5){
   if(!FRONT_FACING)discard;
   ALBEDO=moulding(p,UV,wear,strike);
   ALPHA=live;
  }else{
   vec4 stamp=lion(p,UV,wear,strike);
   ALBEDO=stamp.rgb;
   ALPHA=live*stamp.a;
  }
 }
}
