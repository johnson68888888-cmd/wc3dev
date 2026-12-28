// Each segment projects to a capsule. Distance to the rounded caps closes even very sharp bends.
shader_type spatial;
render_mode blend_add,unshaded,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D terrain:filter_linear,repeat_disable;
varying vec3 colour;
varying vec3 data;
varying vec3 where;
vec4 distort(vec3 p,mat4 model,mat4 view,float phase,float id){
 float z=p.z;
 vec2 st=vec2(z*5.+p.x*.91,phase);
 float weight=sin(PI*z);
 float low=broad(st)-.5;
 float pulse=vl(st*vec2(6.4,.91))-.5;
 p.x+=weight*(.19*low+.039*pulse+.061*sin(3.31*z+phase));
 p.y+=weight*(.18*(broad(st.yx)-.5)+.043*(vl(st.yx*3.32)-.5));
 vec4 at=model*vec4(p,1.);
 if(id<.0){
  float ground=textureLod(terrain,at.xz/float(textureSize(terrain,0).x)+.5,0.).r;
  at.y=ground+.037+abs(at.y-ground);
 }
 return view*at;
}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 float phase=fx.y*4.61+abs(fx.z)*7.13;
 float live=.44+.55*vl(vec2(12.7*VERTEX.z,phase*1.14));
 vec4 a=distort(VERTEX,MODEL_MATRIX,VIEW_MATRIX,phase,fx.z);
 vec4 b=distort(VERTEX+NORMAL*UV2.y,MODEL_MATRIX,VIEW_MATRIX,phase,fx.z);
 float z=max(.034,-.5*(a.z+b.z));
 vec2 v=(b.xy/max(.034,-b.z)-a.xy/max(.034,-a.z))*z;
 vec2 tangent=normalize(v+vec2(.000001));
 float pixel=z/max(abs(PROJECTION_MATRIX[1].y)*VIEWPORT_SIZE.y*.5,1.);
 float size=fx.x*UV2.x*mix(.71,1.34,live);
 float width=max(size,1.63*pixel);
 float len=length(v)/width;
 float radius=mix(1.19,2.71,smoothstep(.0,2.,len));
 float pad=min(radius,.57+len*.26);
 vec2 w=vec2(pad,radius)*(UV*2.-1.);
 vec4 view=mix(a,b,UV.x);
 view.xy+=width*(tangent*w.x+vec2(-tangent.y,tangent.x)*w.y);
 POSITION=PROJECTION_MATRIX*view;
 colour=COLOR.rgb;
 float sub=unit(size/(pixel*.93));
 where=vec3(w.x+UV.x*len,w.y,len);
 data=vec3(fx.w*sub*live,UV2.x,live);
}
void fragment(){
 float v=max(.0,max(-where.x,where.x-where.z));
 float h=length(vec2(where.y,v));
 float core=exp(-h*h*11.71);
 float spark=exp(-h*3.73);
 float bloom=exp(-h*1.91);
 vec3 violet=vec3(.326,.062,1.266);
 vec3 blue=vec3(.181,.469,1.54);
 vec3 sky=mix(violet,blue,unit(.79-data.z*.74));
 vec3 plasma=vec3(1.713,1.923,2.74)*core+vec3(.52,.369,1.41)*spark;
 float soft=mix(.41,1.,smoothstep(.032,1.21,where.z));
 float branch=.674+.395*smoothstep(.18,.77,data.y);
 ALBEDO=colour*(plasma+sky*bloom*.985)*data.x*soft*branch;
 ALPHA=(1.-smoothstep(.74,1.,abs(UV.y*2.-1.)))*(1.-smoothstep(.0,.49,v));
}
