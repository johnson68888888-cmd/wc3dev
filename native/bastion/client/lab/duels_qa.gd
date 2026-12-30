# Fights of the laboratory in pictures. "pairs=0-0-0:13:1:1,…" names page-group-item, the foe's handle and both numbers.
extends Node
const PLAIN=["0-0-0:13:1:20:9","0-0-2:15:1:1:4","0-0-3:0:1:60:9","0-1-1:13:5:5:9","1-2-0:1:10:10:4","2-0-0:6:1:1:9"]

func run(game,path:String)->void:
 var pairs:=PLAIN
 var beats:=[.4,3.,7.]
 for a in OS.get_cmdline_user_args():
  if a.begins_with("pairs="):pairs=Array(a.trim_prefix("pairs=").split(","))
  if a.begins_with("at="):beats=Array(a.trim_prefix("at=").split(",")).map(func(v):return float(v))
 while game.lab==null or game.lab.priming or game.mode!="battle":await get_tree().process_frame
 var lab=game.lab
 for n in pairs.size():
  var row:PackedStringArray=pairs[n].split(":")
  var place:=row[0].split("-")
  lab.arena=true
  lab.foe=int(row[1])
  lab.friends=int(row[2])
  lab.foes=int(row[3])
  lab.gap=float(row[4])
  # A round that ends would start the clock again.
  lab.sturdy=not OS.get_cmdline_user_args().has("mortal")
  lab.choose(int(place[0]),int(place[1]),int(place[2]))
  await get_tree().process_frame
  while lab.busy or game.mode!="battle":await get_tree().process_frame
  var from:float=game.world.current.step*.05
  for b in beats:
   while game.world.current.step*.05-from<b:await get_tree().process_frame
   await RenderingServer.frame_post_draw
   get_viewport().get_texture().get_image().save_jpg(path.path_join("d%d-%03d.jpg"%[n,int(b*100)]),.9)
  print("MEASURE duel ",pairs[n]," ",JSON.stringify(lab.lab_state().get("dealt"))," ",JSON.stringify(lab.lab_state().get("sides"))," ",JSON.stringify(lab.rhythm(lab.lab_state())))
 lab.act("foes")
 lab.act("other1")
 await get_tree().process_frame
 await RenderingServer.frame_post_draw
 get_viewport().get_texture().get_image().save_jpg(path.path_join("chooser.jpg"),.9)
 lab.arena=false
 lab.choosing=false
 lab.choose(0,0,0)
 lab.act("move1")
 await get_tree().create_timer(1.2).timeout
 await RenderingServer.frame_post_draw
 get_viewport().get_texture().get_image().save_jpg(path.path_join("show.jpg"),.9)
 game.shutdown(0)
