// Deterministic phase for sparks, rain and bells.
float phase_noise(float x,float rate,float scale){
 return fract(sin(x*rate)*scale);
}
