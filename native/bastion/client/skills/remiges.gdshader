// Contour feathers overlap a fan of primaries and secondaries on each side of the articulated back.
shader_type spatial;
render_mode unshaded,cull_disabled;
#include "res://skills/fibre.gdshaderinc"
#include "res://skills/quill.gdshaderinc"
varying vec3 paint;
varying vec3 seed;
varying float light;
varying float vane;
vec3 shoulder(float x){
 float height=.012+.426*sin(x*2.12)-.051*sin(6.283*x);
 return vec3(.032+.632*x,height,-.026-.132*sin(x*PI)+.081*x);
}
vec3 primary(float x){
 float tip=.094+1.191*pow(x,.949)+.067*pow(x,6.);
 float y=-.213-.095*sin(x*4.18)+.834*pow(x,3.46);
 return vec3(tip,y,-.073-.298*sin(x*PI)+.193*x*x);
}
vec3 stroke(vec3 p,float t,float k,float x,float lift){
 float delay=t-.123*p.x-.143*x;
 float down=sin(delay*3.21+1.26+.27*lift);
 float undulate=sin(delay*6.73+2.3)*.022;
 float high=.116*down*k+undulate+.041*lift;
 p.y+=high*p.x*p.x;
 p.z+=.187*p.x*sin(delay*3.21-.3);
 float closed=1.-smoothstep(.047,.98,k);
 float a=closed*(.936+.348*x);
 p.xy=mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a)))*p.xy;
 p.x=max(.024,p.x+.518*closed*p.y);
 p.z-=closed*p.y*.491;
 return p;
}
void vertex(){
 vec4 f=INSTANCE_CUSTOM;
 float id=floor(VERTEX.z*.5);
 float side=mod(VERTEX.z,2.)*2.-1.;
 float a=random2(vec2(id,13.736));
 float b=random2(vec2(id+4.7,3.771));
 float layer=step(23.,id)+step(47.,id)+step(72.,id)+step(99.,id)+step(127.,id)+step(150.,id);
 float start=layer==0.?.0:layer==1.?23.:layer==2.?47.:layer==3.?72.:layer==4.?99.:layer==5.?127.:150.;
 float last=layer==0.?22.:layer==1.?23.:layer==2.?24.:layer==3.?26.:layer==4.?27.:layer==5.?22.:16.;
 float x=(id-start)/last;
 float row=layer>4.?layer-4.:layer;
 float z=layer>4.?-1.:1.;
 float u=UV.x;
 float v=UV.y*2.-1.;
 float s=sin(PI*u);
 float span=pow(.583,row);
 vec3 p=shoulder(x);
 vec3 tail=primary(x);
 vec3 ray=tail-p;
 float arc=.217*(1.-smoothstep(.84,1.,x))+.067;
 vec3 tilt=normalize(vec3(-ray.y,ray.x,.0)+vec3(.0001,.0,.0));
 float r=(.039+.019*x)*mix(1.,.48,row*.237);
 float size=shape(u)*r*(.961+.069*b);
 float split=smoothstep(.51,.921,u)*sin(15.78*u+19.71*a)*.0037;
 float width=size*(v+.16)+split;
 p+=ray*span*u*(1.+.18*(a-.5));
 p+=tilt*(width+.089*span*s*(.83-x));
 p.y-=arc*s*span*.309+.061*x*s;
 p.z+=z*(row*.022+.024*s+.021*(1.-abs(v))*s);
 p.z+=v*size*(.29+.513*x)+.028*span*s*sin(6.*f.x-9.*x-.9*u);
 p=stroke(p,f.x,f.y,x,f.z);
 p*=.003+.997*pow(f.y,.762);
 p.x*=side;
 VERTEX=p;
 paint=COLOR.rgb;
 seed=vec3(a,row*.229,x);
 vane=.351+.042*row+.127*b+.19*s;
 light=f.z+.431*pow(unit(1.-abs(u+.16*row+x*.54-f.x*.74-.28)*4.),2.);
}
void fragment(){
 ALBEDO=paint*feather(UV,seed,light)*vane;
}
