# How long a click in the laboratory takes until the answer is on the screen, and the worst frame after it.
extends Node
var game

func click(id:String,name_of:String)->void:
 var lab=game.lab
 await RenderingServer.frame_post_draw
 var from:=Time.get_ticks_usec()
 lab.act(id)
 while lab.busy or game.mode!="battle":await get_tree().process_frame
 var staged:=Time.get_ticks_usec()
 await RenderingServer.frame_post_draw
 var seen:=Time.get_ticks_usec()
 var worst:=0
 var prev:=seen
 while prev-seen<700000:
  await RenderingServer.frame_post_draw
  var now:=Time.get_ticks_usec()
  worst=maxi(worst,now-prev)
  prev=now
 print("MEASURE click %-22s staged=%4d shown=%4d worst frame after=%4d ms"%[name_of,(staged-from)/1000,(seen-from)/1000,worst/1000])

func run(host,_path:String)->void:
 game=host
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=game.lab
 await get_tree().create_timer(7.).timeout
 for pass_no in 2:
  for id in ["mode:duel","count2","rival13","foes","foes","swap","mode:show","item0","item1","do:walk","do:attack","move0","move1","replay","slow","slow","night","night","page1","item3","do:attack","move0","page2","move0","page4","move0","page6","page0"]:
   await click(id,"%d %s"%[pass_no,id])
 game.shutdown(0)
