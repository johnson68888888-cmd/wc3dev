// Keep unclamped silhouettes separate from the bounded grazing term on lit meshes.
float rim_light(vec3 n,vec3 eye){return 1.-abs(dot(n,eye));}
float grazing(vec3 n,vec3 eye){return 1.-min(abs(dot(n,eye)),1.);}
float front_rim(vec3 n,vec3 eye){return 1.-clamp(dot(n,eye),0.,1.);}
