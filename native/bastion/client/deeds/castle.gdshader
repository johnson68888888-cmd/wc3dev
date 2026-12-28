// The castle of the last chapter: it folds up out of the page, the walls first and the keep last, and is folded away
// again between the two pages, crushed as it goes.
shader_type spatial;
#include "res://deeds/swell.gdshaderinc"
#include "res://world/drape.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D surface_map:filter_linear_mipmap_anisotropic;
uniform sampler2D bumps:filter_linear_mipmap_anisotropic;
// How much of it is up, the angle of the pages, light, its size.
uniform vec4 life;
uniform vec3 seat;
void vertex(){
 vec3 p=VERTEX;
 // The farther from the middle, the sooner a part stands; each overshoots a little.
 float far=min(length(p.xz)*1.5,1.);
 float u=clamp(life.x*1.7-(1.-far)*.7,0.,1.);
 float over=sin(u*PI)*.16*u;
 float stand=u*u*(3.-2.*u)*PI*.5;
 vec2 out_=p.xz/max(length(p.xz),.02);
 float lean=(cos(stand)-over)*p.y*.7;
 float crush=clamp(life.y/(PI*.5),0.,1.);
 float jolt=swell(p*14.)*crush*.05;
 float x=(p.x+out_.x*lean)*cos(life.y)+jolt;
 float y=p.y*(sin(stand)+over)*(1.-crush*.22)+jolt*.5;
 float z=p.z+out_.y*lean;
 float s=sin(seat.z),c=cos(seat.z);
 vec2 world=seat.xy+vec2(x*c+z*s,z*c-x*s)*life.w;
 // Its foot follows the ground, its towers stand on the middle's.
 float foot=(elevation(world)-elevation(seat.xy))*max(1.-p.y*6.,0.);
 VERTEX=vec3(x,y+foot/life.w,z);
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 vec3 orm=texture(surface_map,UV).rgb;
 float rim=1.-min(abs(dot(normalize(NORMAL),VIEW)),1.);
 // Old ice: white where it is thin, grey-blue in the walls.
 float grey=dot(ink,vec3(.3,.5,.2));
 ALBEDO=mix(ink,vec3(.82,.92,1.)*grey*1.25,.72);
 ROUGHNESS=clamp(orm.g*.6,.22,1.);
 METALLIC=0.;
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL);
 vec2 b=texture(bumps,UV).xy*2.-1.;
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(0.,1.-dot(b,b))));
 EMISSION=vec3(.2,.27,.36)*(rim*rim*.9+.05)*(1.-dusk*.55)+vec3(.3,.7,1.5)*rim*rim*rim*life.z;
}
