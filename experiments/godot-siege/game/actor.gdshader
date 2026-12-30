// MultiMesh soldiers, heroes and their equipment share one atlas of animated positions and folded normals.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
#include "res://deeds/frames.gdshaderinc"
#include "res://relief.gdshaderinc"
#include "res://world/moon.gdshaderinc"
uniform bool single=false;
// Clips past the common four have lengths of their own.
uniform bool loose=false;
uniform vec3 tint=vec3(1.);
uniform sampler2D glow_mask : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map : filter_linear_mipmap_anisotropic;
uniform float glow_power=0.0;
uniform sampler2D bumps : hint_normal, filter_linear_mipmap_anisotropic;
// The model brings its own finish: roughness scale, what metal takes from it, the least there is, metal scale.
uniform bool finished=false;
uniform bool relief=false;
uniform vec4 finish=vec4(1.,0.,.05,1.);
// Stones, veins and melt found by colour in the painting (native/bastion/tools/skins.mjs).
uniform vec4 shine_by=vec4(0.);
uniform vec4 shine_edge=vec4(1.,2.,1.,2.);
uniform vec3 shine_gate=vec3(0.);
uniform vec4 shine_hue=vec4(0.);
uniform vec2 shine_light=vec2(0.);
global uniform float dusk;
uniform float pose=0.0;
uniform float backtime=0.0;
// From pose 100 on the player and the rest of the army can spin at different speeds.
uniform bool whirls=false;
uniform vec4 whirl=vec4(0.);
// Awakened heroes (native/bastion/client/hero/form): where each stands, how far he is awake, the clock.
uniform bool rises=false;
uniform vec4 risen[4];
uniform vec3 risen_hue=vec3(0.);
// The colour his armour takes on while he is awake, and how much of it.
uniform vec4 risen_dye=vec4(0.);
// Forged gear of the heroes: where each stands, the light of this piece, the light behind his visor.
uniform bool gleams=false;
uniform bool blade=false;
uniform vec4 forged[4];
uniform mat4 visor=mat4(1.);
uniform vec3 gleam_hue=vec3(0.);
varying flat vec2 gleam;
varying flat vec2 awake;
varying vec3 still;
varying float hit;
varying float little;
varying float status;
varying vec3 local;
// How much of the frame a body leaves is still there at the end of a step, and what that step takes away, in sixths.
const vec2 FADE[7]=vec2[](vec2(0.),vec2(3.,3.),vec2(0.,3.),vec2(4.5,1.5),vec2(3.,1.5),vec2(1.5,1.5),vec2(0.,1.5));
float speck(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 n=i.x+i.y*57.+i.z*113.+vec4(0.,57.,113.,170.);
 vec4 a=mix(fract(sin(n)*43758.5),fract(sin(n+1.)*43758.5),f.x);
 return mix(mix(a.x,a.y,f.y),mix(a.z,a.w,f.y),f.z);
}
void read_pose(int id,float key,float shear,vec4 grip,out vec3 point,out vec3 normal){
 int f = int(key);
 float t=fract(key);
 int nf=t>0.001?f+1:f;
 vec4 here=frame(id,f);
 vec4 next=nf==f?here:frame(id,nf);
 point=mix(here.xyz,next.xyz,t);
 normal=normalize(mix(unfold(here.w),unfold(next.w),t));
#ifdef RIGID_SWINGS
 swing(f,t,here,next,grip,point,normal);
#endif
 if(!single){
  // The number beside the matrix (src/view/blend.rs): an old frame in eighths, sixteen notes below it.
  int note=int(round(shear*1e7));
  int fade=note&7;
  if(fade>0&&fade<7){
   float left=(FADE[fade].x+FADE[fade].y*backtime)/6.;
   float was=float(note>>4)*.125;
   int w=int(was);
   vec4 old=frame(id,w);
   vec3 at=old.xyz;
   vec4 then=fract(was)>.01?frame(id,w+1):old;
   at=mix(at,then.xyz,fract(was));
   vec3 before=unfold(old.w);
#ifdef RIGID_SWINGS
   swing(w,fract(was),old,then,grip,at,before);
#endif
   normal=normalize(mix(normal,before,left));
   point=mix(point,at,left);
  }
 }
}
void move_between_steps(mat4 model,vec2 shift,inout vec3 point,inout vec3 normal){
 if(!single){
  // It turns between two steps as well (src/view/blend.rs): the whole of the last turn, in thousandths.
  float turned=-model[1][0]*1e3*backtime;
  if(turned!=0.){
   mat2 back=mat2(vec2(cos(turned),-sin(turned)),vec2(sin(turned),cos(turned)));
   point.xz=back*point.xz;
   normal.xz=back*normal.xz;
  }
  vec3 delta=vec3(shift.x,0.,shift.y);
  point+=transpose(mat3(model))*delta*backtime/max(.001,dot(model[0].xyz,model[0].xyz));
  // A body that leaps or digs carries its climb of the last step beside its scale.
  float climb=model[0][1];
  if(climb!=0.)point.y+=climb*(backtime-point.x)/model[1][1];
  point.y-=model[2][1]*point.z/model[1][1];
 }
}
void vertex(){
 float encoded=single?0.:INSTANCE_CUSTOM.w;
 // Frames the clip moved in the last step, in sixteenths. Limbs glide between two steps just as the body does.
 float pace=floor(encoded/512.);
 encoded-=pace*512.;
 // From 64 on the clip ran backwards.
 if(pace>=64.)pace=64.-pace;
 float key = single ? pose : INSTANCE_CUSTOM.x;
 if(!single){
  float first=floor(key/20.)*20.;
  float past=key-pace*.0625*backtime;
  key=past>=first||loose&&key>=80.?past:(first==0.||first==60.||whirls&&first==100.?past+19.:first);
 }
 vec4 grip=vec4(1.,0.,1.,0.);
#ifdef GLOVES
 grip=COLOR;
#endif
 read_pose(VERTEX_ID,key,MODEL_MATRIX[2][1],grip,VERTEX,NORMAL);
 if(whirls&&!single&&key>=100.){
  vec2 off=abs(MODEL_MATRIX[3].xz-whirl.xy);
  float turn=(max(off.x,off.y)<.3?whirl.z:whirl.w)-atan(MODEL_MATRIX[2].x,MODEL_MATRIX[2].z);
  mat2 round_by=mat2(vec2(cos(turn),-sin(turn)),vec2(sin(turn),cos(turn)));
  VERTEX.xz=round_by*VERTEX.xz;
  NORMAL.xz=round_by*NORMAL.xz;
 }
 local=VERTEX;
 awake=vec2(0.);
 if(rises&&!single){
  for(int i=0;i<4;i++)if(risen[i].z>0.&&distance(risen[i].xy,MODEL_MATRIX[3].xz)<.05)awake=risen[i].zw;
  if(awake.x>0.)still=frame(VERTEX_ID,60).xyz;
 }
 gleam=vec2(0.);
 if(gleams&&!single){
  for(int i=0;i<4;i++)if(forged[i].z+forged[i].w>0.&&distance(forged[i].xy,MODEL_MATRIX[3].xz)<.3)gleam=forged[i].zw;
  if(gleam.x+gleam.y>0.)still=frame(VERTEX_ID,60).xyz;
 }
 move_between_steps(MODEL_MATRIX,INSTANCE_CUSTOM.yz,VERTEX,NORMAL);
 moon_facing=single?0.:moon_side(MODEL_NORMAL_MATRIX,NORMAL);
 // A list cut to the camera carries each soldier's own number. A full list keeps its order.
 float slot=floor(encoded/16.);
 encoded-=slot*16.;
 if(slot<.5)slot=float(1+INSTANCE_ID%16);
 status=floor(encoded*.5);
 hit=encoded-2.*status;
 little=single?1.:mix(.78,1.15,fract(slot*.618));
}
void hero_light(bool ash,vec3 normal,vec3 eye_dir,float metal,inout vec3 color,inout vec3 light){
 if(gleam.x+gleam.y>0.&&!ash){
  // An awakened body has a light of its own.
  float own_share=1.-.8*awake.x;
  float rim=1.-abs(dot(normal,eye_dir));
  rim*=rim;
  if(blade){
   // Light runs down the edge and leaves the metal between its own colour. From the second tier on it gathers in bands.
   float bands=pow(sin(still.y*12.)*.5+.5,5.)*max(0.,gleam.x-.26)*2.4;
   light+=gleam_hue*.62*own_share*gleam.x*.67*(rim*sqrt(rim)*.8+.012)*(1.+bands);
  }else{
   // Steel carries it. Cloth and skin hardly do.
   vec3 eye=(visor*vec4(still,1.)).xyz;
   float lit=1.-smoothstep(.008,.036,length(vec3(abs(eye.x)-.038,eye.y*2.85,eye.z*.92)));
   light+=gleam_hue*.62*own_share*(rim*rim*gleam.x*gleam.x*.24*(.3+.7*metal)
    +lit*gleam.y*(.44+1.48*max(0.,gleam.y-.68)/.32));
  }
 }
 if(awake.x>0.){
  // His power runs through the joints of what he wears and stands off its edges.
  vec3 bent=still+.05*vec3(speck(still*17.),speck(still*17.+9.),speck(still*17.+31.));
  float n=speck(bent*vec3(13.,8.,13.))*.7+speck(bent*vec3(41.,33.,41.)+5.)*.3;
  // Hair cracks, and only here and there.
  float some=smoothstep(.5,.72,speck(still*vec3(4.3,3.1,4.3)+3.));
  float seam=(smoothstep(.014,.002,abs(n-.5))+.22*smoothstep(.06,.0,abs(n-.5)))*some;
  float tide=.35+.65*smoothstep(-.3,.9,sin(still.y*5.-awake.y*2.1+n*5.));
  float edge=pow(1.-abs(dot(normal,eye_dir)),3.);
  float own_light=dot(light,vec3(.4,.4,.4));
  light=mix(light,risen_hue*own_light*1.25,awake.x*.85)+risen_hue*(seam*tide*.95+edge*.3)*awake.x;
  color*=1.-.12*awake.x;
  color=mix(color,(.35*color+.65*dot(color,vec3(.34,.42,.24)))*risen_dye.rgb,risen_dye.a*awake.x);
 }
}
void status_light(vec3 p,vec3 normal,vec3 eye_dir,inout vec3 color,inout vec3 light){
 float rim=pow(max(0.,1.-abs(dot(normal,eye_dir))),2.);
 if(status<2.5){
  color=mix(p,p*.62+vec3(.04,.19,.31),status*.38);
  light+=vec3(.03,.24,.44)*(.16+rim)*status;
 }else if(status<3.5){
  // Charred cloth keeps its texture. Embers crawl through the seams from the ground up.
  float n=speck(local*vec3(5.3,6.1,5.3))*.6+speck(local*vec3(15.,17.,15.))*.4;
  float grit=speck(local*vec3(43.,47.,43.));
  // Broken coals along the rim of the char. A clean rim would draw loops on the skin.
  float rag=n+(grit-.5)*.22;
  float seam=smoothstep(.5,.56,rag)*(1.-smoothstep(.57,.68,rag))*smoothstep(.5,.8,speck(local*vec3(23.,19.,23.)+7.));
  color=p*mix(.72,.2,smoothstep(.4,.6,n));
  light=p*.02+vec3(1.55,.3,.03)*seam*.75+vec3(.5,.09,.01)*rim*.3;
 }else{
  color*=vec3(.47,.79,1.21);
  light+=vec3(.045,.38,.74)*rim;
 }
}

