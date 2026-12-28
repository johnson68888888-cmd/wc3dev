// The matter of every light that is not fire, after the water blade and the sun of the skill library: a dark, clear body
// that bends what lies behind it, folds with a groove of shadow beside each thin bright line, and holes eaten from its back.
#include "res://fire/tongue.gdshaderinc"
uniform sampler2D back:hint_screen_texture,filter_linear,repeat_disable;
float streak(float x,float w){float k=max(1.-abs(x)/w,0.);return k*sqrt(k);}
// `s` along the cut, `v` from its back 0 to its edge 1, `u` how much is gone, `ends` how much of it is there at all.
vec4 cut_air(float s,float v,float u,float seed,vec3 tint,float ends,vec2 screen){
 float n=cloud(vec2(s*5.+seed*7.3,v*1.1-u*1.9));
 float m=cloud(vec2(s*8.3-u*2.7,v*4.6+n*2.3+seed*3.1));
 float f=cloud(vec2(s*13.+seed,v*21.+m*3.4+n*2.));
 float fold=v+(n-.5)*.46+(m-.5)*.2;
 float left=smoothstep(0.,.11,v*.92+(m-.5)*1.15+(f-.5)*.62-.21-u*1.05)*ends;
 // The edge itself is a hair, never a band, and it wanders and breaks off.
 float lip=smoothstep(.915,.965,v+(m-.5)*.06+(f-.5)*.03)*(1.-smoothstep(.97,1.,v));
 float broken=smoothstep(.34,.66,f*.7+m*.35);
 float line=streak(fold-.8,.085)+streak(fold-.55,.05)*.62+streak(fold-.31,.04)*.36;
 line*=.16+1.15*broken;
 float hair=pow(max(1.-abs(f-.52)*7.,0.),2.)*.17*v;
 float groove=max(1.-smoothstep(.025,.1,abs(fold-.68)),.7*(1.-smoothstep(.02,.07,abs(fold-.44))));
 float most=max(max(tint.r,tint.g),max(tint.b,.001));
 vec3 hue=tint/most;
 vec3 seen=texture(back,screen+vec2(n-.5,m-.5)*.045).rgb;
 vec3 body=mix(seen*mix(vec3(1.),hue,.6),hue*.035,.36+.5*groove)+hue*(.02+.08*m*broken);
 vec3 pale=mix(tint,vec3(most),.42);
 float cover=left*mix(.32,.74,smoothstep(.1,.8,v));
 vec3 light=(tint*(line*1.25+hair)+pale*(lip*(.2+1.2*broken)+streak(fold-.8,.03)*broken*.7))*left*(1.-u*.6);
 return vec4(body*cover+light,cover);
}
// A gathering of light: hot folds over dark ones, drawn round its middle, its rim torn away. Never a smooth ball.
// `p` across it -1..1, `t` its own time.
vec4 plasma(vec2 p,float t,float seed,vec3 tint){
 float d=length(p);
 float most=max(max(tint.r,tint.g),max(tint.b,.001));
 vec3 hue=tint/most;
 float power=min(most,1.6);
 // Big folds drift, the fine ones are dragged through them. It hardly turns as a whole.
 float turn=(1.-d)*.9-t*.5;
 vec2 q=mat2(vec2(cos(turn),sin(turn)),vec2(-sin(turn),cos(turn)))*p;
 float n=cloud(q*2.1+vec2(seed*5.,t*.6));
 float m=cloud(q.yx*4.7+n*3.1+vec2(-t*.8,seed*3.));
 float f=cloud(q*11.+m*4.1-t*.5);
 float heat=n*.5+m*.34+f*.16;
 // Threads of light in thin, torn air. There is no even colour anywhere: between the threads it is nearly clear.
 float away=max(1.-d,0.);
 float there=smoothstep(0.,.55,away*1.15-.25+(m-.5)*1.1+(n-.5)*.7)*smoothstep(0.,.35,away);
 float thread=pow(max(1.-abs(heat-.5)*15.,0.),3.)+.7*pow(max(1.-abs(m*.6+f*.4-.55)*17.,0.),3.);
 float heart=pow(max(1.-d*2.6,0.),2.2);
 vec3 c=hue*hue*(.05+.4*pow(clamp(heat*1.5-.35,0.,1.),3.))*away+mix(hue,vec3(1.),.4*away)*thread*(.25+.95*away);
 c=c*there+mix(hue,vec3(1.),.5)*heart*(.35+.65*n);
 return vec4(c*power,there*.2*away);
}
