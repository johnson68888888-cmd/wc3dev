// Rotate a solid tool around its grip. Each row contains the two anchors, the rotation vector
// (in the three W channels), the angular offset, the inverse turn and the grip offset.
uniform sampler2D swings:filter_nearest,repeat_disable;
vec3 spun(vec3 p,vec3 a,float sine,float arc){
 return p+sine*cross(a,p)+arc*cross(a,cross(a,p));
}
vec3 back_to_start(vec3 p,vec4 q){
 return p+2.*cross(q.xyz,q.w*p+cross(q.xyz,p));
}
void swing(int f,float t,vec4 start,vec4 end,vec4 grip,inout vec3 p,inout vec3 n){
 float carry=max(grip.z,grip.w);
 if(t<=.001||carry<.001)return;
 int x=grip.z>=grip.w?0:5;
 vec4 a=texelFetch(swings,ivec2(x,f),0);
 vec4 b=texelFetch(swings,ivec2(x+1,f),0);
 vec4 bend=texelFetch(swings,ivec2(x+2,f),0);
 vec3 turn=t*(vec3(a.w,b.w,bend.w)+4.*(1.-t)*bend.xyz);
 float angle=length(turn);
 if(angle<.000001)return;
 vec3 travel=texelFetch(swings,ivec2(x+4,f),0).xyz*(4.*t*(1.-t)*carry);
 float weight=max(grip.x,grip.y);
 if(weight<.001){p+=travel;return;}
 vec3 axis=turn/angle;
 float s=sin(angle),c=1.-cos(angle);
 vec3 local_point=start.xyz-a.xyz;
 vec3 local_normal=unfold(start.w);
#ifdef GLOVES
 // Blend the fingers in the moving grip's local space. The cuff keeps its skin weights.
 vec4 q=texelFetch(swings,ivec2(x+3,f),0);
 local_point=mix(local_point,back_to_start(end.xyz-b.xyz,q),t);
 local_normal=mix(local_normal,back_to_start(unfold(end.w),q),t);
#endif
 p=mix(p,mix(a.xyz,b.xyz,t)+spun(local_point,axis,s,c),weight)+travel;
 n=mix(n,spun(local_normal,axis,s,c),weight);
}
