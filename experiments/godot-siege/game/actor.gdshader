// Two rows per vertex pose, one position and one normal. MultiMesh data carries the clip and interpolation delta.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D poses : filter_nearest, repeat_disable;
uniform int rows;
uniform int width;
uniform bool single=false;
uniform vec3 tint=vec3(1.);
uniform sampler2D glow_mask : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map : filter_linear_mipmap_anisotropic;
uniform float glow_power=0.0;
uniform float pose=0.0;
uniform float backtime=0.0;
varying float hit;
varying float little;
varying float status;
vec3 frame(int i,int slot,int row){
 return texelFetch(poses,ivec2(i%width, i/width + (2*slot+row)*rows),0).rgb;
}
void vertex(){
 float key = single ? pose : INSTANCE_CUSTOM.x;
 int f = int(key);
 float t=fract(key);
 int nf=t>0.001?f+1:f;
 VERTEX=mix(frame(VERTEX_ID,f,0),frame(VERTEX_ID,nf,0),t);
 NORMAL=normalize(mix(frame(VERTEX_ID,f,1),frame(VERTEX_ID,nf,1),t));
 if(!single){
  vec3 delta=vec3(INSTANCE_CUSTOM.y,0.,INSTANCE_CUSTOM.z);
  VERTEX+=transpose(mat3(MODEL_MATRIX))*delta*backtime/max(.001,dot(MODEL_MATRIX[0].xyz,MODEL_MATRIX[0].xyz));
 }
 float encoded=single?0.:INSTANCE_CUSTOM.w;
 status=floor(encoded*.5);
 hit=encoded-2.*status;
 little=single?1.:mix(.78,1.15,fract(float(INSTANCE_ID)*.618));
}
void fragment(){
 vec3 p=texture(paint,UV).rgb*tint*little;
 ALBEDO=p;
 ROUGHNESS=.69;
 METALLIC=.13;
 EMISSION=p*(single?.12:.06)+vec3(.26,.09,.03)*hit;
 if(glow_power>0.){
  vec3 surface=texture(surface_map,UV).rgb;
  ROUGHNESS=max(.22,surface.g);
  METALLIC=surface.b;
  EMISSION+=texture(glow_mask,UV).rgb*glow_power;
 }
 if(status>.5){
  float rim=pow(1.-abs(dot(normalize(NORMAL),normalize(VIEW))),2.);
  if(status<2.5){
   ALBEDO=mix(p,p*.62+vec3(.04,.19,.31),status*.38);
   EMISSION+=vec3(.03,.24,.44)*(.16+rim)*status;
  }else if(status<3.5){
   EMISSION+=vec3(.65,.115,.008)*(.15+rim);
  }else{
   ALBEDO*=vec3(.47,.79,1.21);
   EMISSION+=vec3(.045,.38,.74)*rim;
  }
 }
}
