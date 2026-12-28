// Replay the clock at the earlier release of each strip and each pinprick.
uniform float run;
uniform vec2 skip;
uniform sampler2D terrain:filter_linear,repeat_disable;
float sprint(float seconds){
 float ramp=.16;
 float t=clamp(seconds,.0,run);
 if(t<ramp)return .5*t*t/(ramp*(run-ramp));
 if(t>run-ramp)return 1.-.5*square(run-t)/(ramp*(run-ramp));
 return (t-.5*ramp)/(run-ramp);
}
float leap(float t){
 float u=unit((t-skip.x)/skip.y);
 return 3.33*u*(1.-u);
}
float active_at(float t){
 return smoothstep(.0,.13,t)*(1.-smoothstep(run-.19,run,t));
}
vec3 position_at(float t,float d,mat4 model){
 vec3 p=vec3(sprint(t)*d,leap(t),.0);
 vec2 loc=(model*vec4(p,1.)).xz;
 float h=textureLod(terrain,loc/float(textureSize(terrain,0).x)+.5,0.).r;
 p.y+=(h-model[3].y)/length(model[1].xyz);
 return p;
}
vec3 wake(float index,float t,float u){
 float wave=sin(7.1*t+index*1.8+u*2.14);
 float z=.18*cos(index*2.25+3.64*t)+.09*wave;
 float y=.38+.214*index+(.19+.13*u)*wave+.11*sin(12.2*t+index);
 y=mix(.87+.13*wave,y,smoothstep(.0,.25,u));
 return vec3(-.04,y,z);
}
