// Solid surfaces from the game's rock, ice-spire and iron-shield assets.
shader_type spatial;
render_mode cull_disabled;
uniform sampler2D paint : source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D shine : source_color,filter_linear_mipmap_anisotropic;
uniform int family=0;
varying vec4 fx;
varying float y;
void vertex(){
 fx=INSTANCE_CUSTOM;
 y=VERTEX.y+.5;
}
void fragment(){
 vec3 diffuse=texture(paint,UV).rgb;
 float rim=pow(max(0.,1.-abs(dot(normalize(NORMAL),normalize(VIEW)))),2.5);
 ALBEDO=diffuse;
 ROUGHNESS=.82;
 METALLIC=.14;
 if(family==1){
  ALBEDO=mix(diffuse*vec3(.38,.92,1.4),vec3(.15,.48,.77),.35);
  EMISSION=vec3(.09,.47,.87)*(.21+.61*rim+max(y,0.)*(.24+fx.x))*fx.y;
  METALLIC=.35;
  ROUGHNESS=.23;
 }else if(family==2){
  ALBEDO=diffuse*vec3(1.32,1.26,1.18);
  METALLIC=.54;
  ROUGHNESS=.35;
  EMISSION=texture(shine,UV).rgb*(3.7+fx.x*3.)+vec3(.47,.27,.065)*rim*fx.x;
 }else{
  ALBEDO*=.67;
  EMISSION=vec3(.84,.18,.032)*max(0.,1.-y)*fx.x;
 }
}
