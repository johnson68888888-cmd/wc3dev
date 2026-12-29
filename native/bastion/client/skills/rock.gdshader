// Dark fracture faces, grazing light on their edges and a trace of heat close to the point of contact.
shader_type spatial;
render_mode cull_disabled;
#include "res://rim.gdshaderinc"
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/palette.gdshaderinc"
#include "res://skills/fragments.gdshaderinc"
uniform sampler2D paint0:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D paint1:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D paint2:source_color,filter_linear_mipmap_anisotropic;
varying vec3 fx;
varying vec3 dye;
varying vec3 pos;
void vertex(){
 dye=COLOR.rgb;
 pos=VERTEX;
 vec4 data=INSTANCE_CUSTOM;
 int code=int(abs(data.x));
 int style=code%16/4;
 float kind=float(code%4);
 int n=textureSize(samples,0).x;
 int seed=int(data.z)%n;
 int j=int(UV2.x+.5)+stride*(int(data.z)/n);
 vec3 args=vec3(MODEL_MATRIX[0].x,MODEL_MATRIX[1].y,MODEL_MATRIX[2].z);
 vec3 root=MODEL_MATRIX[3].xyz;
 bool alive=j<code/16;
 Rock stone=Rock(vec3(0.),mat3(1.),vec3(0.),vec2(0.));
 if(alive){
  if(style==0)alive=scatter(stone,j,seed,data.y,data.w,args,kind);
  else if(style==1)alive=heave(stone,j,seed,data.y,args.x);
  else alive=ridge(stone,j,seed,data.y,data.w,args);
 }
 MODELVIEW_MATRIX=VIEW_MATRIX;
 MODELVIEW_NORMAL_MATRIX=mat3(VIEW_MATRIX);
 fx=vec3(kind,stone.detail.x,UV2.y);
 if(alive){
  vec3 at=root+stone.at;
  vec2 span=vec2(textureSize(terrain,0));
  vec2 coord=at.xz/span+.5;
  if(data.x<0.)coord=(floor(coord*span)+.5)/span;
  at.y=stone.at.y+textureLod(terrain,coord,0.).r;
  vec3 v=VERTEX+NORMAL*.024*(vl(pos.xz*6.+stone.detail.y)-.5);
  VERTEX=at+stone.turn*(v*stone.scale);
  NORMAL=normalize(stone.turn*(NORMAL/max(stone.scale,vec3(.000001))));
 }else{
  VERTEX=root;
 }
}
uniform vec3 soil=vec3(.041,.037,.043);
void fragment(){
 vec3 rock=fx.z<.5?texture(paint0,UV).rgb:(fx.z<1.5?texture(paint1,UV).rgb:texture(paint2,UV).rgb);
 float gray=dot(rock,vec3(.37,.52,.11));
 float grit=field(pos*6.1);
 float rim=pow(unit(rim_light(NORMAL,VIEW)),2.71);
 float seam=smoothstep(.7,.86,grit+cloud(pos.xz*27.)*.16);
 vec3 land=soil*(.34+.89*gray)*(.42+grit);
 ALBEDO=land;
 ROUGHNESS=.86;
 SPECULAR=.21;
 EMISSION=dye*(rim*.12+seam*.22)*fx.y*heat(fx.x);
}
