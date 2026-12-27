// World-aligned texture blending. The rock face uses the original 2.4 m relief tile and its authored normals.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://hero/grain.gdshaderinc"
uniform sampler2D grass : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D dirt : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D road : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D stone : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D rough : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D bed : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform vec2 keep;
varying vec3 p;
varying vec3 facing;
void vertex(){
 p=VERTEX;
 facing=NORMAL;
}
void fragment(){
 vec2 x=p.xz;
 vec4 zones=texture(slopes,map_uv(x));
 float broad=turbulence(x*.088);
 float herbs=turbulence(x*.54+3.);
 vec2 warp=vec2(broad,herbs)-.5;
 vec2 q=mat2(vec2(.6,.8),vec2(-.8,.6))*x+.48*warp;
 vec4 g=mix(texture(grass,q*.177),texture(grass,x*.14+warp*.129),.52);
 vec4 d=mix(texture(dirt,q*.21),texture(dirt,x*.254+warp*.07),.44);
 float fraction=smoothstep(.22,.7,broad*.81+.39*herbs+.29*(g.a-d.a)-.24*zones.b);
 vec3 meadow=min(g.rgb*g.rgb,vec3(.33,.42,.24))*vec3(.57,.62,.46);
 vec3 dust=min(d.rgb*d.rgb,vec3(.42,.38,.34))*vec3(.52,.55,.49);
 vec3 ground=mix(dust,meadow,fraction)*(.66+.49*herbs);
 ground*=mix(1.,.66,zones.b);
 ground=mix(ground,vec3(dot(ground,vec3(.29,.59,.12))),.18);
 vec3 face=normalize(cross(dFdx(p),dFdy(p)));
 face*=sign(face.y);
 float side=abs(face.x)+abs(facing.x)*.4-abs(face.z)-abs(facing.z)*.4;
 vec2 uv=vec2(mix(x.x,x.y,smoothstep(-.08,.08,side))/13.4,p.y/2.4);
 vec3 cliff=texture(stone,uv).rgb;
 vec3 rock=texture(rough,uv).rgb;
 float stone_mix=(1.-smoothstep(.52,.86,face.y))*smoothstep(-.04,.23,abs(sin(p.y*1.309))+.5*(rock.b-.5));
 vec2 bump=rock.xy*2.-1.;
 vec3 relief=mix(vec3(bump.x,bump.y,0.),vec3(0.,bump.y,bump.x),step(.0,side));
 vec3 wall=normalize(vec3(face.x,.5,face.z)+.61*relief);
 NORMAL=normalize(mix(NORMAL,(VIEW_MATRIX*vec4(wall,.0)).xyz,stone_mix*.86));
 if(tundra){
  vec3 snow=mix(vec3(.154,.219,.276),vec3(.37,.45,.51),smoothstep(.15,.87,broad+.49*(herbs-.5)+.36*g.a));
  ground=mix(ground,snow,.72+.19*herbs-.22*zones.b);
  cliff=mix(cliff*vec3(.66,.81,.95),snow,smoothstep(.47,.84,facing.y+rock.b*.17));
 }
 float wet=smoothstep(.07,.62,zones.r+.16*warp.y);
 ground=mix(ground,texture(bed,q*.24).rgb*vec3(.62,.63,.54),wet);
 vec2 near_base=abs(x-keep);
 float apron=max(near_base.x,near_base.y);
 float grit=1.-smoothstep(2.41,3.9,apron+.81*warp.y);
 vec3 stones=texture(road,x*.61).rgb;
 ground=mix(ground,stones*stones*(tundra?.66:.39),grit*.87);
 ground=mix(ground,cliff*1.1,stone_mix);
 float vision_light=shade(x);
 ALBEDO=ground*(rainy?.79:1.)*vision_light;
 EMISSION=vec3(.003,.004,.006)*(1.-vision_light);
 ROUGHNESS=rainy?.69:.94;
 SPECULAR=vision_light*(rainy?.13:.075);
}
