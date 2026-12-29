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
   mirrors(cam,p,q,t,row.after[-1])
  "glaive":
   var wind:=smoothstep(-.84,.442,t)
   var take:=smoothstep(.62,1.81,t)
   var at:=p.lerp(q,.05+.778*wind-.742*take)+direction.cross(UP)*1.264*sin(PI*take)
   cam.place(at+UP*1.247,5.84+5.6*wind-6.04*take,16.+12.*wind-23.*take,8.-41.*u)
   cam.hit(t-row.after[-1],.319)
  "riposte":
   var release:float=t-row.after[-1]
   var load:=smoothstep(-.841,-.17,t)
   var bind:=smoothstep(-.141,.105,t)
   var coil:=smoothstep(.07,.621,t)
   var drive:=smoothstep(-.153,.041,release)
   var throw:=smoothstep(-.032,.782,release)
   var down:=smoothstep(.381,.851,release)
   var settle:=smoothstep(.832,1.811,release)
   var high:=smoothstep(-.736,-.29,t)-smoothstep(-.123,.009,t)
   var high_guard:=smoothstep(.42,.553,t)-smoothstep(.801,1.05,t)
   var at:=p.lerp(q,.63-.153*bind-.07*coil+.196*drive+.889*throw-.241*settle)
   var height:=1.303+.194*load-.238*bind-.337*coil+.417*drive+.61*sin(PI*throw)-.571*down
   height+=.227*high+.256*high_guard
   var distance:=5.79-.71*load-.682*bind+.464*coil+.43*drive+2.86*throw+1.07*settle
   distance+=.86*high+.879*high_guard
   var pitch:=9.11-5.*load+8.2*bind-9.63*coil-3.17*drive+16.7*down
   cam.place(at+UP*height,distance,pitch,-6.-14.*high+11.3*bind-15.47*coil+4.7*throw-11.*settle)
   cam.hit(t-row.after[0],.428)
   cam.hit(release,.982)
   cam.hit(release-preload("res://skills/riposte.gd").LAND,.646)
  "brand":
   var follow:=smoothstep(-.741,.266,t)
   var at:=p.lerp(q,.163+.837*follow)
   cam.place(at+UP*(1.099+.938*follow),5.43+1.96*follow-.95*late,13.-9.*u,3.-38.*follow-11.*u)
   cam.hit(t-row.after[-1],.677)
  _:panorama(cam,key,p,q,t,u)
 if key in ["mirage","brand","glaive","salvo"]:
  for j in 3:cam.hit(t-Arts.beat(row,j),.53 if key=="salvo" else .326)
 else:cam.hit(t,.49)

static func mirrors(cam,p:Vector3,q:Vector3,t:float,beat:float)->void:
 var leap:=smoothstep(-1.078,-.149,t)
 var fan:=smoothstep(-.73,.184,t)
 var turn:=smoothstep(-.161,.764,t)
 var draw:=smoothstep(.624,1.218,t)
 var strike:=smoothstep(beat-.19,beat+.479,t)
 var settle:=smoothstep(beat+.233,beat+1.47,t)
 var at:=p.lerp(q,.067+.652*leap+.17*fan-.069*turn-.236*draw+.537*strike)
 var height:=1.16+.258*leap-.44*fan+.181*turn+.134*draw-.132*strike-.379*settle
 var dist:=5.38+6.74*leap-.57*turn-5.11*draw+.961*strike+2.31*settle
 var pitch:=8.+12.36*leap+3.673*fan-1.741*turn-16.48*draw-3.*strike+14.*settle
 cam.place(at+UP*height,dist,pitch,-27.+32.*leap+12.*fan-32.*turn-9.*draw+29.*strike+14.*settle)
 cam.hit(t-beat,.936)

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
