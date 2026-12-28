// The seven-pointed star of the court, drawn stroke by stroke. Needs swell.gdshaderinc before it.
float within(float d,float edge,float soft){return 1.-smoothstep(edge-soft,edge+soft,d);}
// Distance from `p` (its radius is 1) to the nearest stroke drawn so far, `done` 0..1.
float strokes(vec2 p,float done){
 float d=9.;
 for(int k=0;k<7;k++){
  float reach=clamp(done*8.5-float(k),0.,1.);
  if(reach<.001)continue;
  float ta=float(k)*3.*TAU/7.,tb=ta+3.*TAU/7.;
  vec2 a=vec2(sin(ta),cos(ta))*.8,line=vec2(sin(tb),cos(tb))*.8-a;
  vec2 q=p-a;
  d=min(d,length(q-line*min(clamp(dot(q,line)/dot(line,line),0.,1.),reach)));
 }
 float r=length(p),turn=atan(p.x,p.y)/TAU+.5;
 if(turn<(done-.05)/.5)d=min(d,abs(r-.97));
 if(1.-turn<(done-.25)/.5)d=min(d,abs(r-.84));
 if(turn<(done-.45)/.5)d=min(d,abs(r-.31));
 // Short marks between the two rings.
 if(done>=.8)d=min(d,abs(fract(turn*28.)-.5)/28.*TAU*r+max(abs(r-.905)-.04,0.)+.006);
 return d;
}
