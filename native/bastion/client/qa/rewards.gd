# Private fixtures enter through the QA executable and use the battle's own command card and item bar.
extends "res://qa/brief.gd"

func conquest()->void:
 var d:Dictionary=game.hud.realm_rows()[0]
 var fixture:Dictionary=JSON.parse_string(game.sim.snapshot())
 var own:Dictionary=fixture.state.seats[0]
 var land:Dictionary=own.frontier
 var layer:Dictionary=game.catalog.maps[0].layer
 for key in d.sites:
  if layer.sites[key].kind=="seat":continue
  land.claims[key].own=true
  land.claims[key].progress=1.
 var removed:={}
 for enemy in fixture.state.units:
  if d.camps.has(float(enemy.get("camp",0))-1.):removed[enemy.id]=true
 fixture.state.units=fixture.state.units.filter(func(u):return not removed.has(u.id))
 fixture.state.wilderness=fixture.state.wilderness.filter(func(a):return not removed.has(a.id))
 for key in d.camps:
  fixture.state.camps[key].left=0
  fixture.state.camps[key].chief=0
 if not await resume_private(fixture,"domain almost liberated"):return
 await centre(Vector2(d.x,d.z),38.)
 await play(int(game.catalog.frontier.every)+2)
 check(game.s.console.realms[0][1],"first domain blessing")
 check(game.hud.chronicle.any(func(a):return "拿下" in a[1]),"domain journal")
 await picture("liberation")
 var ui=game.hud
 var models=game.world.field.monuments
 var i:int=d.sites[0]
 var site:Dictionary=models.rows[i]
 await centre(Vector2(site.x,site.z),26.)
 var cam:Camera3D=game.world.cam
 var top:=cam.unproject_position(models.masts[i][0].position)
 var bottom:=cam.unproject_position(models.figures[i].position)
 await pointer((top+bottom)*.5)
 var lines:Array=ui.domain_lines(i)
 check(lines.size()==1 and "已拿下" in lines[0],"boon retained")
 await capture_tip("blessing")

func artifact(i:int)->void:
 game.sim.trial(Ids.heroes[i])
 game.enter()
 await frames()
 var fixture:Dictionary=JSON.parse_string(game.sim.snapshot())
 var owner:Dictionary=fixture.state.seats[0]
 var altar:Dictionary=fixture.state.sites[-1]
 altar.k="core:altar"
 altar.p=[4.5,12.5]
 owner.kit.mats[2]=2
 owner.gold=600
 fixture.state.units=fixture.state.units.slice(0,1)
 if not await resume_private(fixture,"drill altar %d"%i):return
 await centre(Vector2(1.,12.),25.)
 check(game.order({"op":"pick","id":int(altar.id)}),"pick altar")
 await frames(6)
 var recipe:Dictionary=game.catalog.stores.artifacts[i]
 check(game.s.leader.craft==null,"can make "+recipe.name)
 var buttons:Array=game.hud.buttons.filter(func(row):return row[1]=="craft")
 if buttons.is_empty():
  check(false,"missing craft cell")
  await picture("missing-%d"%i)
  return
 var pos:Vector2=buttons[0][0].get_center()
 await pointer(pos)
 check(not game.hud.tip.is_empty(),"recipe tip")
 await capture_tip("recipe-%d"%i)
 await button("craft")
 var k:int=game.catalog.stores.bases[recipe.base].slot
 check(game.s.items.slots[k]!=null and game.s.items.slots[k].art==i,"wear "+recipe.name)
 check(game.s.gold==300 and game.s.items.mats[2]==1 and game.s.leader.craft!=null,"charge once")
 await pointer(pos)
 if i==0:await capture_tip("owned")
 await frames()
 check(game.order({"op":"pick","id":int(owner.leader.id)}),"inspect hero")
 await frames(7)
 for row in game.hud.slot_boxes:
  if row[0]!=k:continue
  await pointer(row[1].get_center())
  check(not game.hud.tip.is_empty(),"item tip")
  await capture_tip("artifact-%d"%i)
  return
 check(false,"missing item bar")

func run(host,path:String)->void:
 game=host
 out=path+"/"
 game.Prefs.put("gfx","ultra")
 await frames()
 if not await enter(0,false):
  game.shutdown(1)
  return
 game.paused=true
 await frames(7)
 check(get_viewport().size==Vector2i(3840,2160) and game.Prefs.now.gfx=="ultra","4K ultra")
 await conquest()
 if not OS.get_cmdline_user_args().has("domain"):
  for i in 4:await artifact(i)
 print("REWARDS failures=",failed)
 game.shutdown(0 if not failed else 1)
