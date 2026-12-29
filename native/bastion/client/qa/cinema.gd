# Copy a league record into the QA folder as battle.b3r. Only the isolated QA slot can be written here.
extends "res://qa/buildings.gd"

func settle(why:String)->bool:
 var ready:=func():return game.viewing() and settled() and game.s.replay.goal==null
 if not await wait_for(ready,why,60.):return false
 print("playhead ",game.s.step," ",why)
 check(game.s.replay.error==null,why)
 if game.s.replay.error!=null:print(game.s.replay.error)
 return game.s.replay.error==null

func movie()->void:
 var ui=game.hud
 action("new")
 await frames(4)
 await button("page_reels")
 check(ui.page_open=="reels" and ui.reels.size()>0,"saved battles listed")
 await picture("reels")
 var tape:=out+"battle.b3r"
 var before:=FileAccess.get_sha256(tape)
 var n:int=ui.reels.find_custom(func(r):return r.path.get_file()=="battle.b3r")
 if n<0:
  check(false,"missing QA recording")
  return
 action("reel_open:%d"%n)
 if not await settle("load league recording"):return
 if not await reach_step(1):return
 check(game.threaded and not game.paused and game.s.step>0,"rolling on a background clock")
 if not await transport():return
 var bar:Rect2=ui.timeline
 var goal:=roundi(float(game.s.replay.until)*.41)
 select_area(bar.get_center(),bar.position+bar.size*Vector2(.41,.5))
 if not await settle("drag timeline"):return
 check(int(game.s.step)==goal and game.s.replay.checked>0,"reached playhead exactly")
 if not await viewpoints(bar,goal):return
 hotkey(KEY_ESCAPE)
 await frames(6)
 check(game.mode=="menu" and ui.page_open=="reels" and not game.viewing(),"escape to library")
 check(before==FileAccess.get_sha256(tape) and not FileAccess.file_exists(game.slot_path(1)),"no file overwritten")
 await desync(ui,tape)

func transport()->bool:
 hotkey(KEY_SPACE)
 if not await settle("space to pause"):return false
 var held:int=int(game.s.step)
 hotkey(KEY_B)
 click(Vector2(711,300),MOUSE_BUTTON_RIGHT)
 check(not game.order({"op":"skip"}) and not game.save_game(1),"read only")
 await frames(8)
 check(held==int(game.s.step) and not game.dialog,"frozen while paused")
 await picture("paused")
 hotkey(KEY_5)
 if not await settle("fast forward"):return false
 if not await reach_step(held+1):return false
 check(not game.paused and game.rate()==8. and game.s.step>held,"8x through a number key")
 action("reel_play")
 if not await settle("pause through button"):return false
 held=int(game.s.step)
 hotkey(KEY_RIGHT)
 if not await settle("seek forward"):return false
 check(game.s.step==held+200 and game.paused,"right adds ten seconds")
 action("reel_back")
 if not await settle("seek back"):return false
 check(game.s.step==held,"back exact to a step")
 return true

func viewpoints(bar:Rect2,goal:int)->bool:
 var cities:Array=game.s.replay.cities
 check(cities.size()==3,"three perspectives")
 if cities.size()<3:return false
 var other:int=int(cities[1].id)
 action("eye:%d"%other)
 if not await settle("second town"):return false
 check(int(game.s.replay.eye)==other and int(game.s.seat)==other,"command post and fog of the other town")
 await picture("second")
 action("eye:all")
 if not await settle("whole battlefield"):return false
 check(game.s.replay.eye==null and int(game.s.step)==goal,"no time passed during switch")
 await centre(Vector2.ZERO,118.)
 await picture("whole")
 action("rate:0")
 if not await settle("play slowly"):return false
 if not await reach_step(goal+1):return false
 check(game.rate()==.5 and not game.paused,"half speed")
 action("reel_play")
 if not await settle("pause at half speed"):return false
 click(Vector2(bar.end.x,bar.get_center().y))
 if not await settle("finish and verify"):return false
 check(game.s.replay.end and game.paused and not game.dialog,"no live battle results")
 await picture("complete")
 click(bar.position+bar.size*Vector2(.6,.5))
 if not await settle("rewind a finished battle"):return false
 check(game.s.step==roundi(game.s.replay.until*.6) and game.paused,"rewind away from the result")
 var sites:Dictionary=game.world.works.sites
 for rec in sites.values():
  if rec.has("frame"):check(rec.arm.transform.is_finite(),"siege arm rewound")
 check(game.world.cut==game.sim.felled(),"trees match the earlier step")
 click(Vector2(bar.end.x,bar.get_center().y))
 if not await settle("check the same ending twice"):return false
 action("reel_play")
 if not await settle("restart at zero"):return false
 check(not game.paused and game.s.step<200,"restart")
 return true

func desync(ui,tape:String)->void:
 var fault:=out+"desync.json"
 var raw:=FileAccess.get_file_as_string(tape)
 var segment:=raw.find("\"hash\":\"",raw.find("\"checks\":"))
 if segment>=0:
  segment+=8
  var file:=FileAccess.open(fault,FileAccess.WRITE)
  file.store_string(raw.left(segment)+"0000000000000000"+raw.substr(segment+16))
  file.close()
  ui.open_reel(fault)
  if not await settle("load recording from a path"):return
  hotkey(KEY_5)
  await wait_for(func():return game.s.replay.error!=null,"corrupted replay detected")
  check(game.s.step==100 and game.paused and game.s.replay.error!=null,"first mismatch and no further orders")
  await picture("desync")
  action("reel_exit")
  await frames(5)
 else:check(false,"missing checks in the recording")
 game.open_game("arena")
 if not await battle():return
 check(not game.viewing() and game.order({"op":"pause","paused":true}),"normal play after exit")
 await frames(6)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames(6)
 check_display()
 await movie()
 print("CINEMA failures=",failed)
 game.shutdown(0 if not failed else 1)
