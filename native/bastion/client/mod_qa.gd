# Proof that the catalog, UI, native barracks, renderer and save codec resolve the same mod keys.
extends "res://qa.gd"

func run(host,path:String)->void:
 game=host
 out=path+"/"
 var have_watch:bool=game.catalog.sources.size()==2
 check(game.sim.problems().contains("units.jsonl:2"),"bad source skipped with file and line")
 check(game.catalog.sources[0].key=="core","base loaded")
 check(have_watch!=OS.get_cmdline_user_args().has("badonly"),"expected source count")
 await game.open_game("arena")
 await frames()
 check(game.mode=="battle","base campaign opened")
 var original:int=Ids.unit("ranger-unit")
 check(game.catalog.units[original].hp==(135 if have_watch else 120),"atomic overlay")
 if have_watch:
  var added:int=Ids.troops["watch:guard"]
  var w=game.world
  var sim=game.sim
  action("build"+str(Ids.site("barracks")))
  click(w.pixel(Vector2(6.,1.)))
  await frames()
  sim.advance(242)
  game.refresh(true)
  await frames()
  action("train"+str(added))
  await frames()
  check(game.selected().queue.size()==1 and int(game.selected().queue[0])==added,"train from UI")
  sim.advance(140)
  game.refresh(true)
  await frames()
  await shot("mod-roster")
  var active=true
  for k in [original,added]:
   for part in w.roster[k][0]:active=active and w.squads.has(part) and w.squads[part].visible
  check(active,"both models visible using the same source mesh")
  var snapshot:String=sim.snapshot()
  var saved=JSON.parse_string(snapshot)
  check(saved.state.units.any(func(u):return u.k=="watch:guard" and u.max==155),"new troop in world")
  check(game.save_game() and game.restore_game() and sim.snapshot()==snapshot,"mod save round trip")
 print("MOD QA failures=",failed)
 game.shutdown(0 if not failed else 1)
