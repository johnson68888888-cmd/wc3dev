// Wings of light, sixty flight feathers in one draw, and the loose ones that float down afterwards.
// The shoulder lifts first and the outermost feathers lag behind. fx: age, opening, seed, strength.
shader_type spatial;
render_mode unshaded,blend_premul_alpha,cull_disabled,depth_draw_never,shadows_disabled,fog_disabled;
#include "res://skills/fibre.gdshaderinc"
varying vec2 uv;
varying flat float power;
varying flat float shade;
varying flat vec3 dye;
mat3 turn_z(float a){float s=sin(a),c=cos(a);return mat3(vec3(c,s,0.),vec3(-s,c,0.),vec3(0.,0.,1.));}
mat3 turn_y(float a){float s=sin(a),c=cos(a);return mat3(vec3(c,0.,-s),vec3(0.,1.,0.),vec3(s,0.,c));}
mat3 turn_x(float a){float s=sin(a),c=cos(a);return mat3(vec3(1.,0.,0.),vec3(0.,c,s),vec3(0.,-s,c));}
void vertex(){
 vec4 fx=INSTANCE_CUSTOM;
 int j=int(VERTEX.z+.5);
 float x=UV.y*2.-1.;
 float v=UV.x;
 float t=fx.x;
 uv=vec2(x,v);
 dye=COLOR.rgb;
 float side=j<30?-1.:1.;
 int i=j%30;
 bool outer=i<16;
 float u=outer?float(i)/15.:float(i-16)/13.;
 float open=unit(fx.y*1.25-.25*u);
 open=1.-pow(1.-open,3.);
 float beat=cos(2.4*t);
 float d=side*(outer?.5+u*2.9:.1+u*2.4)*mix(.18,1.,open);
 float h=.27+u*u*1.5+.27*sin(u*3.6)+beat*u*.35*open;
 float tall=(outer?2.2:1.25)*(1.+.76*u)*(.4+.6*open);
 float wide=outer?.4:.33;
 float tilt=side*mix(2.9,2.63-1.96*u+.2*sin(u*3.3+t*3.)-.22*beat,open);
 // Camber across the vane and a bend along the shaft keep it from being a flat card.
 vec3 p=vec3(x*wide,v*tall,-.13*x*x*wide-.3*v*v*wide*2.);
 p=turn_z(-tilt)*turn_x(.24*u)*turn_y(.4*cos(3.*u+1.3*t)*side)*p;
 p+=vec3(d,h,(outer?-.43:.13)-u*.66);
 VERTEX=p;
 power=fx.w*smoothstep(0.,.25,fx.y-.12*u);
 shade=outer?.8+.35*u:1.;
}
void fragment(){
 float x=abs(uv.x);
 float v=uv.y;
 float vane=pow(max(sin(v*PI),0.),.55)*(1.-.32*v);
 float n=cloud(vec2(uv.x*2.3+shade*31.,v*7.));
 // Barbs part here and there along the edge.
 float split=smoothstep(.62,.72,cloud(vec2((v-x*.23)*46.,shade*57.)))*smoothstep(.35,.9,x);
 float fit=x/max(vane,.001);
 float mask=(1.-smoothstep(.9,1.,fit))*(1.-split*.85)*smoothstep(.01,.07,v)*(1.-smoothstep(.96,1.,v));
 float barbs=.5+.5*sin((v-x*.23)*170.);
 float shaft=exp(-square(x*26.));
 float edge=exp(-square((fit-.9)*11.));
 float glow=.1+.13*barbs+.42*edge+.2*v*v+.3*n*n;
 vec3 light=mix(dye*vec3(1.1,1.05,.95),dye*vec3(1.05,.72,.34),v*.85+.3*x)*glow+vec3(2.2,1.7,.95)*shaft*(1.-.6*v);
 ALBEDO=light*mask*power*shade;
 ALPHA=mask*power*.2;
}
