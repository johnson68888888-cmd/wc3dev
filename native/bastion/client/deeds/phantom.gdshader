// The god's shadows: black flame in his shape, burning gold where it is torn, dragged out behind as it flies. Instance:
// pose, how much of it is gone 0..1, metres it is dragged out, how hot its edges are.
shader_type spatial;
render_mode unshaded,cull_disabled,shadows_disabled,fog_disabled;
#include "res://deeds/tears.gdshaderinc"
#include "res://rim.gdshaderinc"
#include "res://deeds/swell.gdshaderinc"
#include "res://deeds/gold.gdshaderinc"
#include "res://deeds/poses.gdshaderinc"
uniform float clock;
varying vec3 spot;
varying flat vec3 course;
varying flat vec4 run;
varying flat float lens;
void vertex(){
 vec3 posed_normal;
 VERTEX=posed(VERTEX_ID,INSTANCE_CUSTOM.x,posed_normal);
 NORMAL=posed_normal;
 run=INSTANCE_CUSTOM;
 // He is modelled looking along x.
 lens=length(MODEL_MATRIX[0].xyz)/1.15;
 course=normalize(MODEL_MATRIX[0].xyz);
 vec3 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 // Some of it holds the shape, the rest hangs back in tongues.
 float loose=swell(at/lens*.36)*.5+.5;
 at+=-course*loose*loose*run.z+vec3(0.,loose*run.z*.12,0.);
 spot=at/lens;
 VERTEX=(inverse(MODEL_MATRIX)*vec4(at,1.)).xyz;
}
void fragment(){
 // It frays in threads along its flight.
 vec3 p=spot-course*dot(spot,course)*.9;
 float flow=swell(vec3(p.x*.5,p.y*.28-clock*2.6,p.z*.5));
 float fine=swell(p*1.3-vec3(0.,clock*4.,0.));
 float left=torn_edge(flow,fine,vec2(.34,.16))-(run.y*1.15-.08);
 if(left<=0.)discard;
 float graze=grazing(normalize(NORMAL),VIEW);
 float edge=max(smoothstep(.8,1.,graze+flow*.05),ebb(.05,0.,left)*.4*smoothstep(.2,.6,run.y));
 ALBEDO=gold(edge*.85)*edge*run.w+vec3(.008,.005,.006);
}
