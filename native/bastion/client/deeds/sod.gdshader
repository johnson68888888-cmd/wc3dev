// A piece torn out of the ground, wherever it has got to. It wears the paint of the spot it came from; its broken sides
// show what lies beneath. As the iron guard's turned.gdshader, but the library of moves places it.
// Custom: its yaw at rest, seed with how bloody it is behind the point, heat below, how far it lies from where it was.
shader_type spatial;
#include "res://hero/iron/sod.gdshaderinc"
varying flat float wet;
void vertex(){
 float yaw=INSTANCE_CUSTOM.x,seed=floor(INSTANCE_CUSTOM.y);
 wet=fract(INSTANCE_CUSTOM.y)/.9;
 heat=INSTANCE_CUSTOM.z;
 float away=floor(INSTANCE_CUSTOM.w/4096.);
 vec2 gone=(vec2(INSTANCE_CUSTOM.w-away*4096.,away)-2048.)/128.;
 float angle=atan(VERTEX.x,VERTEX.z);
 deep=-VERTEX.y;
 float ragged=dice(floor(angle*4.+seed),seed+floor(deep*7.));
 VERTEX.xz*=outline(angle,seed)*(1.-step(.05,deep)*(.05+.34*deep)*ragged);
 // Its underside is broken, not cut.
 VERTEX.y*=.55+.75*dice(floor(angle*2.6),seed+2.);
 thick=length(MODEL_MATRIX[1].xyz);
 rest=MODEL_MATRIX[3].xz+gone+yawed(VERTEX.xz*length(MODEL_MATRIX[0].xyz),yaw);
 lean=slab_tilt(MODEL_MATRIX,yaw);
}
void fragment(){
 vec4 w=land_at(rest);
 Soil s=turf(rest,w,span);
 float under=deep*thick;
 Strata soil=strata(under);
 float grit=soil.grit,coarse_grit=soil.coarse_grit;
 // Stones reach a hand deep and roots of grass a finger, or a third of a greater piece. Rock lies under it all.
 float bed=smoothstep(.45,.62,deep+.3*(coarse_grit-.5))*smoothstep(.3,.7,thick);
 float skin_=max(.09,.3*thick);
 float roots=smoothstep(.3,.6,w.b)*(1.-smoothstep(skin_*.8,skin_*1.3,under+.09*(coarse_grit-.5)));
 vec3 broken=mix(soil.earth,soil.stone,max(bed*.85,roots));
 broken*=mix(1.,.66,smoothstep(.1,.9,deep));
 float side=smoothstep(.02,.07,deep);
 vec3 c=mix(s.a.rgb,broken,side);
 if(rainy)c*=.7;
 float coat=wet>.01?smoothstep(.5,.62,wet*.75+(coarse_grit-.5)*.9+.12*side):0.;
 c=mix(c,vec3(.085,.004,.006),coat*.88);
 vec3 face=normalize(cross(dFdy(VERTEX),dFdx(VERTEX)));
 face*=sign(dot(face,VIEW));
 vec3 lay=normalize((VIEW_MATRIX*vec4(lean*laid(s.n,vec3(0.,1.,0.)),0.)).xyz);
 vec3 rough=normalize(face+(vec3(grit,coarse_grit,texture(fibre,soil.wall.yx*.37).r)-.5)*.75);
 NORMAL=normalize(mix(FRONT_FACING?lay:face,rough,side));
 ALBEDO=c;
 // Blood lies thick enough to drown the blades and the grain.
 NORMAL=normalize(mix(NORMAL,face,coat*.85));
 ROUGHNESS=mix(mix(max(.93,s.n.a*.45+.55),1.,side),.42,coat);
 SPECULAR=mix(.06,.45,coat);
 METALLIC=0.;
 // What was near the fire glows from below and in the cracks of its sides.
 vec3 coals=mix(vec3(.9,.11,.012),vec3(2.1,.75,.12),grit*grit*heat)*heat;
 EMISSION=coals*side*smoothstep(.15,1.,deep)*smoothstep(.42,.62,coarse_grit+.25*deep);
}
