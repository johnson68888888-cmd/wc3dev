// Build the tangent frame from screen derivatives on meshes that ship without tangents.
vec3 relief_normal(vec3 px,vec3 py,vec2 uv,vec3 n,vec2 b,float min_z){
 vec2 ux=dFdx(uv),uy=dFdy(uv);
 float area=sign(ux.x*uy.y-ux.y*uy.x);
 vec3 side=(px*uy.y-py*ux.y)*area;
 side=normalize(side-n*dot(n,side)+vec3(1e-6,0.,0.));
 vec3 across=cross(n,side)*area*sign(dot(cross(px,py),n));
 return normalize(side*b.x+across*b.y+n*sqrt(max(min_z,1.-dot(b,b))));
}
