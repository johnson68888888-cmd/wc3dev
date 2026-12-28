// One texel per vertex pose: the position, and the normal folded into the bits of the fourth half float. MultiMesh data carries the clip and interpolation delta.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D poses : filter_nearest, repeat_disable;
uniform int rows;
uniform int width;
uniform bool single=false;
// Clips past the common four have lengths of their own.
uniform bool loose=false;
uniform vec3 tint=vec3(1.);
uniform sampler2D glow_mask : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map : filter_linear_mipmap_anisotropic;
uniform float glow_power=0.0;
uniform float pose=0.0;
uniform float backtime=0.0;
varying float hit;
varying float little;
varying float status;
varying vec3 local;
float speck(vec3 p){
 vec3 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 vec4 n=i.x+i.y*57.+i.z*113.+vec4(0.,57.,113.,170.);
 vec4 a=mix(fract(sin(n)*43758.5),fract(sin(n+1.)*43758.5),f.x);
 return mix(mix(a.x,a.y,f.y),mix(a.z,a.w,f.y),f.z);
}
vec4 frame(int i,int slot){
 return texelFetch(poses,ivec2(i%width, i/width + slot*rows),0);
}
vec3 unfold(float w){
 uint bits=packHalf2x16(vec2(w,0.))&65535u;
 uint code=(bits&32767u)-1024u+(bits>>15u)*30720u;
 vec2 e=vec2(float(code/247u),float(code%247u))/123.-1.;
 vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
 float t=max(-n.z,0.);
 n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
void vertex(){
 float encoded=single?0.:INSTANCE_CUSTOM.w;
 // Frames the clip moved in the last step, in sixteenths. Limbs glide between two steps just as the body does.
 float pace=floor(encoded/512.);
 encoded-=pace*512.;
 float key = single ? pose : INSTANCE_CUSTOM.x;
 if(!single){
  float first=floor(key/20.)*20.;
  float past=key-pace*.0625*backtime;
  key=past>=first||loose&&key>=80.?past:(first==0.||first==60.?past+19.:first);
 }
 int f = int(key);
 float t=fract(key);
 int nf=t>0.001?f+1:f;
 vec4 here=frame(VERTEX_ID,f);
 vec4 next=nf==f?here:frame(VERTEX_ID,nf);
 VERTEX=mix(here.xyz,next.xyz,t);
 NORMAL=normalize(mix(unfold(here.w),unfold(next.w),t));
 local=VERTEX;
 if(!single){
  vec3 delta=vec3(INSTANCE_CUSTOM.y,0.,INSTANCE_CUSTOM.z);
  VERTEX+=transpose(mat3(MODEL_MATRIX))*delta*backtime/max(.001,dot(MODEL_MATRIX[0].xyz,MODEL_MATRIX[0].xyz));
 }
 // A list cut to the camera carries each soldier's own number. A full list keeps its order.
 float slot=floor(encoded/16.);
 encoded-=slot*16.;
 if(slot<.5)slot=float(1+INSTANCE_ID%16);
 status=floor(encoded*.5);
 hit=encoded-2.*status;
 little=single?1.:mix(.78,1.15,fract(slot*.618));
}
void fragment(){
 vec3 p=texture(paint,UV).rgb*tint*little;
 if(!single){
  // Pale plate keeps its shape in a dense line: the brightest paint is held down and the legs fall into shade.
  float peak=max(p.r,max(p.g,p.b));
  p*=mix(1.,.4,smoothstep(.2,.8,peak))*mix(.5,1.06,smoothstep(.05,1.45,local.y));
 }
 ALBEDO=p;
 ROUGHNESS=.69;
 METALLIC=.13;
 EMISSION=p*(single?.12:.06)+vec3(.13,.028,.014)*hit;
 if(glow_power>0.){
  vec3 surface=texture(surface_map,UV).rgb;
  ROUGHNESS=max(.22,surface.g);
  METALLIC=surface.b;
  EMISSION+=texture(glow_mask,UV).rgb*glow_power;
 }
 if(status>.5){
  float rim=pow(max(0.,1.-abs(dot(normalize(NORMAL),normalize(VIEW)))),2.);
  if(status<2.5){
   ALBEDO=mix(p,p*.62+vec3(.04,.19,.31),status*.38);
   EMISSION+=vec3(.03,.24,.44)*(.16+rim)*status;
  }else if(status<3.5){
   // Charred cloth keeps its texture. Embers crawl through the seams from the ground up.
   float n=speck(local*vec3(5.3,6.1,5.3))*.6+speck(local*vec3(15.,17.,15.))*.4;
   float seam=smoothstep(.53,.74,n);
   float low=1.-smoothstep(.2,1.9,local.y);
   ALBEDO=p*mix(.78,.26,smoothstep(.36,.62,n));
   EMISSION=p*.03+vec3(1.7,.36,.04)*seam*(.2+.7*low)+vec3(.5,.09,.01)*rim*.35;
  }else{
   ALBEDO*=vec3(.47,.79,1.21);
   EMISSION+=vec3(.045,.38,.74)*rim;
  }
 }
}
