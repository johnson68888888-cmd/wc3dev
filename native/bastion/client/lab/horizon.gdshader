// A low band of moonlight on the cloud deck behind the dark stage.
shader_type sky;
#include "res://skills/fibre.gdshaderinc"
uniform float mist=1.;
uniform bool plain=false;
uniform bool marine=false;
uniform vec3 backdrop=vec3(.03,.052,.072);
void sky(){
 vec3 d=EYEDIR;
 vec2 coord=d.xz/max(.065,d.y+.17);
 vec2 sky_uv=d.xz*1.78+coord*.37;
 float high_cloud=surf(sky_uv+cloud(sky_uv*1.89));
 float low_cloud=surf(sky_uv*2.46+vec2(1.,high_cloud*.41));
 float curl=pow(clamp(ridges(sky_uv*3.16+2.*low_cloud),.0,1.),5.);
 float light=pow(unit(1.-abs(d.y-.13)),4.);
 float edge=smoothstep(.26,.79,high_cloud*.59+low_cloud*.41);
 float lit=light*(.041+.22*edge+.036*curl);
 COLOR=vec3(.396,.403,.52)*(.009+lit)*mist;
 if(plain){
  float high=smoothstep(.0,.39,max(.0,d.y));
  float band=.64+.73*surf(d.xy*vec2(3.2,7.8)+d.z*2.17);
  vec3 strip=backdrop.rgb*mix(1.,.26,high);
  COLOR=strip*mix(1.,band,smoothstep(.0,.09,d.y));
  if(marine){
   vec2 banks=vec2((d.x+.29*d.z)*5.1,d.y*19.);
   float storm=surf(banks+high_cloud*1.31);
   float bank_light=smoothstep(.21,.781,.51*storm+.49*low_cloud+.19*(curl-.31));
   vec3 blue=mix(vec3(.56,.79,.89),vec3(1.176,1.37,1.311),bank_light);
   COLOR*=mix(vec3(1.),blue,smoothstep(.0,.081,d.y));
  }
 }
}
