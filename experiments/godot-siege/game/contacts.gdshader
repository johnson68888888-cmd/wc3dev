// Ballistic streaks and the ranks' true warning radii.
shader_type spatial;
render_mode blend_add,cull_disabled,unshaded,depth_draw_never;
varying vec2 data;
void vertex(){
 VERTEX=vec3(VERTEX.x,0.,VERTEX.y);
 data=INSTANCE_CUSTOM.xy;
}
void fragment(){
 vec2 q=UV*2.-1.;
 float d=length(q);
 float r=abs(d-.947);
 float edge=1.-smoothstep(.007,.055,r);
 ALBEDO=vec3(.75,.3,2.25);
 ALPHA=.55*edge*data.y;
 if(data.x>2.5)ALPHA+=.16*data.y*smoothstep(1.,.4,d);
 if(data.x<1.5){
  ALBEDO=vec3(1.07,1.42,1.68);
  ALPHA=.63*data.y*smoothstep(1.,.35,abs(q.x));
 }
}
