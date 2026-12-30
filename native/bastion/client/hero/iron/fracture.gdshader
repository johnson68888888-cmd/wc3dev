// The hammer can be off centre. Shrinking that offset as the wave expands puts its last fracture on the rule radius.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_premul_alpha,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
uniform float clearance;
varying float inner;
varying vec4 beat;
varying vec3 blow;
varying vec2 at;
varying vec2 local_at;
void vertex(){
 inner=clearance/length(MODEL_MATRIX[0].xyz);
 beat=INSTANCE_CUSTOM;
 blow=COLOR.rgb;
 local_at=VERTEX.xz;
 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.039-MODEL_MATRIX[3].y;
}
void fragment(){
 vec2 p=local_at;
 float d=length(p);
 if(d>1.||d<inner)discard;
 // Solve length(p-(1-u)*offset)=u for the moment the slab starts moving.
 vec2 v=p-blow.xy;
 float a=1.-dot(blow.xy,blow.xy);
 float b=dot(v,blow.xy);
 float u=(b+sqrt(b*b+a*dot(v,v)))/a;
 float t=beat.y-beat.x*u;
 if(t<0.)discard;
 float chip=cloud(at*9.31);
 float grain=surf(at*2.6);
 // A few bent fractures open along the strike, with gaps of intact paving between them.
 vec2 wrench=vec2(cloud(at*.42),cloud(at.yx*.51+beat.z))-.5;
 vec2 drift=v+.143*wrench*smoothstep(.0,.17,u);
 float bearing=atan(drift.y,drift.x+.00001)/TAU+.5;
 float ray=bearing*17.+beat.z+.47*(surf(at*1.19)-.5);
 float seed=random2(vec2(mod(floor(ray),17.),beat.z));
 float bend=.08*sin(u*12.4+seed*TAU)+.041*(chip-.5);
 float seam=abs(fract(ray)-.23-.53*seed+bend)*max(.47,length(v)*1.85);
 float start=.29*seed*seed;
 float breakage=smoothstep(start,start+.093,u)*smoothstep(.21,.56,grain+.26*seed-.19*u);
 float split=(1.-smoothstep(.009,.054+.065*chip,seam))*breakage;
 float ash=smoothstep(.21,.54,grain+.19*chip);
 float orange=(1.-smoothstep(.002,.019,seam))*smoothstep(.43,.63,grain)*ash*breakage;
 float hot=blow.z;
 float weight=(1.-smoothstep(.57,1.,beat.w))*(1.-smoothstep(.96,1.,d-.04*grain));
 vec3 stone=mix(vec3(.12,.085,.053)*grain,vec3(.009,.004,.003),split);
 vec3 vein=vec3(2.21,.59,.062)*orange*hot;
 float cover=unit(.11*ash+.79*split)*weight;
 ALBEDO=(stone+vein)*cover;
 ALPHA=cover;
}
