// Recover a lifted slab's tilt and shade its exposed soil and rock layers.
#include "res://world/layers.gdshaderinc"
#include "res://hero/iron/shard.gdshaderinc"
uniform sampler2D fibre:filter_linear_mipmap,repeat_enable;
uniform sampler2D weights:filter_linear,repeat_disable;
uniform sampler2D realm:filter_linear,repeat_disable;
uniform float wide=256.;
// The square before the keep is painted apart from the roads.
uniform vec2 square;
uniform float span=0.;
uniform bool tundra=false;
uniform bool rainy=false;
#include "res://world/turf.gdshaderinc"
varying vec2 rest;
varying float deep;
varying float thick;
varying flat float heat;
varying flat mat3 lean;
mat3 slab_tilt(mat4 model,float yaw){
 mat3 turn=mat3(normalize(model[0].xyz),normalize(model[1].xyz),normalize(model[2].xyz));
 return turn*mat3(vec3(cos(yaw),0.,sin(yaw)),vec3(0.,1.,0.),vec3(-sin(yaw),0.,cos(yaw)));
}
struct Strata {
 vec2 wall;
 float grit;
 float coarse_grit;
 vec3 earth;
 vec3 stone;
};
Strata strata(float under){
 vec2 wall=vec2(rest.x+rest.y*.7,under*1.6+rest.y*.3);
 float grit=texture(fibre,wall*.41).r,coarse_grit=texture(fibre,wall*.13+.3).r;
 vec4 clay=textureLod(fine_alb,vec3(wall*.5,0.),1.);
 vec3 earth=clay.rgb*clay.rgb*(.4+.6*grit);
 vec4 flag=textureLod(coarse_alb,vec3(wall*.55,2.),3.);
 vec3 stone=flag.rgb*flag.rgb*(.45+.8*grit);
 return Strata(wall,grit,coarse_grit,earth,stone);
}
