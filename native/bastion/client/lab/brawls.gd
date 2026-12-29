# Watches the big fights: pictures at the given seconds, from afar and among the fighters, how long the frames take in
# between, and what the rules' own watcher found odd. who= which fights, mass= how many times the men, at= seconds.
extends "res://lab/qa.gd"

func run(host,path:String)->void:
 game=host
 folder=path
 var who:=asked("who")
 var at:Array=asked("at").map(func(v):return float(v))
 if at.is_empty():at=[3.,9.,18.]
 await opened()
 var lab=game.lab
 lab.masses=float((asked("mass")+["1"])[0])
 lab.night=OS.get_cmdline_user_args().has("night")
 var page:int=range(lab.book.size()).filter(func(p):return lab.book[p].id=="melee")[0]
 for i in lab.book[page].groups[0].items.size():
  if not who.is_empty() and str(i) not in who:continue
  lab.choose(page,0,i)
  await settled()
  var from:=world_time()
  var frames:=[]
  for t in at:
   var last:=Time.get_ticks_usec()
   while world_time()-from<t:
    await RenderingServer.frame_post_draw
    var now:=Time.get_ticks_usec()
    frames.append((now-last)*.001)
    if now-last>30000:print("SLOW %4d ms at %.2f s"%[(now-last)/1000,world_time()-from])
    last=now
   await shot("fight-%d-%02d"%[i,int(t)])
   if OS.get_cmdline_user_args().has("close"):
    var w=game.world
    var held:=[w.focus,w.zoom]
    w.focus=thick()
    w.zoom=11.
    w.camera_update()
    lab.bare=true
    lab.queue_redraw()
    await wait(.25)
    await shot("close-%d-%02d"%[i,int(t)])
    lab.bare=false
    w.focus=held[0]
    w.zoom=held[1]
    w.camera_update()
    await RenderingServer.frame_post_draw
  frames.sort()
  var n:Dictionary=lab.lab_state()
  var times:=[frames[frames.size()/2],frames[int(frames.size()*.99)],frames[-1]]
  var id:="MEASURE fight %d %s: "%[i,lab.seen().name]
  print(id,"frame median %.1f p99 %.1f worst %.1f ms, men "%times,n.get("sides"))
  var last:Array=n.odd.last.map(func(o):return [o[0],lab.catalog.units[int(o[1])].name,snappedf(o[3],.1)])
  print("WATCH ",n.odd.counts.filter(func(c):return c[1]>0)," ",last)
 game.shutdown(0)

# Where most fighters of both sides stand close together.
func thick()->Vector2:
 var spots:=[]
 for k in game.sim.active_batches():
  if k<0:continue
  var rows:PackedFloat32Array=game.sim.batch(k)
  for i in range(0,rows.size(),16):spots.append(Vector2(rows[i+3],rows[i+11]))
 var best:=Vector2.ZERO
 var most:=-1
 for a in spots.slice(0,400):
  var n:=0
  for b in spots:n+=int(a.distance_squared_to(b)<16.)
  if n>most:
   most=n
   best=a
 return best
