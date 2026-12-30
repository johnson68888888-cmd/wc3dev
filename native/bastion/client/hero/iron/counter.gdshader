// Stamped iron signs cut into the ground in a single counter-rotating row.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,shadows_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://world/terrain.gdshaderinc"
varying vec2 p;
varying vec4 fx;
void vertex(){
 fx=INSTANCE_CUSTOM;
 p=VERTEX.xz;
 vec2 at=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;
 VERTEX.y=terrain_at(at)+.043-MODEL_MATRIX[3].y;
}
float stroke(vec2 q,vec2 a,vec2 b){
 vec2 v=b-a;
 return length(q-a-v*unit(dot(q-a,v)/dot(v,v)));
}
float signet(vec2 q,float id){
 q.x=abs(q.x);
 float stem=stroke(q,vec2(0.,-.38),vec2(0.,.38));
 if(id<1.){
  float barb=stroke(q,vec2(0.,.38),vec2(.24,.1));
  return min(stem,min(barb,stroke(q,vec2(0.,-.12),vec2(.16,.034))));
 }
 if(id<2.){
  float fork=stroke(q,vec2(0.,-.09),vec2(.23,.15));
  return min(stem,min(fork,stroke(q,vec2(.23,.15),vec2(.23,.33))));
 }
 if(id<3.){
  float eye=stroke(vec2(q.x,abs(q.y-.092)),vec2(.23,0.),vec2(0.,.268));
  return min(eye,stroke(q,vec2(0.,-.18),vec2(.155,-.36)));
 }
 if(id>3.){
  float foot=stroke(q,vec2(0.,-.38),vec2(.23,-.135));
  float lip=stroke(q,vec2(0.,.34),vec2(.23,.21));
  return min(min(foot,lip),min(stem,stroke(q,vec2(.23,-.135),vec2(.23,.21))));
 }
 float head=stroke(q,vec2(0.,.23),vec2(.235,.34));
 return min(stem,min(head,stroke(q,vec2(.235,-.2),vec2(.235,.34))));
}
void fragment(){
 float r=length(p);
 if(abs(r-.74)>.12)discard;
 float count=fx.z*3.;
 float cell=(atan(p.x,p.y)+fx.y)/TAU*count;
 vec2 uv=vec2(fract(cell)-.5,(r-.74)*4.52);
 float id=mod(floor(cell),count);
 float cut=signet(uv,id==count-1.?4.:mod(id,4.));
 float grain=cloud(p*23.);
 float trench=1.-smoothstep(.061,.088,cut);
 float coal=1.-smoothstep(.011,.041,cut);
 float lip=smoothstep(.038,.067,cut);
 vec3 ember=vec3(.413,.068,.009)*(.32+grain+.26*random2(vec2(id,1.)));
 vec3 bronze=mix(vec3(.018,.007,.003),vec3(.129,.063,.025),lip);
 ALBEDO=mix(bronze,ember,coal);
 ALPHA=fx.w*trench*.82;
}
