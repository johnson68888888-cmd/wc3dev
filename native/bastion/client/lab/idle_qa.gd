# What is fetched beforehand must stay out of sight: the field looks the same before and after.
extends "res://lab/presses.gd"

func run(host,path:String)->void:
 game=host
 folder=path
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=game.lab
 var world=game.world
 # A building without moving parts.
 lab.choose(0,2,1)
 await settled()
 var before:=await film()
 var from:=Time.get_ticks_msec()
 var all:=func()->bool:return world.forge.ready_ and world.horde.ready_ and world.water.ready_
 while not all.call() and Time.get_ticks_msec()-from<20000:await get_tree().process_frame
 var ready_all:bool=all.call()
 lab.stage()
 await settled()
 var gap:=change(before,await film())
 var seen_:=[]
 for effects in [world.forge,world.horde,world.water]:
  for node in effects.find_children("*","VisualInstance3D",true,false):
   if node.is_visible_in_tree() and not node is Light3D:seen_.append(str(node))
 failures+=int(not ready_all)+int(gap>40.)+int(not seen_.is_empty())
 print("MEASURE fetched in ms=",Time.get_ticks_msec()-from," changed patches=",gap," left visible=",seen_.slice(0,5))
 print("LAB failures=",failures)
 game.shutdown(1 if failures else 0)
