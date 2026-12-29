# Use a private snapshot to approach dusk and a drill kill threshold. No player save slot is opened.
extends "res://qa/buildings.gd"

func resume_private(fixture:Dictionary,why:String)->bool:
 var exp:=RegEx.new()
 exp.compile("\\.0(?=[,}\\]])")
 var ok:bool=game.sim.restore(exp.sub(JSON.stringify(fixture,"",false,true),"",true))
 check(ok,why)
 if not ok:return false
 game.enter()
 await frames(6)
 return true

func coast()->void:
 var home:=Vector2(game.s.home[0],game.s.home[1])
 await centre(home+Vector2(2.,1.),38.)
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 doc.state.step=4120
 var w:Dictionary=doc.state.waves[0]
 w.number=2
 w.next=doc.state.step+roundi(game.catalog.climate.night.dusk*20.)+3
 if not await resume_private(doc,"advance to dusk"):return
 await centre(home+Vector2(2.,1.),38.)
 check(game.s.console.fronts.rows[0].next.omens.size()==2,"forecast both night events")
 await pointer(Vector2(game.hud.wide*.5,59.))
 check(not game.hud.tip.is_empty(),"wave briefing hover")
 await capture_tip("briefing")
 game.hud.pointer=Vector2(-100,-100)
 await play(4)
 check(game.s.console.fronts.omens.size()==2,"night omens")
 check(game.hud.chronicle.any(func(a):return "涨潮" in a[1]) and game.hud.chronicle.any(func(a):return "溺尸" in a[1]), \
  "night reports")
 await picture("high-water")
 await button("messages")
 await picture("chronicle")
 await button("messages")
 await button("skip")
 await play(6)
 game.hud.herald.clear()
 check(game.s.wave==3 and game.s.console.fronts.paths.any(func(a):return a.status==3),"red incoming lanes")
 await picture("approach")
 var old:int=game.hud.chronicle.size()
 await play(4)
 check(not game.hud.chronicle.slice(old).any(func(a):return "溺尸" in a[1]),"one landing")

func gear_order(cmd:Dictionary)->void:
 check(game.order({"op":"gear","cmd":cmd}),"gear "+cmd.act)

func armory()->void:
 game.sim.trial(Ids.heroes[0])
 game.enter()
 await centre(Vector2(0,12),28.)
 gear_order({"act":"practice"})
 var doc:Dictionary=JSON.parse_string(game.sim.snapshot())
 var owner:Dictionary=doc.state.seats[0]
 for d in owner.kit.drops:d.p=owner.leader.p
 if not await resume_private(doc,"drill equipment in reach"):return
 gear_order({"act":"sweep","min":0})
 await frames(4)
 if game.s.items.slots[0]==null:
  check(false,"equipped weapon")
  return
 for i in int(game.catalog.stores.upgrade.max):gear_order({"act":"hammer","slot":0})
 game.refresh(true)
 await frames(5)
 check(game.hud.chronicle.any(func(a):return "武器觉醒" in a[1]),"awakening notice")
 await picture("awakening")
 doc=JSON.parse_string(game.sim.snapshot())
 for i in range(1,17):doc.state.units[i].hp=0
 if not await resume_private(doc,"finish sixteen enemies in a single step"):return
 await play(1)
 check(game.s.console.streak!=null and game.s.console.streak.count>=16,"streak badge")
 check(game.hud.chronicle.any(func(a):return "杀戮连斩" in a[1]),"streak announcement")
 await picture("streak")
 await play(25)
 await pointer(Vector2(game.hud.wide-80.,85.))
 await capture_tip("frenzy")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames()
 if not await enter(2,false):
  game.shutdown(1)
  return
 game.paused=true
 await frames(6)
 check(get_viewport().size==Vector2i(3840,2160) and game.Prefs.now.gfx=="ultra","4K ultra")
 if game.threaded:
  game.set_pause(true)
  await frames(8)
  await button("skip")
  await play_steps(12)
  check(game.s.wave==1 and not game.s.console.fronts.paths.is_empty(),"worker march")
  await picture("march")
 else:
  await coast()
  await armory()
 print("BRIEF failures=",failed)
 game.shutdown(0 if not failed else 1)
