# Drive the actual asynchronous client. Never touches the player's save slot.
extends "res://qa.gd"

func arrived()->bool:
 return game.mode=="battle" and game.threaded

# The same display fixture for single-player and multiplayer results. Keep the live recording untouched.
func result_page(win:int,rows:Array=[])->void:
 game.s=game.s.duplicate(true)
 game.s.status=win
 game.s.wave=game.s.waveLimit if win==1 else 7
 game.s.step=24360
 game.s.kills=2741
 game.s.company.score=94 if win==1 else 53
 game.s.company.scores=rows
 game.s.company.run={"kills":[812,96,1240,388,205,0],"dealt":48210.,"taken":3120.,"gold":[5230,4980],
  "wood":[2110,1980],"built":31,"lost":4,"items":[12,6,3,1],"leaks":[0,0,0,1,0,2],"crowd":62}
 game.dialog=true
 game.hud.judged=""
 game.hud.queue_redraw()
 await frames(1)
 await wait_for(func():return game.hud.buttons.any(func(b):return b[1]=="record"),"record button on result page")
 check(game.hud.verdict.size()==2 and game.hud.verdict[0]==game.s.company.score,"result score %d"%game.s.company.score)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames()
 action("new")
 await frames()
 action("arena")
 if await wait_for(arrived,"worker launch"):
  await frames()
  await controls()
  await frames()
  await regions()
 print("THREAD QA failures=",failed)
 game.shutdown(0 if not failed else 1)

# The panel put together from the changes, beside the one the worker holds.
func whole(id:String)->void:
 check(game.board==JSON.parse_string(game.sim.summary()),"changes add up "+id)

func controls()->void:
 var w=game.world
 check(game.paused and game.s.step==0,"paused before orders")
 action("build"+str(Ids.site("barracks")))
 click(w.pixel(Vector2(6.,1.)))
 await wait_for(settled,"commit while paused")
 check(game.s.sites.size()==2 and game.s.gold==180,"barracks accepted")
 check(game.sim.check_site(Ids.site("barracks"),6.,1.,false)!="","preview retired")
 game.order({"op":"build","k":Ids.site("barracks"),"p":[6.,1.]})
 await wait_for(settled,"race rejected")
 check(game.s.sites.size()==2 and game.s.gold==180,"no duplicate debit")
 game.controls.action("all")
 await wait_for(settled,"all troops")
 check(game.s.count==4,"selection")
 game.controls.action("speed4")
 game.controls.action("pause")
 var t:=Time.get_ticks_usec()
 if not await wait_for(func():return game.s.step>=120,"5x worker throughput"):return
 print("CLOCK steps=",game.s.step," usec=",Time.get_ticks_usec()-t," speed=",game.speed)
 check(game.speed==4,"5x without dropped time")
 whole("after a fast run")
 game.controls.action("pause")
 await wait_for(settled,"pause boundary")
 var saved:int=game.s.step
 await frames(30)
 check(game.s.step==saved,"no advancement when paused")
 var camera:Vector2=w.focus
 var wallet:=[game.s.gold,game.s.wood]
 check(wallet[0]==190,"first production payment")
 check(game.save_game(),"write")
 await wait_for(settled,"durable save")
 check(game.saved and FileAccess.file_exists(game.slot),"slot published")
 game.controls.action("pause")
 await wait_for(func():return game.s.step>saved+12,"resumed")
 game.controls.action("menu")
 game.controls.action("load")
 if not await wait_for(arrived,"load in play"):return
 await frames()
 whole("after loading")
 check(game.s.step==saved and [game.s.gold,game.s.wood]==wallet and w.focus==camera and game.speed==4,"atomic restore")
 check(game.save_game(0,game.menu),"save and return request")
 await wait_for(func():return game.mode=="menu","return after write")
 game.controls.action("load")
 await wait_for(arrived,"load from menu")
 check(game.s.step==saved and game.s.count==4,"reload after return")

func regions()->void:
 for i in 14:
  game.menu()
  await frames()
  game.controls.action("new")
  var k:=5 if i%2==0 else 0
  game.hud.region_select(k)
  game.controls.action("found")
  if not await wait_for(arrived,"open "+str(i)):return
  game.controls.action("pause")
  if not await wait_for(func():return game.s.step>=4,"steps "+str(i)):return
  check(game.s.trip.key==k and game.world.span==game.hud.sheet_maps[k].n,"no stale frame")
  game.controls.action("pause")
  await wait_for(settled,"finish "+str(i))
  whole(str(i))
  await frames(10)
  print("MEMORY ",OS.get_process_id()," ",i," ",k," ",OS.get_static_memory_usage()," ",
   Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED)," ",get_tree().get_node_count())
