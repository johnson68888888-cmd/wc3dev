// The raven wings of the awakened watcher: a sculpted wing with weight, half folded behind his shoulders. Dark plumage in
// the light of the world; only the bone and the bronze quills still glow.
// Mesh: root at the origin, +X outwards, +Y up, +Z ahead of him, one metre from the lowest tip to the wrist.
// fx: beat from -1 to 1, how far it is burnt away, how far it is laid back (below 0: flung open), seed.
shader_type spatial;
render_mode cull_disabled;
#include "res://skills/fibre.gdshaderinc"
uniform sampler2D paint:source_color,filter_linear_mipmap_anisotropic;
uniform sampler2D bump:hint_normal,filter_linear_mipmap_anisotropic;
uniform float clock;
varying vec3 spot;
varying flat vec4 fx;
vec2 turned(vec2 p,float a){return vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));}
void vertex(){
 fx=INSTANCE_CUSTOM;
 spot=VERTEX;
 vec3 p=VERTEX,n=NORMAL;
 float far=clamp(length(p.xy),0.,1.2);
 // The arm opens first and the tips come after it. In the wind of a run every feather streams back.
 float late=far*1.1;
 float open=.13*fx.x+.05*sin(clock*1.7-late*2.2+fx.w);
 float wide=max(0.,-fx.z),back=max(0.,fx.z);
 float lift=mix(.07*far,.2+.12*far,wide)*fx.x;
 float low=smoothstep(.15,-.6,p.y);
 float flutter=low*(.018*sin(clock*3.1+p.x*9.+fx.w)+.03*back*sin(clock*11.+p.x*13.+p.y*5.));
 float yaw=.4+.15*back-.25*wide-open*(.4+far);
 // Flung open, the hanging feathers swing out and up like the fingers of a hand.
 p.xy=turned(p.xy,lift+.3*back*smoothstep(0.,.5,far)+wide*.62*smoothstep(0.,.6,far)*smoothstep(.0,.5,p.x));
 p.x*=1.+.22*wide;
 // The feathers slide off his cape to the side instead of through it.
 float hem=.1+.2*max(0.,-p.y),past=p.x-hem;
 p.x=mix(p.x,hem+.5*(past+sqrt(past*past+.003)),smoothstep(0.,.15,-p.y));
 // Only the bone goes through cape and hair to his back. It bends away at once and carries the feathers clear of both.
 p.z-=flutter+.34*back*low+.22*smoothstep(0.,.2,spot.x);
 p.xz=turned(p.xz,-yaw);
 n.xz=turned(n.xz,-yaw);
 VERTEX=p;
 NORMAL=n;
}
void fragment(){
 vec3 ink=texture(paint,UV).rgb;
 // It grows out of embers and goes back into them, tips first.
 float grain=cloud(spot.xy*21.)*.6+.4*cloud(spot.yx*63.+3.);
 float edge=grain*.75+.4-length(spot.xy)*.55-fx.y*1.5+.32;
 if(edge<0.)discard;
 float grey=dot(ink,vec3(.3,.5,.2));
 ALBEDO=mix(vec3(grey),ink,.55)*vec3(.82,.78,.86);
 // Old bronze and smoked bone, never flesh.
 float quill=smoothstep(.035,.13,ink.r-ink.b);
 ALBEDO=mix(ALBEDO,grey*vec3(.62,.44,.25),quill);
 ROUGHNESS=mix(.62,.36,smoothstep(.03,.2,grey));
 METALLIC=.12+.5*quill;
 SPECULAR=.6;
 vec3 px=dFdx(VERTEX),py=dFdy(VERTEX),n=normalize(NORMAL),face=normalize(cross(py,px));
 face*=sign(dot(face,VIEW));
 if(dot(n,face)<0.)n=-n;
 vec3 b=texture(bump,UV).xyz*2.-1.;
 b.xy*=.7;
 vec2 ux=dFdx(UV),uy=dFdy(UV);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 NORMAL=normalize(side*b.x+across*b.y+n*sqrt(max(.05,1.-dot(b.xy,b.xy))));
 float rim=pow(1.-abs(dot(NORMAL,VIEW)),4.);
 // The bone and the bronze quills still hold the heat: it breathes along them, brightest at his shoulder.
 float breath=.55+.45*sin(clock*1.3-length(spot.xy)*6.+fx.w);
 float near=1.-smoothstep(.1,.95,length(spot.xy));
 float burn=1.-smoothstep(0.,.05,edge);
 EMISSION=vec3(.05,.045,.075)*rim+vec3(2.6,1.45,.5)*quill*square(grey)*grain*(.1+1.6*near*breath)*(1.+2.*max(0.,-fx.z))+vec3(3.2,1.,.16)*burn*step(.02,fx.y);
}
