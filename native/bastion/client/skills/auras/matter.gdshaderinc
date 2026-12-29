// Linear light shared by an aura's suspended particles and its moving contours.
vec3 aura_hue(int k){
 if(k==0)return vec3(1.86,.847,.144);
 if(k==1)return vec3(.53,1.51,.33);
 if(k==2)return vec3(.54,1.37,1.74);
 if(k==3)return vec3(2.64,.613,.104);
 if(k==4)return vec3(.493,.62,2.07);
 if(k==5)return vec3(.387,1.53,1.24);
 if(k==6)return vec3(2.13,.043,.123);
 return vec3(1.04,.37,2.28);
}
vec3 radius_at(float a){
 return vec3(sin(a),0.,cos(a));
}
