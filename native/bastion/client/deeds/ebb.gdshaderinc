// Falls from 1 at `b` to 0 at `a`, for edges written the other way round.
float ebb(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
