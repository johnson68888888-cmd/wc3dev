// Each new flame picks a fresh angle, radius and height.
void flame_cycle(float id,float turn,out float u,out float c,out float d,out float e){
 float lap=floor(turn);
 u=turn-lap;
 c=dice(vec2(id+mod(lap,97.)*.61,1.3));
 d=dice(vec2(id+mod(lap,97.)*.37,4.9));
 e=dice(vec2(id*2.3+mod(lap,97.)*.83,9.7));
}
