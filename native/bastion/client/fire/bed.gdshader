// The ground under a fire: black in the middle, frayed at the rim, coals that breathe. The pattern belongs
// to the ground,
// so neighbouring cells melt into one burning place. It goes on smoking black for a while after the fire is out.
shader_type spatial;
render_mode blend_premul_alpha,unshaded,skip_vertex_transform,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://fire/fire.gdshaderinc"
uniform float ashes=8.;
varying vec4 spot;
varying vec2 heat;
void vertex(){
 vec3 at=vec3(MODEL_MATRIX[0][0],MODEL_MATRIX[1][0],MODEL_MATRIX[2][0]);
 float reach=MODEL_MATRIX[3][0],now=MODEL_MATRIX[1][1],before=MODEL_MATRIX[2][1];
 float since=max(clock-MODEL_MATRIX[3][2],0.);
 float ease=smoothstep(0.,.6,since);
 float strength=mix(before,now,smoothstep(0.,now<.01?2.6:.5,since));
 heat=vec2(strength,now<.01?1.-smoothstep(ashes*.35,ashes,since):mix(min(before*3.,1.),1.,ease));
 vec2 p=at.xz+VERTEX.xz*reach*4.;
 VERTEX=(VIEW_MATRIX*vec4(p.x,terrain_at(p)+.035,p.y,1.)).xyz;
 spot=vec4(p,VERTEX.x,0.);
 UV=UV*2.-1.;
}
void fragment(){
 vec2 p=spot.xy;
 float big=cloud(p*1.6),mid=cloud(p.yx*4.3+2.7),fine=cloud(p*12.7);
 float r=length(UV)+(big-.5)*.75+(mid-.5)*.34;
 float inside=1.-smoothstep(.3,.86,r);
 float burnt=inside*heat.y;
 // Coals lie in the seams between lumps of ash, and a slow draught runs over them.
 float seam=1.-abs(mid*2.-1.),grit=1.-abs(fine*2.-1.);
 float draught=cloud(p*.9+vec2(clock*.55,-clock*.37));
 float coal=smoothstep(.7,1.,seam*.42+grit*.36+(big+mid)*.24)*smoothstep(.3,.68,draught)*inside*heat.x;
 float under=smoothstep(.42,.8,draught+(big-.5)*.4)*inside*inside*heat.x;
 float dying=1.-smoothstep(.05,.6,heat.x);
 coal*=mix(1.,smoothstep(.55,.8,cloud(p*2.3+5.)),dying);
 under*=1.-dying;
 vec3 light=glow(coal*.72)*coal*.62+vec3(.7,.105,.008)*under*.42;
 float cover=burnt*(.8+.2*fine);
 ALBEDO=vec3(.021,.017,.015)*(.5+fine)*mix(1.,.35,dusk)*cover+light;
 ALPHA=cover;
}
