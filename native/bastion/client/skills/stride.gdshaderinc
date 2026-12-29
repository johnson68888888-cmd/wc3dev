// A cool enamel or a brushed ink wash over the actual moving silhouette. Wear follows the running direction.
vec4 stride_film(vec3 loc,vec4 state,vec3 paint,float rim){
 float weight=state.z;
 bool ink=state.w>3.5;
 float phase=state.y;
 vec2 flow=vec2(loc.z*1.46+.63*loc.x,loc.y*5.83)+vec2(phase*2.8,-.41*phase);
 float mass=surf(flow);
 float line=cloud(flow*vec2(2.68,6.41)+vec2(loc.x,mass*2.26));
 float rag=field(loc*vec3(7.74,13.3,2.47)+vec3(.0,phase,4.71*phase));
 float age=1.-smoothstep(.172,.916,weight);
 float skin=.61*mass+.473*rag+.27*(line-.5)+.27*weight+.069*loc.z-.539-.144*age;
 float grain=exp(-abs(skin-.044)*24.);
 float curl=smoothstep(.51,.799,line+.44*(rag-.56));
 float sheen=pow(rim,2.74)*(.74+.61*rag);
 float luma=dot(paint,vec3(.279,.57,.151));
 float relief=unit(sqrt(max(.0,luma))+.29*curl+.13*mass);
 vec3 shadow=ink?vec3(.008,.001,.006):vec3(.004,.041,.214);
 vec3 light=ink?vec3(.419,.083,.014):vec3(.011,.317,.914);
 vec3 edge=ink?vec3(2.32,1.387,.553):vec3(.49,1.647,2.591);
 vec3 film=mix(shadow,light,relief*(ink?.54:.93))+paint*.34;
 film+=edge*(.697*sheen+.394*grain+.743*sheen*curl+.121*curl);
 if(ink)film+=vec3(1.34,.013,.007)*(.414*grain+.31*curl);
 float alpha=smoothstep(-.089,.04,skin)*(.493+.34*sheen+.191*grain+.09*curl)*weight;
 float decay=1.-.698*age;
 float thread=smoothstep(.294,.631,line+.14*rag-.16*age);
 return vec4(film*decay,alpha*(.86-.31*age)*mix(1.,thread,.911*age));
}