void fragment(){
 // Seven: it goes to ash from the crown down, as far as `hit` says.
 bool ash=status>6.5;
 float coal=0.;
 if(ash){
  float n=speck(local*vec3(6.,8.,6.))*.5+speck(local*vec3(21.,25.,21.))*.3+speck(local*vec3(57.,61.,57.))*.2;
  float over=mix(2.,-.42,hit)-local.y+(n-.5)*.7;
  if(over<0.)discard;
  coal=1.-smoothstep(0.,.1,over);
  coal+=.3*(1.-smoothstep(.05,.5,over));
 }
 vec3 own=texture(paint,UV).rgb;
 float stone=0.;
 if(shine_light.x>0.){
  vec3 gate=own*shine_gate;
  stone=smoothstep(shine_edge.x,shine_edge.y,dot(own,shine_by.xyz)+max(own.g,own.b)*shine_by.w)
   *smoothstep(shine_edge.z,shine_edge.w,max(gate.r,max(gate.g,gate.b)));
 }
 vec3 p=(shine_hue.w==1.?mix(own,shine_hue.rgb*own.b*.5,stone):own)*tint*(relief?1.:little);
 vec3 posed_normal=normalize(NORMAL);
 ALBEDO=p;
 ROUGHNESS=.69;
 METALLIC=.13;
 EMISSION=p*(single?.12:0.);
 if(ash){
  ALBEDO=mix(p,vec3(.03,.027,.026),min(1.,coal*1.4));
  EMISSION+=vec3(1.5,.24,.03)*coal*coal*smoothstep(.5,.75,speck(local*vec3(71.,63.,71.)));
 }else if(hit>0.){
  // A blow runs along the edges of the body. It never paints the whole of it.
  float bend=1.-abs(dot(normalize(NORMAL),normalize(VIEW)));
  EMISSION+=vec3(.8,.15,.05)*hit*(bend*bend*bend*bend*.55+.004);
 }
 if(finished){
  vec3 surface=texture(surface_map,UV).rgb;
  ROUGHNESS=clamp(surface.g*finish.x*(1.-finish.y*smoothstep(.12,.9,surface.b)),finish.z,1.);
  METALLIC=surface.b*finish.w;
  // Keep grain and cloth folds visible under broad highlights. Preserve polished metal and wet surfaces.
  SPECULAR=mix(.17,.5,max(METALLIC,1.-smoothstep(.42,.81,ROUGHNESS)));
  if(relief)NORMAL=relief_normal(dFdx(VERTEX),dFdy(VERTEX),UV,posed_normal,texture(bumps,UV).xy*2.-1.,0.);
  vec3 light=shine_hue.w==2.?shine_hue.rgb:(shine_hue.w==1.?shine_hue.rgb*own.b:own);
  EMISSION+=light*stone*(shine_light.x+shine_light.y*dusk);
 }
 if(glow_power>0.)EMISSION+=texture(glow_mask,UV).rgb*glow_power;
 if(gleam.x+gleam.y>0.||awake.x>0.)hero_light(ash,normalize(NORMAL),normalize(VIEW),METALLIC,ALBEDO,EMISSION);
 if(status>.5&&!ash)status_light(p,normalize(NORMAL),normalize(VIEW),ALBEDO,EMISSION);
 EMISSION+=moon_edge(posed_normal,VIEW,ALBEDO);
}
