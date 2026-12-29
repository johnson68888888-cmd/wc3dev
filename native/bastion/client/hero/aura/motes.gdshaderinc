// Keep each drifting mote on its own cycle and stretch it along its projected path.
void mote_cycle(float id,float turn,out float u,out float a,out float b,out float c){
 float lap=mod(floor(turn),89.);
 u=fract(turn);
 a=random2(vec2(id+lap,3.1));
 b=random2(vec2(id-lap,.77));
 c=random2(vec2(id+lap*1.7,5.3));
}
vec4 mote_strip(vec4 head,vec4 tail,vec2 uv,vec2 dir,float w){
 vec4 at=mix(tail,head,uv.y);
 at.xy+=vec2(-dir.y,dir.x)*(uv.x-.5)*2.*w+dir*(uv.y-.5)*2.*w;
 return at;
}
