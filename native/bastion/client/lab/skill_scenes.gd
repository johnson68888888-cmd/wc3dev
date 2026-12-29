# Compose each shot from the clock, never the previous draw or the time spent paused.
extends RefCounted
const Arts=preload("res://skills/arts.gd")
const Rewind=preload("res://skills/rewind.gd")
const UP=Vector3.UP

static func frame(cam,key:String,p:Vector3,q:Vector3,t:float)->void:
 var row:Dictionary=Arts.Book.ROWS[key]
 var u:=smoothstep(-row.hit,row.life-row.hit,t)
 var a:=smoothstep(-.672,.02,t)
 var late:=smoothstep(.0,2.7,t-row.after[-1])
 var direction:=Arts.Motion.direction(p,q)
 match key:
  "mirage":
   var spread:=smoothstep(-1.21,-.04,t)
   var home:=smoothstep(.86,1.86,t)
   var at:=p.lerp(q,.129+.672*spread+.26*home)
   cam.place(at+UP*1.25,5.78+5.19*spread-4.54*home,14.+17.*spread-21.*home,11.-49.*u)
   cam.hit(t-row.after[-1],.847)
  "glaive":
   var wind:=smoothstep(-.84,.442,t)
   var take:=smoothstep(.62,1.81,t)
   var at:=p.lerp(q,.05+.778*wind-.742*take)+direction.cross(UP)*1.264*sin(PI*take)
   cam.place(at+UP*1.247,5.84+5.6*wind-6.04*take,16.+12.*wind-23.*take,8.-41.*u)
   cam.hit(t-row.after[-1],.319)
  "riposte":
   var lift:=smoothstep(.548,1.59,t)
   var at:=p.lerp(q,.476+.591*lift)
   cam.place(at+UP*(1.098+.287*lift),5.19-.817*a+2.732*lift,9.+5.*a-9.*lift,19.-43.*u)
   cam.hit(t-row.after[0],.369)
   cam.hit(t-row.after[-1],.701)
  "brand":
   var follow:=smoothstep(-.741,.266,t)
   var at:=p.lerp(q,.163+.837*follow)
   cam.place(at+UP*(1.099+.938*follow),5.43+1.96*follow-.95*late,13.-9.*u,3.-38.*follow-11.*u)
   cam.hit(t-row.after[-1],.677)
  _:panorama(cam,key,p,q,t,u)
 if key in ["mirage","brand","glaive","salvo"]:
  for j in 3:cam.hit(t-Arts.beat(row,j),.53 if key=="salvo" else .326)
 else:cam.hit(t,.49)

static func panorama(cam,key:String,p:Vector3,q:Vector3,t:float,u:float)->void:
 var pull:=smoothstep(-1.13,.17,t)
 match key:
  "miasma":
   var at:=p.lerp(q,.073+.927*pull)
   cam.place(at+UP*1.046,5.43+8.839*pull,13.+16.*pull,14.-46.*u)
  "salvo":
   var at:=p.lerp(q,.111+.837*pull)
   cam.place(at+UP*(1.16+.716*pull),6.24+11.47*pull,14.+9.*pull,14.-35.*u)
  "banner":
   var at:=p.lerp(q,.271+.39*pull)
   cam.place(at+UP*(3.347-.126*pull),13.712-1.221*pull,9.-6.*u,-17.+32.*u)
  "rewind":
   var at:=p.lerp(q,Arts.Book.sprint(Rewind.elapsed(t)))
   var wide:=pull-smoothstep(2.081,3.49,t)
   at=at.lerp(p.lerp(q,.5),wide)
   cam.place(at+UP*(1.297+1.637*wide),5.87+8.24*wide,8.+5.*u,12.-31.*u)
   cam.hit(t-Arts.Book.ROWS.rewind.after[-1],.566)
  "phoenix":
   var wide:=smoothstep(-.38,1.59,t)-smoothstep(3.09,5.371,t)
   cam.place(p+UP*(1.43+2.171*wide),6.63+10.51*wide,12.-7.*wide,13.-44.*u)
   cam.hit(t-Arts.Book.ROWS.phoenix.after[2],.921)
