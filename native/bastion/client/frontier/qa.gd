# Exercise deployed layouts through the same map picker, movement and save commands as a player.
extends "res://world/qa.gd"
var inspected:={}

func enter(index:int,fog:bool)->bool:
 action("new")
 await frames()
 action("plot"+str(index))
 await frames()
 if game.hud.fog_enabled!=fog:action("fog_0" if fog else "fog_1")
 await frames()
 action("found")
 for j in 100:
  await frames(1)
  if game.mode=="battle":break
 check(game.mode=="battle","open "+str(index))
 return game.mode=="battle"

func centre(p:Vector2,z:float)->void:
 var w=game.world
 w.focus=p
 w.zoom=z
 game.controls.aim()
 await frames()

func campaign()->void:
 if not await enter(0,true):return
 var w=game.world
 var marks=w.field.monuments
 var d:Dictionary=marks.rows[0]
 var p:=Vector2(d.x,d.z)
 check(marks.figures[0].visible and not marks.figures[1].visible,"no leaked landmarks")
 check(game.s.outposts[0][0]==0,"unclaimed mine")
 await centre(p-Vector2(0.,1.),18.)
 await shot("post-silver")
 hotkey(KEY_F10)
 check(not marks.masts[0][0].visible,"clear lettering")
 hotkey(KEY_F10)
 game.controls.action("all")
 await frames()
 var roof:Vector2=w.pixel(p,1.)
 check(marks.pick(roof)==0,"mine body click")
 click(roof,MOUSE_BUTTON_RIGHT)
 await play(24)
 check(game.s.outposts[0][1]>0 and game.s.outposts[0][1]<100,"mine progress")
 game.hud.pointer=roof
 game.hud.queue_redraw()
 await frames()
 check(not game.hud.tip.is_empty() and game.hud.tip[1].size()>0 and str(game.hud.tip[1][0]).contains(d.name),
  "claim tooltip")
 var img:=get_viewport().get_texture().get_image()
 check(img.save_jpg(out+"post-tip.jpg",.965)==OK,"claim feedback")
 await shot("post-taking")
 check(game.save_game(),"save claim")
 await play(72)
 check(game.s.outposts[0][0]==1,"mine gold")
 var gold=game.s.gold
 var income=game.s.income[0]
 await shot("post-gold")
 hotkey(KEY_L)
 await frames(5)
 await play(72)
 check(game.s.gold==gold and game.s.income[0]==income and game.s.outposts[0][0]==1,"replay claim")
 await centre(p,51.)
 await shot("post-wide")
 game.menu()
 await frames()

func inspect_posts(index:int)->void:
 if not await enter(index,false):return
 await play(2)
 var marks=game.world.field.monuments
 for i in marks.rows.size():
  var d:Dictionary=marks.rows[i]
  if inspected.has(d.skin):continue
  inspected[d.skin]=true
  check(marks.figures[i].visible and marks.masts[i][0].visible,"display "+d.name)
  var p:=Vector2(d.x,d.z)
  var z:=maxf(16.,d.get("top",3.)*2.85+6.)
  await centre(p-Vector2(0,z*.084),z)
  await shot("post-"+d.skin)
 if index==5:
  for camp in game.world.rules.maps[index].layer.camps:
   if not camp.has("wild") and not camp.get("id","") in ["caldera","crown-stag"]:continue
   var boss:bool=not camp.has("wild")
   await centre(Vector2(camp.x,camp.z)-Vector2(0.,2.8 if boss else 1.4),21. if boss else 12.)
   await shot("guard-"+camp.id)
 game.menu()
 await frames()

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(5)
 await campaign()
 for k in [5,0,1,2,3,4]:await inspect_posts(k)
 check(inspected.size()==33,"every neutral exterior")
 print("POST QA failures=",failed)
 game.shutdown(0 if not failed else 1)
