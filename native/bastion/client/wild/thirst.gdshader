// The ground round the crowned stag: a wet film of blood that lies on the land as it is, smeared outwards in tongues and
// thin at its edge. Read from the wild lords' map of the soil. fx: strength, clock, beat.
shader_type spatial;
render_mode blend_mix,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://wild/soil.gdshaderinc"
float depth_of(vec2 p,vec2 heart,float full){
 vec2 way=p-heart;
 float far=length(way);
 // Tongues run outwards: the noise is stretched along the way from under him.
 float turn=atan(way.x,way.y);
 float smear=cloud(vec2(turn*3.3,far*.3)+2.)*.6+cloud(vec2(turn*13.+4.,far*.5))*.4;
 float still=surf(p*.55+3.)*.72+cloud(p*2.3)*.28;
 // It has run further to some sides than to others.
 float lobe=.3*(cloud(way/max(far,.01)*2.1+7.)-.5);
 return full*.86+lobe-mix(still,smear*.45+still*.55,smoothstep(1.5,5.,far))*.98-.012*far;
}
void fragment(){
 vec4 mark=soil_mark(at);
 if(mark.a<.02)discard;
 float full=mark.a*(.62+.35*mark.b);
 float h=depth_of(at,mid,full);
 float film=smoothstep(-.02,.05,h),stain=smoothstep(-.22,.06,h);
 if(stain<.01)discard;
 float e=.05;
 vec2 rim=vec2(h-depth_of(at+vec2(e,0.),mid,full),h-depth_of(at+vec2(0.,e),mid,full))*(1.-smoothstep(.04,.16,h))*1.6;
 vec2 ripple=vec2(cloud(at*2.6+fx.y*.1),cloud(at*2.6+7.-fx.y*.08))-.5;
 vec2 slope=(rim+ripple*.12)*film;
 NORMAL=normalize((VIEW_MATRIX*vec4(normalize(vec3(slope.x,1.,slope.y)),0.)).xyz);
 float thick=smoothstep(0.,.35,h);
 ALBEDO=mix(mix(vec3(.032,.004,.004),vec3(.078,.0012,.002),film),vec3(.021,.0003,.0007),thick);
 ROUGHNESS=mix(.85,.13,film);
 SPECULAR=.32;
 EMISSION=vec3(.014,.0001,.0003)*film*(.5+.6*fx.z)*fx.x;
 ALPHA=mix(stain*.5,.74+.23*thick,film)*fx.x;
}
