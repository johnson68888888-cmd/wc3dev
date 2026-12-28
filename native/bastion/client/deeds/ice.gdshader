// Ice as a body: clear at the edges, blue and cloudy inside, bright along its breaks. Or the amethyst of a great cannon.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
varying vec3 own;
varying flat vec2 fire;
void vertex(){
 own=VERTEX;
 fire=INSTANCE_CUSTOM.xy;
}
void fragment(){
 // Hard faces.
 vec3 n=normalize(cross(dFdx(VERTEX),dFdy(VERTEX)));
 n*=sign(dot(n,VIEW));
 NORMAL=n;
 float gem=fire.y;
 float cloud=swell(own*4.)*.5+.5;
 ALBEDO=mix(mix(vec3(.16,.38,.58),vec3(.07,.012,.2),gem),mix(vec3(.72,.86,.96),vec3(.36,.12,.68),gem),clamp(cloud*.55+(own.y+.4)*.35,0.,1.));
 ROUGHNESS=.16;
 METALLIC=0.;
 float graze=1.-min(abs(dot(n,VIEW)),1.);
 vec3 bounce=(INV_VIEW_MATRIX*vec4(reflect(-VIEW,n),0.)).xyz;
 vec3 sky=mix(vec3(.05,.08,.11),vec3(.42,.56,.74),smoothstep(-.2,.7,bounce.y));
 float crack=ebb(.05,0.,abs(swell(own*vec3(3.,1.6,3.))));
 EMISSION=sky*(pow(graze,2.4)*.9+.1)*(1.-.78*dusk)+mix(vec3(.14,.42,.85),vec3(.62,.16,1.5),gem)*(crack*.8+graze*graze*.5)*min(fire.x,2.5);
}
