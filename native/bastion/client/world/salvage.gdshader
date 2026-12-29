// War relics and forest undergrowth share a surface. Wind catches the loose cloth below the crossbar only.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://world/salvage.gdshaderinc"
#include "res://world/prop_surface.gdshaderinc"
uniform float seconds;
uniform int bend;
uniform bool exhibit;
varying float visible_ground;
varying float foot;
varying float snow;
void vertex(){
 vec3 anchor=MODEL_MATRIX[3].xyz;
 visible_ground=exhibit?1.:shade(anchor.xz);
 foot=smoothstep(0.,.22,VERTEX.y);
 snow=dot(NORMAL,vec3(0.,1.,0.));
 float wind=dot(anchor.xz,vec2(.53,.37));
 if(bend==1){
  float drop=clamp(.79-VERTEX.y,0.,1.);
  float free_=smoothstep(.032,.11,VERTEX.x+.233-.235*VERTEX.y);
  VERTEX.z+=free_*drop*(.072*sin(3.1*seconds+wind-drop*5.+VERTEX.x*11.)+.022*sin(seconds*6.3-drop*9.));
 }else if(bend>1){
  float t=clamp(VERTEX.y,0.,1.);
  VERTEX.xz+=vec2(.073,.028)*t*t*sin(seconds*2.2+wind+VERTEX.z*4.);
 }
 VERTEX*=step(.02,visible_ground);
}
void fragment(){
 if(visible_ground<.02)discard;
 vec3 map=texture(painted,UV).rgb;
 vec2 rm=texture(polish,UV).gb;
 float sky=UV2.x;
 if(foliage)map=leaf_colour(map,sky);
 if(tundra)map=mix(map,vec3(.35,.4,.45),smoothstep(.45,.99,snow)*.69);
 vec3 response=surface_response(rm,sky,rainy?1.:0.);
 ALBEDO=map*visible_ground*mix(.68,1.,foot)*mix(.82,1.,sky);
 AO=mix(.54,1.,sky);
 ROUGHNESS=response.x;
 SPECULAR=response.y*visible_ground;
 METALLIC=response.z;
 NORMAL=relief_normal(VERTEX,NORMAL,UV,finish.w);
 if(foliage){
  float leaf=chlorophyll(map);
  BACKLIGHT=ALBEDO*vec3(.42,.54,.34)*leaf;
  ALBEDO*=1.+.16*leaf;
 }
}
