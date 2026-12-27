// World-aligned texture blending. The rock face uses the original 2.4 m relief tile and its authored normals.
shader_type spatial;
render_mode cull_disabled;
#include "res://world/ground.gdshaderinc"
#include "res://hero/grain.gdshaderinc"
#include "res://world/turf.gdshaderinc"
uniform sampler2D stone : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D rough : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D bed : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform vec2 keep;
uniform vec3 haze : source_color;
varying vec3 p;
varying vec3 facing;
varying float edge;
void vertex(){
 p=VERTEX;
 // Slope of the plain grid, rock faces included. The vertex normal leaves those out.
 vec4 cross_of=vec4(elevation(p.xz-vec2(1.,0.)),elevation(p.xz+vec2(1.,0.)),elevation(p.xz-vec2(0.,1.)),elevation(p.xz+vec2(0.,1.)));
 facing=normalize(vec3(cross_of.x-cross_of.y,2.,cross_of.z-cross_of.w));
 vec4 gap=abs(cross_of-p.y);
 edge=step(.35,max(max(gap.x,gap.y),max(gap.z,gap.w)));
}
void fragment(){
 vec2 x=p.xz;
 float beyond=max(abs(x.x),abs(x.y))-span*.5;
 vec4 zones=texture(slopes,map_uv(x))*(1.-smoothstep(-1.,5.,beyond));
 float broad=turbulence(x*.088);
 float herbs=turbulence(x*.54+3.);
 vec2 warp=vec2(broad,herbs)-.5;
 vec2 q=mat2(vec2(.6,.8),vec2(-.8,.6))*x+.48*warp;
 vec4 top=meadow_and_earth(x,.37+.83*(broad-.36)-.3*zones.b,broad,herbs);
 vec3 ground=top.rgb*mix(vec3(1.),vec3(.68,.56,.5),zones.b);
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
  vec3 snow=mix(vec3(.125,.172,.222),vec3(.225,.28,.335),smoothstep(.15,.87,broad+.49*(herbs-.5)+.36*top.a));
  ground=mix(ground,snow,clamp(.84+.3*(herbs-.5)-.3*zones.b-.22*(top.a-.5),0.,1.));
  cliff=mix(cliff*vec3(.66,.81,.95),snow,smoothstep(.47,.84,facing.y+rock.b*.17));
 }
 float wet=smoothstep(.07,.62,zones.r+.16*warp.y);
 ground=mix(ground,texture(bed,q*.24).rgb*vec3(.62,.63,.54),wet);
 vec2 near_base=abs(x-keep);
 float apron=max(near_base.x,near_base.y);
 float grit=1.-smoothstep(2.41,3.9,apron+.81*warp.y);
 vec3 stones=texture(road,x*.61).rgb;
 ground=mix(ground,stones*stones*(tundra?.66:.39),grit*.87);
 // Worn, stony earth along the lip and shade gathered at the foot of a rock face.
 if(edge>0.){
  vec4 round_about=vec4(elevation(x+vec2(.8,.8)),elevation(x+vec2(-.8,.8)),elevation(x+vec2(.8,-.8)),elevation(x+vec2(-.8,-.8)))-p.y;
  float low=min(min(round_about.x,round_about.y),min(round_about.z,round_about.w));
  float high=max(max(round_about.x,round_about.y),max(round_about.z,round_about.w));
  float level=smoothstep(.8,.95,face.y)*(1.-wet);
  float crumbs=grain(x*5.3);
  float lip=smoothstep(.35,1.25,-low+(herbs-.5)*1.3+(crumbs-.5)*.7)*level;
  vec3 rubble=texture(stone,q*.31).rgb*(tundra?vec3(.5,.6,.7):vec3(.62,.58,.5));
  ground=mix(ground,mix(ground*(tundra?vec3(.7,.76,.82):vec3(.72,.6,.5)),rubble,smoothstep(.4,.85,crumbs)*.75),lip*.8);
  ground*=1.-.42*smoothstep(.2,1.9,high)*level;
 }
 ground=mix(ground,cliff*1.1,stone_mix);
 float near=1.-smoothstep(34.,78.,length(VERTEX));
 NORMAL=raised(NORMAL,VERTEX,top.a,.085*near*(1.-stone_mix)*(1.-wet)*(tundra?.4:1.));
 float vision_light=shade(x);
 // Past the playable edge the land recedes into haze instead of ending in a void.
 float remote=smoothstep(4.,78.,beyond);
 vision_light*=1.-remote;
 ALBEDO=ground*(rainy?.79:1.)*vision_light;
 EMISSION=vec3(.003,.004,.006)*(1.-vision_light)+haze*remote;
 ROUGHNESS=rainy?mix(.44,.8,herbs):.95;
 SPECULAR=vision_light*(rainy?.13:.075);
}
