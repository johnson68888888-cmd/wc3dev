// A leaf of the codex: cream paper with a burnished rim and lines of script that light up.
shader_type spatial;
render_mode cull_disabled;
#include "res://deeds/swell.gdshaderinc"
varying flat float heat;
void vertex(){heat=INSTANCE_CUSTOM.x;}
void fragment(){
 vec2 p=vec2(UV.x,1.-UV.y);
 float line=p.y*22.;
 float word=swell(vec3(p.x*38.,floor(line)*7.3,2.));
 float margin=smoothstep(.1,.14,p.x)*ebb(.9,.86,p.x)*smoothstep(.08,.11,p.y)*ebb(.92,.89,p.y);
 float script=ebb(.3,.2,abs(fract(line)-.5))*smoothstep(-.15,.1,word)*margin;
 float gilt=smoothstep(.455,.475,max(abs(p.x-.5),abs(p.y-.5)));
 ALBEDO=mix(mix(vec3(.78,.72,.6),vec3(.16,.12,.2),script*.85),vec3(.62,.47,.2),gilt);
 ROUGHNESS=.7;
 EMISSION=(vec3(.2,.16,.6)*script+vec3(.75,.6,1.3)*gilt*.7)*heat;
}
