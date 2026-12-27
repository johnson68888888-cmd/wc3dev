# Use the actual click targets and the threaded launcher on every lobby preset.
extends "res://thread_qa.gd"

func edit(i:int,column:int,j:int)->void:
 action("edit%d%d"%[i,column])
 await frames()
 action("opt"+str(j))
 await frames()

func configure()->void:
 var ui=game.hud
 action("new")
 await frames()
 await shot("lobby-solo")
 action("format1")
 await frames()
 check(ui.participants().size()==3 and ui.active_format()==1,"recommended coalition")
 await shot("lobby-coop")
 await edit(1,2,0)
 check(not ui.allowed_to_start() and ui.hit(Vector2(1400,800))=="block","duplicate flag disables launch")
 await shot("lobby-duplicate")
 await edit(1,2,1)
 await edit(2,3,4)
 await edit(2,1,3)
 check(ui.active_format()==3 and ui.towns[2].skill==4,"teams and skills")
 await edit(1,0,1)
 check(ui.local_town()==1,"change player")
 click(ui.on_chart(ui.location(2)))
 await frames()
 check(ui.towns[1].spot==2 and ui.towns[2].spot==1,"exchange towns on map")
 await edit(2,0,0)
 check(ui.participants().size()==2 and ui.allowed_to_start(),"close city")
 ui.remember_table()
 action("format0")
 await frames()
 ui.prepare_lobby(true)
 await frames()
 check(ui.local_town()==1 and ui.towns[1].spot==2 and ui.towns[2].kind==0,"remember settings")
 action("plot6")
 await frames()
 check(ui.towns.size()==3,"small map capacity")
 action("format2")
 await frames()
 await shot("lobby-small")
 action("plot0")
 await frames()

func launch(preset:int)->void:
 var ui=game.hud
 action("format"+str(preset))
 await frames()
 if preset==3:
  await edit(2,0,1)
  action("uncover")
  await frames()
 if preset==2:await shot("lobby-skirmish")
 action("found")
 if not await wait_for(arrived,"deploy "+str(preset)):return
 await frames()
 var own:=false
 for b in game.s.sites:
  if b.own and b.k==Ids.site("cc"):own=Vector2(b.x,b.z)==ui.home
 check(own,"player town position")
 if preset==3:check(game.s.sites.size()==3,"all three bases visible without mist")
 if preset==1:await shot("lobby-play")
 action("speed4")
 action("pause")
 await wait_for(func():return game.s.step>=100,"active match")
 action("pause")
 await wait_for(settled,"quiescent")
 game.menu()
 await frames()
 action("new")
 await frames()

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames()
 await configure()
 for i in 4:await launch(i)
 print("LOBBY QA failures=",failed)
 game.shutdown(0 if not failed else 1)
