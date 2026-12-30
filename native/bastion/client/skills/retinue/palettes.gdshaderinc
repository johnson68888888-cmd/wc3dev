// Shared by opaque skin and its dissolving surface. Each colour lane packs a row and a ten-bit gain.
uniform sampler2D joint_rows:filter_linear,repeat_disable;
uniform vec2 texel=vec2(0.);
uniform int style=0;

mat4 bone(float joint,float row){
 vec2 coord=vec2(floor(joint)*3.+.5,row+.5)*texel;
 vec2 d=vec2(texel.x,0.);
 return mat4(textureLod(joint_rows,coord,0.),textureLod(joint_rows,coord+d,0.),
  textureLod(joint_rows,coord+2.*d,0.),vec4(0.))*(fract(joint)*2.);
}
mat4 skin(vec4 ids,float at){
 mat4 m=bone(ids.x,at)+bone(ids.y,at);
 if(fract(ids.z)>.0001)m+=bone(ids.z,at);
 if(fract(ids.w)>.0001)m+=bone(ids.w,at);
 return m;
}

mat4 blend_skin(vec4 ids,inout vec4 event,float weight){
 mat4 m=skin(ids,event.x);
 if(event.w<0.){
  vec2 lanes=vec2(-1.-event.w,weight*16777216.);
  vec2 row=floor(lanes/1024.)/32.;
  vec2 gain=mod(lanes,1024.)/1023.;
  m*=max(0.,1.-gain.x-gain.y);
  if(gain.x>0.)m+=gain.x*skin(ids,row.x);
  if(gain.y>0.)m+=gain.y*skin(ids,row.y);
  event.w=floor(event.z*.125);
  event.z=mod(event.z,8.);
 }
 return m;
}

// Follow the actual material boundary. Coordinates remain attached to individual bones during a crossfade.
float boundary(vec3 rest){
 float grain=field(rest*16.94)*.71+cloud((rest.xy+rest.z*.26)*91.)*.29;
 if(style==4)return grain*.226+.774*clamp(rest.y+abs(rest.x)*.137,.0,1.);
 return grain*.49+.51*clamp(rest.y,.0,1.);
}
