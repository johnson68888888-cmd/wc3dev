// A shadow peels off the terrain. Each eyelid is cut into the ink and moves with the curving lobe.
shader_type spatial;
render_mode unshaded,cull_disabled,blend_mix,depth_draw_never,shadows_disabled;
#include "res://skills/flight/motion.gdshaderinc"
#include "res://skills/flight/mantle.gdshaderinc"
varying flat vec4 fx;
varying vec3 dye;
varying vec4 uvw;
varying vec2 state;
varying vec2 chart;
varying vec3 crease;
void vertex(){
 fx=INSTANCE_CUSTOM;
 float side=sideOf(VERTEX.z);
 float layer=1.-floor(VERTEX.z*.5);
 float t=fx.x;
 float u=UV.x;
 float v=UV.y;
 float noise=sin(9.36*u-2.67*t+.69*layer)+.4*cos(28.6*u+2.6*t+.67*layer);
 float fold=smoothstep(-1.18,-.054,fx.w)*(1.-smoothstep(.164,.894,fx.w));
 float arc=PI*u;
 float bell=pow(unit(sin(arc)),.63);
 vec3 pattern;
 vec3 p=mantle(UV,layer,fx,pattern);
 chart=pattern.xy;
 float rise=smoothstep(.19,.76,fx.y-.124*u);
 float spread=smoothstep(.0,.32,fx.y);
 vec3 where=vec3(pattern.x*spread,.0,(1.03*pattern.y-.376*u)*spread);
 float scale=length(MODEL_MATRIX[1].xyz);
 vec2 floor_xz=(MODEL_MATRIX*vec4(where*vec3(side,1.,1.),1.)).xz;
 where.y=(terrain_at(floor_xz)-MODEL_MATRIX[3].y+.038)/scale;
 p=mix(where,p,rise);
 float swell=pow(unit(sin(PI*v)),.69);
 float rib=swell*(1.-.23*layer)*(.314+.024*noise+.013*sin(12.*v+3.27*t));
 vec3 trap=vec3(rib*sin(arc),1.08*v-.429,.685-rib*1.23*cos(arc));
 trap.y+=.033*noise+.12*pow(v,3.)*bell+.038*sin(5.87*v+t*4.81)*bell;
 trap.x+=.057*v*v*sin(6.1*v+3.71*t)*bell;
 float knot=sin(19.77*u+9.17*v-1.51*t);
 float wall=.071*knot*bell*swell;
 trap.x+=wall*(.71+.47*layer);
 trap.z-=wall*.94;
 p=mix(p,trap,fold);
 crease=vec3(knot,pattern.z,.5+.5*sin(27.19*u+.64*noise));
 p.x+=.481*bell*sin(PI*fold)*u;
 p.z+=.401*sin(PI*fold)*u*u;
 p*=vec3(side,1.,1.);
 VERTEX=mix(p,clearance(p,MODEL_MATRIX),rise*(1.-fold));
 uvw=vec4(u,v,layer,side);
 state=vec2(rise,fold);
 dye=COLOR.rgb*spread;
}
// Work in the unfolded wing plane. Wrinkles on the lower hem must not bend an iris into a zigzag.
vec3 watch(vec2 p,float seed,float size,float t,float awake){
 p/=size;
 p.y-=p.x*(.371+.092*sin(seed*1.43));
 float phase=4.37*seed;
 float open=smoothstep(.23,.85,awake-.019*seed);
 float blink=pow(unit(cos(1.57*t+phase)),112.);
 open*=1.-.98*blink;
 float outline=(1.-p.x*p.x)*.491*open;
 float lid=abs(p.y)-outline;
 float field=1.-smoothstep(.831,1.16,abs(p.x));
 float mask=(1.-smoothstep(-.039,.013,lid))*field;
 float line=exp(-abs(lid)*26.)*field;
 float spill=exp(-abs(lid)*4.71)*field;
 vec2 glance=vec2(.123*sin(.93*t+phase),.039*sin(1.71*t+seed));
 vec2 q=p-glance;
 float radius=length(q);
 float iris=1.-smoothstep(.347,.434,radius);
 float lens=1.-smoothstep(.097,.14,abs(q.x)+.161*abs(q.y)+.391*q.y*q.y);
 float r=atan(q.y,q.x);
 float fibres=.39+.271*cos(r*29.+radius*6.37)+.27*sin(47.*r+4.74*radius);
 float glint=exp(-length(q-vec2(-.113,.162))*26.);
 glint+=.162*exp(-abs(radius-.348)*31.)*smoothstep(.01,.41,q.y-q.x);
 vec3 blood=mix(vec3(.159,.001,.006),vec3(.396,.003,.019),field);
 vec3 vermilion=vec3(1.816,.064,.017)*(.67+1.04*fibres+.16*sin(3.16*t+r*2.));
 vermilion+=vec3(1.044,.287,.021)*exp(-abs(radius-.149)*18.);
 vec3 orb=mix(blood,vermilion,iris)*(1.-lens*.997)+vec3(4.716,3.19,1.63)*glint;
 float shade=smoothstep(.0,.331,outline-p.y);
 orb*=.391+.61*shade;
 return open*(mask*orb+vec3(1.513,.011,.021)*(.613*line+.169*spill));
}
void fragment(){
 float u=uvw.x;
 float v=uvw.y;
 float l=uvw.z;
 float t=fx.x;
 float close=state.y;
 float awake=state.x;
 vec2 drift=vec2(u*4.29-t*.72,v*3.93+.31*uvw.w);
 float n=surf(drift+vec2(.28*t,1.27*l));
 float clouding=surf(drift*3.61+vec2(1.13*n,.73*t));
 float slash=(.156*(n-.45)+.147*(clouding-.52))*(1.48-.932*v);
 float cover=smoothstep(-.031,.131,min(v,1.-v)+slash);
 cover=mix(cover,1.,close*.98);
 float rim=exp(-abs(.942-v+slash)*38.)+.42*exp(-abs(v-.059+slash)*29.);
 float oil=surf(chart*vec2(7.41,4.97)+vec2(.714*t,1.31*clouding));
 float wrinkle=.5+.5*cos(28.59*u-v*7.23+5.63*oil+.63*t);
 float wave=cos(8.63*chart.x-5.19*chart.y+t*1.62);
 float colour=unit(.477*n+.341*oil+.271*clouding);
 float crescent=abs(.76+.107*sin(5.31*u+.56*t)+.067*(n-.51)+.143*(clouding-.53)-v);
 float edge=exp(-34.*crescent)+.38*exp(-abs(.24-crescent)*63.);
 float vein=pow(unit(1.-abs(2.*surf(drift*1.68+vec2(clouding,t*.27))-1.)),13.);
 vec3 ink=vec3(.004,.002,.017)+vec3(.023,.006,.049)*colour*colour;
 ink+=vec3(.046,.048,.111)*pow(wrinkle,4.7)*(.27+.72*clouding);
 ink+=vec3(.491,.001,.029)*vein*(.14+.71*v)*smoothstep(.23,.84,oil+.26*wave);
 ink+=vec3(.836,.007,.042)*rim*(.27+.61*clouding+.36*crease.z);
 ink+=vec3(.451,.001,.014)*edge*(.32+.37*wave+.69*n)*(1.-.79*l);
 ink+=vec3(.107,.071,.172)*exp(-abs(1.-v-.166+.58*slash)*17.)*clouding;
 vec2 p=chart-vec2(.0,.029*sin(.93*t+.863*u));
 float pulse=awake*(1.-smoothstep(.24,.69,close));
 vec3 eyes=vec3(.0);
 if(l<.5&&pulse>.01){
  eyes=watch(p-vec2(.613,.202),1.,.181,t,pulse);
  eyes+=watch(p-vec2(.932,.362),2.,.075,t,pulse);
  eyes+=watch(p-vec2(.313,.092),3.,.049,t,pulse);
 }
 float seam=exp(-abs(1.-u)*47.);
 float strain=exp(-abs(crease.x-.34*clouding)*7.)*smoothstep(.08,.57,oil);
 float pulse_light=pow(unit(1.-abs(v-.38-fx.w*1.71)),7.);
 float squeeze=unit(close*close)*(1.-.73*l);
 vec3 burst=vec3(3.87,.036,.083)*squeeze*seam*(.34+1.7*impact(fx.w));
 burst+=vec3(2.43,.016,.079)*squeeze*(.041+.25*strain)*(.183+1.41*pulse_light);
 ALBEDO=(ink+eyes+burst)*dye;
 float tip=mix(1.-smoothstep(.967,1.015,u+.167*slash),1.,close);
 ALPHA=cover*unit(5.26*fx.y)*(.79+.21*awake)*smoothstep(.0,.023,u)*tip;
}
