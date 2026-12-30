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
 elif key!="rewind":cam.hit(t,.49)

static func mirrors(cam,p:Vector3,q:Vector3,t:float,beat:float)->void:
 var rise:=smoothstep(-.421,-.022,t)
 var fan:=smoothstep(-.167,.29,t)
 var end:=t-beat
 var draw:=smoothstep(-.264,-.061,end)
 var drive:=smoothstep(-.107,.049,end)
 var carry:=smoothstep(.047,.319,end)
 var settle:=smoothstep(.261,1.31,end)
 var at:=p.lerp(q,.179+.612*rise+.018*fan-.261*draw+.291*drive+.32*carry-.066*settle)
 var height:=1.14+.194*rise-.217*fan-.191*draw+.171*drive-.273*settle
 var dist:=5.779+5.66*rise-1.27*fan-3.417*draw-.74*drive+1.866*carry+2.086*settle
 var pitch:=7.7+11.4*rise-.86*fan-12.51*draw-2.51*drive+1.93*carry+11.7*settle
 cam.place(at+UP*height,dist,pitch,-21.+21.*rise+13.*fan-8.94*draw+2.47*drive+10.3*carry+6.71*settle)
 cam.hit(end,1.146)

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
   reverse(cam,p,q,t)
  "phoenix":
   var wide:=smoothstep(-.119,1.107,t)-smoothstep(3.19,5.113,t)
   var lift:=smoothstep(.13,1.54,t)-smoothstep(2.493,3.445,t)
   var high:=smoothstep(2.362,2.701,t)-smoothstep(2.923,3.429,t)
   var around:=.5-.5*cos(cam.orbit.x)
   var at:=p+UP*(1.43+(4.241-1.12*around)*lift+.719*wide+2.233*high)+Vector3.FORWARD*1.54*lift
   var distance:=6.63+(11.46+3.153*around+1.21*absf(sin(cam.orbit.x)))*wide+(1.517-.183*around)*high
   cam.place(at,distance,12.-8.*lift+11.*(wide-lift),13.-30.*u)
   cam.hit(t-Arts.Book.ROWS.phoenix.after[2],.921)

static func reverse(cam,p:Vector3,q:Vector3,t:float)->void:
 var row:Dictionary=Arts.Book.ROWS.rewind
 var at:=p.lerp(q,Rewind.stride(Rewind.elapsed(t)))
 var time:=Rewind.motion(t)
 var end:float=t-row.after[-1]
 var wide:=smoothstep(-.916,-.024,t)-smoothstep(.091,.863,end)
 var pull:=smoothstep(-.436,.103,time)
 var back:=Rewind.travel(t)
 var pose:=at.lerp(p.lerp(q,.5),.89*wide)
 var focus:=pose+UP*(1.23+2.32*wide)+Vector3.FORWARD*1.449*wide
 var side:=absf(sin(cam.orbit.x))
 var high:=smoothstep(.041,.671,absf(cam.orbit.y))
 var range_by:=5.67+(10.23-.843*pull+.286*back+1.82*side+2.47*high)*wide
 cam.place(focus,range_by,8.-1.14*wide+3.7*back,-13.+23.*pull-13.*back-7.*smoothstep(.0,.716,end))
 if t<row.arrest:cam.hit(t,.73*(1.-smoothstep(.047,row.arrest,t)))
 cam.hit(end,.592)
 cam.hit(end-row.crack,.31)
