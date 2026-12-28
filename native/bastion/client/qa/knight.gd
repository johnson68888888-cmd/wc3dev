# The frost knight's casts step by step, in a real drill. take=wyrm|raise|nova|small, at= seconds after the key, zoom= metres.
extends RefCounted
const SLOTS={"nova":0,"raise":1,"wyrm":4}
const SMALL=[["ghoulBurst",2.5,.82],["dismiss",.6,.7],["soul",1.65,1.],["frostTip",2.,.48],["frostmourne",2.2,.68],["claw",.5,.3],["snowFront",0.,.78],["breath",4.5,.85]]

func option(key:String,plain:String)->PackedStringArray:
 for a in OS.get_cmdline_user_args():
  if a.begins_with(key+"="):return a.trim_prefix(key+"=").split(",")
 return plain.split(",")

func run(tour)->void:
 var game=tour.game
 tour.action("choose")
 await tour.frames()
 tour.action("drill"+str(tour.Ids.heroes[3]))
 if not await tour.enter("knight"):return
 var w=tour.w
 var start:String=game.sim.snapshot()
 for take in option("take","nova,raise,wyrm,small"):
  tour.check(game.sim.restore(start),"back to the start")
  game.enter()
  await tour.frames()
  game.hud.follow=-1
  var lead:=Vector2(game.s.leader.x,game.s.leader.z)
  var aim:=lead+Vector2(4.6,3.)
  if SLOTS.has(take):
   tour.key(game.Prefs.key("skill%d"%SLOTS[take]))
   if game.hud.casting>=0:
    await tour.frames()
    tour.click(w.pixel(aim))
    lead=aim
   await tour.step(1)
   tour.check(game.s.leader.cast!=null and game.s.leader.cast>=15,"cast "+take)
  var gone:=0 if take=="small" else 1
  var begun:int=game.s.step
  for a in option("at",".2,.4,.6,.9,1.3,1.7,2.3"):
   var due:=roundi(float(a)*20.)
   if take=="small":
    game.s.effects=small(lead,begun,due)
    w.current.effects=game.s.effects
   else:
    await tour.step(due-gone)
    gone=due
   for z in option("zoom","24"):
    await tour.view("%s-%s-%03d"%[take,z,roundi(float(a)*100.)],lead,float(z))
 await tour.leave()

func small(p:Vector2,now:int,age:int)->Array:
 var rows:=[]
 for i in SMALL.size():
  var c:Array=SMALL[i]
  var at:=p+Vector2(-9.+i%4*6.,-3.+floorf(i/4.)*6.)
  rows.append({"id":i+900,"key":c[0],"p":[at.x-1.5 if c[0]=="snowFront" else at.x,at.y],"q":[at.x+1.6 if c[0]=="snowFront" else at.x,at.y],"radius":c[1],"start":now-age,"life":ceili(c[2]*20.),"seat":0})
 return rows
