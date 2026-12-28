// A vertex of a baked body between two of its poses, and which way it looks.
uniform sampler2D poses:filter_nearest,repeat_disable;
uniform int rows;
uniform int width;
vec4 frame(int i,int slot){return texelFetch(poses,ivec2(i%width,i/width+slot*rows),0);}
vec3 unfold(float w){
 uint bits=packHalf2x16(vec2(w,0.))&65535u;
 uint code=(bits&32767u)-1024u+(bits>>15u)*30720u;
 vec2 e=vec2(float(code/247u),float(code%247u))/123.-1.;
 vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
 float t=max(-n.z,0.);
 n.xy-=t*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
vec3 posed(int id,float key,out vec3 n){
 int f=int(key);
 float t=fract(key);
 vec4 here=frame(id,f),next=frame(id,f+1);
 n=normalize(mix(unfold(here.w),unfold(next.w),t));
 return mix(here.xyz,next.xyz,t);
}
