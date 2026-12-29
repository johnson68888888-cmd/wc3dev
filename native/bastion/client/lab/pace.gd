# How long the laboratory takes to open, and every exhibit from the click to the picture when it is opened for the first
# time. `rest=` seconds are left between two clicks, as a visitor would (0: as fast as it goes).
extends "res://lab/qa.gd"
const SLOW=250

func frame_time()->int:
 var at:=Time.get_ticks_usec()
 await RenderingServer.frame_post_draw
 return (Time.get_ticks_usec()-at)/1000

func run(host,path:String)->void:
 game=host
 folder=path
 var rest:=float((asked("rest")+["0"])[0])
 await opened()
 for j in 3:await RenderingServer.frame_post_draw
 print("MEASURE lab opened after ms=",Time.get_ticks_msec())
 await idled(float((asked("idle")+["0"])[0]))
 var all:=[]
 for e in exhibits(asked("page")):
  all.append(await opening_of(e))
  if rest>0.:await wait(rest)
 if not all.is_empty():tell(all)
 game.shutdown(0)

# Nobody notices what is fetched meanwhile, unless a frame stands still for it.
func idled(seconds:float)->void:
 var from:=Time.get_ticks_msec()
 while Time.get_ticks_msec()-from<seconds*1000.:
  var ms:int=await frame_time()
  if ms>30:print("SLOW idle frame %3d ms at %4d"%[ms,Time.get_ticks_msec()-from])

# Milliseconds until it is seen, the slowest frame after that, and its name.
func opening_of(e:Array)->Array:
 var lab=game.lab
 await RenderingServer.frame_post_draw
 var from:=Time.get_ticks_usec()
 lab.choose(e[0],e[1],e[2])
 await settled()
 await RenderingServer.frame_post_draw
 var shown:=(Time.get_ticks_usec()-from)/1000
 var worst:=0
 for j in 6:worst=maxi(worst,await frame_time())
 return [shown,worst,"%s/%s"%[lab.book[e[0]].name,lab.seen().name]]

func tell(all:Array)->void:
 all.sort_custom(func(a,b):return a[1]>b[1])
 for r in all.slice(0,8):print("SLOW frame %3d ms after %s"%[r[1],r[2]])
 all.sort_custom(func(a,b):return a[0]>b[0])
 var over:=all.filter(func(r):return r[0]>SLOW)
 for r in over.slice(0,25):print("SLOW %4d ms, then a frame of %3d: %s"%r)
 var n:=all.size()
 print("MEASURE pace exhibits=%d median=%d p90=%d worst=%d over %d ms: %d"%[n,all[n/2][0],all[n/10][0],all[0][0],SLOW,
  over.size()])
