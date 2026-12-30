// Older silhouettes dry from the ground up. Only torn fibres in the black carry leaf or red seal paste.
vec4 stride_film(vec3 loc,vec4 state,vec3 paint,float rim){
 float wet=unit(state.z);
 vec2 flow=vec2(loc.x+loc.z*.71,loc.y)*vec2(3.4,7.1);
 float pulp=surf(flow+state.y);
 float comb=cloud(flow*vec2(1.47,5.74)+pulp);
 float cut=field(vec3(flow,loc.z*4.11)+state.y);
 float loss=1.-smoothstep(.0,.87,wet);
 float high=loc.y*.55;
 float fibre_line=sin(loc.y*13.+loc.x*7.3+loc.z*4.+1.94*pulp+.34*comb);
 float torn=.58+high*.39+.65*(pulp-.5)+.47*(comb-.5)-rim*rim*.52-loss;
 float body=smoothstep(-.05,.15,torn)*smoothstep(.0,.36,wet);
 float split=(1.-smoothstep(.019,.11,abs(fibre_line)))*smoothstep(.39,.67,pulp);
 float seal=smoothstep(.59,.83,pulp)*smoothstep(.61,.82,cut);
 vec3 pigment=vec3(.004,.003,.006)+paint*.016+vec3(.018,.013,.019)*rim*pulp;
 vec3 leaf=vec3(1.64,.79,.119)*split+vec3(.69,.019,.004)*seal;
 return vec4(pigment+leaf,body*(.87+.13*wet));
}
