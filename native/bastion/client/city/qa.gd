# Input-driven integrated checks. Start with a funded sandbox so fees do not hide later tiers.
extends "res://qa.gd"

# Picks a study on the technology page and starts it.
func learn(id:String)->void:
 if not game.hud.academy:game.controls.action("academy")
 await frames()
 game.controls.action("study:"+id)
 await frames()
 action("study_go")
 await frames()

# Opens the page of what the fixture has just laid out.
func page()->void:
 game.selection_tab()
 game.hud.queue_redraw()
 await frames()

func play(n:int)->void:
 await play_steps(n)

func drag_build(p:Vector2,q:Vector2)->void:
 var e:=InputEventMouseButton.new()
 e.position=game.world.pixel(p)
 e.button_index=MOUSE_BUTTON_LEFT
 e.pressed=true
 game._input(e)
 var move:=InputEventMouseMotion.new()
 move.position=game.world.pixel(q)
 game._input(move)
 e.position=move.position
 e.pressed=false
 game._input(e)

func run(host,path:String)->void:
 game=host
 out=path+"/"
 await frames(4)
 action("new")
 await frames()
 action("arena")
 if not await battle():
  game.shutdown(1)
  return
 var sim=game.sim
 var w=game.world
 var data:Dictionary=JSON.parse_string(sim.snapshot())
 var seat:Dictionary=data.state.seats[int(game.s.seat)]
 seat.gold=20000
 seat.wood=20000
 data.state.waves[0].next=60000
 if not write_fixture(data):
  check(false,"funded opening")
  game.shutdown(1)
  return
 check(game.s.gold==seat.gold and game.s.wood==seat.wood,"funded opening")
 w.zoom=29.
 game.controls.aim()
 await frames()
 await research(w,sim)
 await garrison(w)
 await rampart(w)
 await projects(w)
 sim.trial(Ids.unit("ranger"))
 await game.enter()
 w.focus=Vector2(0.,12.)
 w.zoom=26.
 game.controls.aim()
 await frames(4)
 hotkey(KEY_W)
 click(w.pixel(Vector2(4.6,13.75)))
 await play(41)
 check(not sim.batch(-4).is_empty(),"burning ground")
 await shot("native-burn")
 print("SCIENCE QA failures=",failed)
 game.shutdown(0 if not failed else 1)

func research(w,sim)->void:
 action("build"+str(Ids.site("barracks")))
 click(w.pixel(Vector2(6.,1.)))
 await play(260)
 hotkey(KEY_F3)
 await frames()
 check(game.hud.academy,"F3")
 var gold:float=game.s.gold
 await learn("0_1")
 check(game.s.tech.jobs.size()==1,"begin")
 action("abandon")
 await frames()
 check(game.s.tech.jobs.is_empty() and game.s.gold==gold,"refund")
 for n in range(1,3):
  await learn("0_%d"%n)
  await play(300)
  check(game.s.tech.levels[0]==n,"study %d"%n)
 await shot("native-tech")
 await learn("0_3_1")
 check(game.save_game(),"save in research")
 var frozen:String=sim.snapshot()
 await play(340)
 check(game.restore_game() and sim.snapshot()==frozen,"resume in research")
 await game.enter()
 await play(330)
 check(game.s.tech.picked[0]==1 and game.s.bonus.rate<1.,"specialization")
 hotkey(KEY_F3)
 await frames()
 await learn("3_1")
 await shot("native-doctrine")
 hotkey(KEY_ESCAPE)

func garrison(w)->void:
 game.controls.action("all")
 await frames()
 click(w.pixel(Vector2(.5,.5)),MOUSE_BUTTON_RIGHT)
 await play(200)
 game.controls.action("home")
 await frames()
 var n:int=game.selected().crew.size()
 check(n>0,"garrison "+str(n))
 await shot("native-garrison")
 action("unload0")
 await frames()
 check(game.selected().crew.size()==n-1,"single dismount")
 if n>1:action("unload")
 check(game.selected().crew.is_empty(),"empty seats")
 await frames()

func rampart(w)->void:
 action("build"+str(Ids.site("wall")))
 drag_build(Vector2(-7.5,-4.5),Vector2(-3.5,-4.5))
 await play(180)
 check(game.s.sites.size()==7,"drag row")
 await page()
 action("upgrade")
 await frames()
 check(game.selected().k==Ids.site("swall"),"stone")
 # A wall stays in hand after it is laid.
 hotkey(KEY_ESCAPE)
 click(w.pixel(Vector2(-5.5,-4.5)))
 await frames()
 action("upgrade")
 await play(220)
 check(game.selected().k==Ids.site("gate") and not game.selected().vertical,"gate")
 action("build"+str(Ids.site("gate")))
 hotkey(KEY_R)
 click(w.pixel(Vector2(-9.5,1.5)))
 await play(340)
 check(game.selected().k==Ids.site("gate") and game.selected().vertical,"rotated gate")
 await shot("native-rampart")

func projects(w)->void:
 action("build"+str(Ids.site("house")))
 click(w.pixel(Vector2(-5.5,1.5)))
 await play(210)
 game.controls.action("project13")
 await frames()
 action("study_go")
 await play(560)
 check(game.selected().tier==1,"upgrade house")
 await shot("native-project")
 hotkey(KEY_F3)
 await shot("native-house")
 action("build"+str(Ids.site("brazier")))
 click(w.pixel(Vector2(3.5,4.5)))
 await play(180)
 check(game.selected().k==Ids.site("brazier"),"brazier")
 await page()
 action("skip")
 await play(60)
 check(game.s.night,"night")
 await shot("native-night")
 await play(1060)
 check(not game.s.night,"dawn")
