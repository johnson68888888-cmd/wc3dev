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
 check_display()
 await conquest()
 if not OS.get_cmdline_user_args().has("domain"):
  for i in 4:await artifact(i)
 print("REWARDS failures=",failed)
 game.shutdown(0 if not failed else 1)

# Both languages use these checks during the page tour.
static func check_slots(ui)->void:
 var items:Dictionary=ui.state.items
 var previous:Array=items.slots
 var auto=items.auto
 var sample:={"q":1,"slot":0,"spared":false}
 items.slots=previous.duplicate()
 items.slots.fill(sample)
 items.auto=null
 if ui.carry_block(sample)=="":ui.errors["missing full bag warning"]=true
 items.slots[6]=null
 if ui.carry_block(sample)!="":ui.errors["false full bag warning"]=true
 items.slots=previous
 items.auto=auto
 for i in 3:
  var hint:Dictionary=ui.slot_tip(12+i)
  if hint.get("key","")!=ui.key_text("drink%d"%i):ui.errors["missing belt hotkey"]=true
 var row:=-1.
 for pair in ui.buttons:
  var box:Rect2=pair[0]
  var id:String=pair[1]
  if id.begins_with("slot") and ui.slot_at(box.get_center())!=int(id.substr(4)):
   ui.errors["wrong target "+id]=true
  if id.begins_with("forge:") or id.begins_with("drawer:") or id in ["bagSort","wearBetter","salvageQ","clearBag"]:
   if minf(box.size.x,box.size.y)<24.9*ui.fitted:ui.errors["small target "+id]=true
   for p in [box.get_center(),box.position+Vector2.ONE,box.end-Vector2.ONE]:
    if ui.hit(p)!=id:ui.errors["covered control "+id]=true
  if not id.begins_with("forge:") or id=="forge:autoGear":continue
  if row>=0. and row!=box.position.y:ui.errors["forge wraps"]=true
  row=box.position.y
 if ui.Words.english and ui.DOING.stop[0]!="Idle":ui.errors["idle status "+ui.DOING.stop[0]]=true

static func check_card(ui)->void:
 ui.hp_line(705,49.8,100,ui.MANA,"",true)
 var gauge=ui.health_fill
 gauge.sample(5,10,1.,true)
 var hit:float=gauge.sample(5,11,.4,false)
 if hit>=1. or hit<=.4:ui.errors["hit jumps"]=true
 if gauge.sample(5,11,.4,false)!=hit:ui.errors["redraw changed bar"]=true
 if gauge.sample(6,12,.2,false)!=.2:ui.errors["health mixed between units"]=true
 if gauge.sample(6,13,.8,true)!=.8:ui.errors["paused health stale"]=true
 if not ui.labels.has("49 / 100"):ui.errors["mana rounds up: "+str(ui.labels)]=true
 ui.sweep(ui.cell(0),.01,"1")
 if ui.labels.has("1"):ui.errors["subsecond cooldown still shows 1"]=true
 ui.seat(0,0)
 ui.start("tips/long")
 ui.rich_tip(Rect2(540,380,30,30),{"title":"Test","lines":Array(range(27)).map(str)})
 ui.start("tips/dial")
 var box:=Rect2(ui.wide*.5-65,0,130,120)
 ui.avoid_plate=Rect2(ui.wide*.5-225,0,450,190)
 ui.tooltip(box,["Test","Test"])
 if ui.bounds.intersects(ui.avoid_plate):ui.errors["tip covers boss"]=true
 ui.bounds=Rect2()
 check_pointer(ui)

static func check_pointer(ui)->void:
 check_groups(ui)
 check_disabled(ui)
 ui.start("buttons")
 ui.seat(0,0)
 var a:=Rect2(52,53,100,25)
 var b:=Rect2(160,53,100,25)
 ui.btn("one","A",a)
 ui.btn("two","B",b,false,["B","Unavailable"],false,false)
 a=ui.window_box(a)
 b=ui.window_box(b)
 var event:=InputEventMouseButton.new()
 event.pressed=true
 event.button_index=MOUSE_BUTTON_LEFT
 event.position=a.get_center()
 ui.pointer_event(event)
 if ui.pressed_id!="one" or ui.pressed_box!=a:ui.errors["press missed"]=true
 event.pressed=false
 ui.pointer_event(event)
 if ui.pressed_id!="":ui.errors["stuck press"]=true
 event.position=b.get_center()
 event.pressed=true
 ui.pointer_event(event)
 if ui.pressed_id!="" or ui.hit(event.position)!="block":ui.errors["disabled button pressed"]=true
 ui.ripe_last=0
 ui.ripe_spot=Rect2()
 if ui.ripe(a,500) or ui.ripe(a,619) or not ui.ripe(a,620):ui.errors["first tip delay"]=true
 if not ui.ripe(b,621) or ui.ripe(a,1200):ui.errors["adjacent tips or stale hover"]=true
 ui.wake.stop()

static func check_groups(ui)->void:
 var groups:={}
 for k in ui.rules.buildings.size():groups[k]=[{"id":k+1}]
 var previous=ui.site
 for k in [0,groups.size()-1]:
  ui.start("many/"+str(k))
  ui.site={"k":k}
  ui.subgroup_tabs(groups.keys(),k,groups)
  var active:="ward_tab_%d"%(k+1)
  var selected:=false
  for pair in ui.buttons:
   var box:Rect2=pair[0]
   if pair[1]==active and box.size.x>27.*ui.fitted:selected=true
   if minf(box.size.x,box.size.y)<24.9*ui.fitted:ui.errors["small group navigation"]=true
  if not selected:ui.errors["active group hidden"]=true
 ui.site=previous

static func check_disabled(ui)->void:
 ui.start("overload")
 ui.switches({"driver":true,"cool":1.5,"run":true,"off":false,"rush":0.},0)
 if ui.notes[0][1][0].need.is_empty():ui.errors["overload lacks cooldown reason"]=true
 ui.start("tab")
 ui.seat(0,0)
 ui.tab_row("new",239.,"A","crest",true,["A"])
 if ui.hit(Vector2(327,260))!="new":ui.errors["active tab misses right edge"]=true

# Rebuild translated catalog and onready labels for each pass without changing saved preferences.
static func language(host,lang:String,ui)->bool:
 var old=host.hud
 host.mode="menu"
 host.Prefs.now.lang=lang
 host.Prefs.Words.open(lang)
 if not host.load_catalog():return false
 host.levels=host.catalog.levels
 host.unit_names.clear()
 for u in host.catalog.units:host.unit_names.append(u.name)
 host.hud=ui
 host.controls.ui=ui
 ui.sheet_maps=host.catalog.maps.duplicate()
 ui.setup(host,host.folder)
 old.get_parent().add_child(ui)
 old.free()
 ui.region_select(0)
 return true
