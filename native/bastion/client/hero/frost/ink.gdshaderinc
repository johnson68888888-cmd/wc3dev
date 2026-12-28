// Strokes the frost knight's spells are written with: runes with their pen, and the cold light by its heat.
vec3 cold(float k){
 return mix(mix(vec3(.04,.26,.72),vec3(.16,.72,1.35),clamp(k*2.,0.,1.)),vec3(.75,1.5,1.95),clamp(k-.5,0.,1.));
}
float die(float id,float k){return fract(sin(id*12.9898+k*7.31)*43758.5453);}
// Distance to a stroke drawn from a to b as far as the pen has come.
float stroke(vec2 p,vec2 a,vec2 b,float pen){
 if(pen<=0.)return 9.;
 vec2 pa=p-a,ba=(b-a)*min(pen,1.);
 float h=clamp(dot(pa,ba)/max(dot(ba,ba),.0001),0.,1.);
 // The chisel bites deepest where it is set down.
 return length(pa-ba*h)+.062*h*h-.022*(1.-h);
}
// Distance to rune `id` at q (y in -1..1): a stem and up to three strokes off it, some mirrored.
float rune(vec2 q,float id,float pen){
 vec2 p=vec2(q.x*(die(id,1.)<.5?-1.:1.),q.y);
 float hi=die(id,2.)*.6+.2,lo=die(id,3.)*.6-.7;
 float d=stroke(p,vec2(-.27,.85),vec2(-.27,-.85),pen*2.4);
 d=min(d,stroke(p,vec2(-.27,hi),vec2(.32,hi-.42),pen*3.-1.));
 d=min(d,stroke(p,vec2(-.27,lo),vec2(.32,lo+die(id,4.)-.35),pen*3.-1.6));
 if(die(id,5.)>.45)d=min(d,stroke(p,vec2(.32,.2),vec2(.32,-.85),pen*3.-2.));
 return d;
}
