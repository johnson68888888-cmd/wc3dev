# Every move of the named pages must begin when it is clicked and leave the picture still: how far the ground travels on the screen while it runs.
# `shaken` measures the same with the shaking of a match switched on.
extends "res://lab/qa.gd"
const SECONDS=2.6

func run(host,path:String)->void:
 game=host
 folder=path
 var args:=OS.get_cmdline_user_args()
 var pages:=["canyon","thornwood"]
 var sets:=[]
 for a in args:
  if a.begins_with("page="):pages=Array(a.trim_prefix("page=").split(","))
  if a.begins_with("set="):sets=Array(a.trim_prefix("set=").split(","))
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=game.lab
 lab.shaking=args.has("shaken")
 var n:=0
 for p in lab.book.size():
  if lab.book[p].id not in pages:continue
  for g in lab.book[p].groups.size():
   if not sets.is_empty() and str(g) not in sets:continue
   for i in lab.book[p].groups[g].items.size():
    var d:Dictionary=lab.book[p].groups[g].items[i]
    if not d.has("unit") or d.has("missing"):continue
    lab.choose(p,g,i)
    await settled()
    for m in d.get("moves",[]).size():
     if d.moves[m].has("missing") or lab.is_passive(d.moves[m]):continue
     lab.act("move%d"%m)
     await settled()
     n+=1
     var far:=await travel()
     # Whoever is gone by now has begun as well.
     if not lab.lab_state().get("begun",true):
      failures+=1
      print("MEASURE never began ",d.name," ",d.moves[m].name)
     if far>.5 and not lab.shaking:failures+=1
     if far>.5:print("MEASURE moved ",d.name," ",d.moves[m].name," px=",snappedf(far,.1))
 print("MEASURE steady moves=",n)
 print("LAB failures=",failures)
 game.shutdown(1 if failures else 0)

# Pixels between the outermost places of one spot on the ground.
func travel()->float:
 # Five times as fast: what shakes the picture goes by the clock of the battle.
 game.set_speed(4)
 var cam:Camera3D=game.world.cam
 var spot:=cam.project_position(get_viewport().get_visible_rect().size*.5,game.world.zoom)
 var from:=cam.unproject_position(spot)
 var most:=0.
 var start:=world_time()
 while world_time()-start<SECONDS:
  await get_tree().process_frame
  most=maxf(most,cam.unproject_position(spot).distance_to(from))
 return most
