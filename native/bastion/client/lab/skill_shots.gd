# Camera moves for the eight casts. The lens is independent of the world-space positions used by gameplay.
extends RefCounted
const Score=preload("res://skills/sequence.gd")
const UP=Vector3.UP

static func frame(cam,key:String,p:Vector3,q:Vector3,t:float)->void:
 var row:Dictionary=Score.Book.ROWS[key]
 var end:float=t-row.after[-1]
 match key:
  "tempest":
   var high:=smoothstep(-.961,.103,t)
   var surge:=smoothstep(-.12,.311,end)
   var low:=smoothstep(.441,1.91,end)
   var at:=p.lerp(q,.13+.76*high)+UP*(1.42+1.55*high+.64*surge-2.29*low)
   cam.place(at,6.8+6.64*high+2.9*surge-1.43*low,9.-6.*high+22.*low,39.-47.*high-19.*surge)
   for i in 4:cam.hit(t-Score.beat(row,i),.83 if i==3 else .32)
  "glacier":
   var rise:=smoothstep(-.37,.61,t)
   var lean:=smoothstep(.21,1.86,t)
   var scatter:=smoothstep(-.11,.62,end)
   var at:=p.lerp(q,.12+.83*rise)+UP*(1.22+.33*rise-.43*lean+.39*scatter)
   cam.place(at,6.78+7.13*rise-3.18*lean+4.37*scatter,14.+13.*rise-22.*lean+15.*scatter,14.-38.*rise-27.*lean)
   cam.hit(t,.31)
   cam.hit(end,.73)
  "firestorm":
   var start:=smoothstep(-.76,.32,t)
   var fly:=Score.swept(t)
   var release:=smoothstep(.12,1.81,end)
   var at:=p.lerp(q,.061+.197*start+.631*fly-.17*release)+UP*(1.1+2.53*start-2.81*release)
   cam.place(at,6.1+10.4*start+1.41*release,16.-11.*start+21.*release,-19.+38.*fly+11.*release)
   cam.hit(t,.28)
   cam.hit(end,.65)
  "gate":
   var rise:=smoothstep(-1.08,.12,t)
   var advance:=smoothstep(.63,2.63,t)
   var shut:=smoothstep(-.12,1.08,end)
   var at:=p.lerp(q,.34+.63*rise-.211*advance)+UP*(.94+2.37*rise-.61*advance-1.47*shut)
   cam.place(at,8.91+5.1*rise-.94*advance+1.15*shut,7.-3.7*rise+12.9*shut,-39.-26.*rise-14.*advance)
   cam.hit(t,.64)
   cam.hit(end,.67)
  _:close_shot(cam,key,p,q,t,end,row)

static func close_shot(cam,key:String,p:Vector3,q:Vector3,t:float,end:float,row:Dictionary)->void:
 match key:
  "briar":
   var seed:=smoothstep(-.58,.37,t)
   var lock:=smoothstep(.11,1.53,t)
   var free:=smoothstep(-.129,1.23,end)
   var at:=p.lerp(q,.29+.71*seed)+UP*(1.01+.27*seed+.32*lock-.43*free)
   cam.place(at,7.42+8.13*seed-.59*lock+1.76*free,19.+17.*seed-21.*lock+13.*free,29.-37.*seed-28.*lock)
   cam.hit(t,.29)
   cam.hit(t-row.after[1],.32)
   cam.hit(end,.41)
  "rift":
   var first:=smoothstep(-.27,.02,t)
   var cross:=smoothstep(-.11,.281,t)
   var pinch:=smoothstep(-.184,-.016,end)
   var shatter:=smoothstep(.009,.348,end)
   var settle:=smoothstep(.27,.872,end)
   var at:=p.lerp(q,.179+.387*first+.14*cross+.104*pinch+.136*shatter)
   var z:=5.896+5.984*first-.22*cross-1.31*pinch+3.161*shatter
   var pitch:=7.22+6.71*first-8.29*cross-2.74*pinch+7.49*shatter+4.41*settle
   cam.place(at+UP*(1.37+.13*first+.33*cross-.51*settle),z,pitch,5.-26.*first-20.*cross-7.*shatter)
   for i in 4:cam.hit(t-Score.beat(row,i),1.046 if i==3 else .376)
  "seraph":
   var open:=smoothstep(-1.178,-.13,t)
   var settle:=smoothstep(.14,1.69,end)
   var at:=p+UP*(1.33+1.12*Score.climb(t)+.391*open-.41*settle)+Vector3.RIGHT*open*1.07
   at+=UP*1.192*smoothstep(-1.14,-.578,t)*(1.-smoothstep(-.501,.28,t))
   cam.place(at,6.78+9.35*open+1.31*settle,11.-8.*open+16.*settle,53.+26.*open+21.*smoothstep(-.11,3.7,t))
   cam.hit(t,.128)
  "bloodmoon":
   var rise:=smoothstep(-1.09,.12,t)
   var pull:=smoothstep(.67,2.42,t)
   var fade:=smoothstep(-.23,1.84,end)
   var at:=p.lerp(q,.13+.54*rise-.216*pull)+UP*(1.43+2.03*rise-1.19*fade)
   cam.place(at,8.04+6.91*rise-.97*pull+2.54*fade,11.-9.*rise+14.*fade,16.-22.*rise-17.*pull)
   cam.hit(t,.23)
   cam.hit(end,.49)
