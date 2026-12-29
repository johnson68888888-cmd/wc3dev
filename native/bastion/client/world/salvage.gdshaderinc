// Relief in the moving triangle's UV basis. Derivatives keep it aligned after a flag bends or a shard rolls.
uniform sampler2D painted : source_color,filter_linear_mipmap_anisotropic,repeat_disable;
uniform sampler2D polish : filter_linear_mipmap,repeat_disable;
uniform sampler2D carved : filter_linear_mipmap,repeat_disable;

vec3 relief_normal(vec3 pos,vec3 normal,vec2 st,float amount){
 vec3 p=dFdx(pos),q=dFdy(pos);
 vec2 s=dFdx(st),t=dFdy(st);
 vec3 a=cross(q,normal),b=cross(normal,p);
 vec3 r=a*s.x+b*t.x,u=a*s.y+b*t.y;
 vec2 slope=(texture(carved,st).xy*2.-1.)*amount;
 float k=inversesqrt(max(1.e-15,max(dot(r,r),dot(u,u))));
 return normalize(normal+(slope.x*r+slope.y*u)*k);
}
