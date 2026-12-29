// Width and falloff of the bright filaments in plasma, ice and crystal.
float filament(float offset,float scale,float power){
 return pow(max(1.-abs(offset)*scale,0.),power);
}
