// A bolt struck through, over a machine that stands still: red for want of current, pale for one switched off.
shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,depth_test_disabled,shadows_disabled,fog_disabled;
varying flat float off;
void vertex(){
 off=INSTANCE_CUSTOM.x;
 vec3 p=MODEL_MATRIX[3].xyz+(INV_VIEW_MATRIX[0].xyz*VERTEX.x+INV_VIEW_MATRIX[1].xyz*VERTEX.y)*1.7;
 POSITION=PROJECTION_MATRIX*VIEW_MATRIX*vec4(p,1.);
}
float edge(vec2 p,vec2 a,vec2 b){
 vec2 d=b-a;
 return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
void fragment(){
 vec2 p=UV*64.;
 const vec2 at[6]={vec2(36.,6.),vec2(18.,35.),vec2(31.,35.),vec2(27.,58.),vec2(47.,27.),vec2(33.,27.)};
 float d=edge(p,vec2(10.,12.),vec2(54.,54.));
 for(int k=0;k<6;k++)d=min(d,edge(p,at[k],at[(k+1)%6]));
 float soft=fwidth(p.x);
 float body=1.-smoothstep(4.5-soft,4.5+soft,d);
 if(body<.01)discard;
 vec3 tint=off>.5?vec3(.485,.509,.565):vec3(1.,.102,.045);
 ALBEDO=mix(tint,vec3(.006,.004,.003),smoothstep(1.75-soft,1.75+soft,d));
 ALPHA=body;
}
