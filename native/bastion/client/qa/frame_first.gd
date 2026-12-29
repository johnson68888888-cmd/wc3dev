# One live campaign with staged appearances. Keep the first draw and every interval until the save completes.
extends "res://qa/frame_probes.gd"

var siege:Dictionary

func frames(n:=3)->void:
 if work_start:
  work_us+=Time.get_ticks_usec()-work_start
  work_start=0
 if headless():
  for i in n:await get_tree().process_frame
 else:await super.frames(n)
 work_start=0 if script_start else Time.get_ticks_usec()

func appearances()->void:
 if OS.get_cmdline_user_args().has("compact"):game.folder=ProjectSettings.globalize_path("res://compact/")
 event="page:map"
 begin_trace()
 action("new")
 await frames()
 action("plot0")
 await frames()
 await prepare_first()
 w.stage_at=Time.get_ticks_usec()
 event="load:campaign"
 game.live_qa=true
 game.mode="menu"
 game.controls.action("found")
 if await battle():
  await frames(4)
  point=w.focus+Vector2(0.,5.)
  w.stand(point,33.,0.)
  game.controls.aim()
  trace.stages=w.phases.duplicate()
  await opening_cast()
  await tour_first()
  await return_match()
 collect()
 if headless() and game.mode=="battle":
  verify_pool()
  shelter_cost()
 print("FIRST prepare us=",trace.prepareUs," frames=",trace.frames.size())

func prepare_first()->void:
 event="load:world"
 game.mode="loading"
 game.hud.loading_as="found"
 game.hud.queue_redraw()
 await frames(2)
 w=preload("res://qa/frame_world.gd").new()
 game.world=w
 game.add_child(w)
 w.hide()
 var started:=Time.get_ticks_usec()
 w.stage_at=started
 await w.prepare(game.folder,game.sim,game.catalog)
 trace.prepareUs=Time.get_ticks_usec()-started
 trace.materials=w.primed
 trace.preloadUs=w.loading_us
 print("WARM ",w.primed," materials, including audio ",w.loading_us," us")
 check(w.primed>0 and w.loading_us<2000000 and trace.prepareUs<=3100000,"loading budget")
 check(w.scape.recordings.has("bodies") and not w.voices.calamity.is_empty(),"audio banks ready")
 await frames(2)
 event="fixture:boss poses"
 batch_coverage()
 check_outlines()
 var formation:=FileAccess.get_file_as_bytes(game.folder+"formation.bin").to_float32_array()
 check(game.sim.five(formation,1,game.level),"review poses")
 siege=JSON.parse_string(game.sim.summary()).war
 await frames(1)

func check_outlines()->void:
 var forms=w.works.forms
 for model in forms.ghosts:
  var mesh:ArrayMesh=forms.ghosts[model]
  var indices:=0
  for row in forms.table[model]:
   indices+=int(row.far)
   if row.has("spire") and row.spire.has("loose"):indices+=int(forms.table[row.spire.loose][0].far)
  for i in mesh.get_surface_count():indices-=mesh.surface_get_array_index_len(i)
  if indices!=0:check(false,"incomplete placement mesh "+model)
 check(not forms.ghosts.is_empty(),"assembled %d placement meshes"%forms.ghosts.size())

func tour_first()->void:
 event="building:barracks"
 var began:=Time.get_ticks_usec()
 w.signs.hold(Ids.site("barracks"),point,point,false)
 trace.previewUs=Time.get_ticks_usec()-began
 var node:MultiMeshInstance3D=w.signs.ghosts
 var mesh:Mesh=node.multimesh.mesh
 trace.outlined=node.material_override==w.signs.overlay
 check(mesh!=null and node.material_override!=null,"immediate placement preview")
 await frames(2)
 await wait_for(func():return node.material_override!=w.signs.overlay,"preview skin")
 check(node.multimesh.mesh==mesh and node.material_overlay==w.signs.overlay,"same silhouette and permission tint")
 w.signs.hold(-1,point,point,false)
 event="page:research"
 hotkey(KEY_F3)
 await frames()
 check(game.hud.academy,"research page")
 hotkey(KEY_ESCAPE)
 await frames()
 event="page:build"
 hotkey(KEY_B)
 await frames()
 game.controls.cancel()
 event="wave:skip"
 game.set_pause(false)
 game.order({"op":"skip"})
 await wait_for(func():return game.s.wave>0,"first wave")
 game.set_pause(true)
 await wait_for(settled,"wave paused")
 await frames()
 await spells_first()
 await bosses_first()
 await parade()
 await buildings_first()
 await colonies()
 await sounds_first()
 await pan()
 await losses()
 event="save:quick"
 check(game.save_game(),"request quick save")
 await wait_for(func():return not game.writing and game.slots[0]!=null,"private save arrives")
 await frames(5)

func spells_first()->void:
 for page in ceili(CASTS.size()/12.):
  for phase in [.22,.6]:
   var rows:=cast_page(page,phase)
   for spell in rows:
    for at in [spell.p,spell.q]:
     at[0]+=point.x
     at[1]+=point.y
   event="skill:"+",".join(rows.map(func(e):return e.key))+"@"+str(phase)
   game.s.effects=rows
   await frames(4)
   if page==0:
    var live:Dictionary=w.visual.rites.live
    var active:=live.values().filter(func(n):return n>0).size()
    print("TWELVE ",active,"/",live.size()," layers")
    if "used" in w.visual.rites:check(w.visual.rites.used==active,"only active layers")
    check(live.values().any(func(n):return n>0),"active casts")
 game.s.effects=[]
 await frames(2)
 for bank in ["forge","water","horde"]:
  event="effects:"+bank
  w[bank].whole()
  await frames(2)

func refresh_troops()->void:
 var start:=Time.get_ticks_usec()
 w.troops()
 refresh_us+=Time.get_ticks_usec()-start

func bosses_first()->void:
 var war:Dictionary=game.s.war
 for i in game.catalog.war.forms.size():
  var form:Dictionary=game.catalog.war.forms[i]
  event="boss:"+form.id
  var actor:Dictionary=siege.actors[mini(i,4)].duplicate(true)
  actor.form=i
  actor.clip=0
  actor.start=game.s.step
  actor.p=[point.x,point.y]
  actor.prev=actor.p
  game.s.war=war.duplicate()
  game.s.war.actors=[actor]
  refresh_troops()
  await ready_rig(Ids.lord_kind(i),w.curses.rigs[form.id][0])
  check(w.curses.rigs.has(form.id) and w.curses.rigs[form.id][0].visible,"rig "+form.id)
 event="boss:five impacts"
 game.s.war.actors=[]
 game.s.war.rites=siege.actors.duplicate(true)
 for a in game.s.war.rites:
  a.clip=3
  a.origin=[point.x,point.y]
  a.target=[point.x,point.y]
  var hit:float=game.catalog.war.forms[a.form].clips[3].hits[0]
  a.start=game.s.step-ceili(hit*20.-.0001)-2
 refresh_troops()
 await frames(3)
 check(w.curses.hot,"calamity impacts")
 game.s.war=war
 refresh_troops()
 await frames(2)
 for id in w.curses.rigs:
  for part in w.curses.rigs[id]:
   if part.visible:check(false,"lingering boss "+id)

func pose_buffer()->PackedFloat32Array:
 var p:=point
 return PackedFloat32Array([1.,0.,0.,p.x,0.,1.,0.,w.elevation(p),0.,0.,1.,p.y,0.,0.,0.,0.])

func opening_cast()->void:
 trace.standins={}
 await standins("opening",w.opening_army.keys())
 await standins("wave1",w.first_wave.keys())
 await standins("camp",w.assets.guards.keys())
 refresh_troops()
 await frames(1)

func standins(label:String,kinds:Array)->void:
 var buf:=pose_buffer()
 var longest:={"us":0,"frames":0,"unit":"","kinds":kinds.size()}
 for k in kinds:
  var unit:String=game.catalog.units[k].uid
  event="unit:"+unit
  for id in w.roster[k][0]:w.present_part(k,id,buf)
  var node:MultiMeshInstance3D=w.squads[w.roster[k][0][0]]
  if not node.is_visible_in_tree() or not node.multimesh.mesh:check(false,"stand-in visibility "+unit)
  var elapsed:=0
  var count:=0
  if not animated(k):
   var start:=Time.get_ticks_usec()
   var before:=recorded
   if not await wait_for(func():return animated(k),"animated "+unit):return
   count=recorded-before
   elapsed=Time.get_ticks_usec()-start
  if longest.unit=="" or elapsed>longest.us:
   longest.us=elapsed
   longest.frames=count
   longest.unit=unit
  if not count:await frames(1)
  for id in w.roster[k][0]:w.squads[id].hide()
 trace.standins[label]=longest
 print("STANDIN ",label," ",longest)
 check(not kinds.is_empty() and (label=="camp" or longest.us==0),"ready "+label)

func animated(k:int)->bool:
 for id in w.roster[k][0]:
  if not w.squads[id].material_override.get_shader_parameter("rows"):return false
 return true

func parade()->void:
 var buf:=pose_buffer()
 await gear(buf)
 var shown:=0
 for k in w.roster.size():
  var key:String=w.roster[k][0][0].get_slice("|",1)
  if k in Ids.lords or k in Ids.woken or not w.meshes.has(key) or not w.meshes[key].poses:continue
  event="unit:"+game.catalog.units[k].uid
  for part in w.roster[k][0]:w.present_part(k,part,buf)
  await ready_rig(k,w.squads[w.roster[k][0][0]])
  for part in w.roster[k][0]:w.squads[part].hide()
  shown+=1
 refresh_troops()
 await frames(1)
 trace.units=shown
 check(shown>0,"presented %d unit rows"%shown)

func buildings_first()->void:
 var shown:=0
 for k in game.catalog.buildings.size():
  var b:Dictionary=game.catalog.buildings[k]
  if not w.works.forms.table.has(b.model):continue
  event="building:"+b.model
  w.signs.hold(k,point,point,false)
  await finish_site(b.model)
  shown+=1
 w.signs.hold(-1,point,point,false)
 trace.buildings=shown
 check(shown>0,"presented %d buildings"%shown)

func pan()->void:
 var costs:=[]
 for i in range(-3,4):
  event="pan:"+str(i)
  w.stand(point+Vector2(i*12.,0.),33.,0.)
  game.controls.aim()
  var start:=Time.get_ticks_usec()
  w.field.extras.update(w,game.s.step*.05)
  costs.append(Time.get_ticks_usec()-start)
  await frames(3)
 trace.panUs=costs
 if "packed" in w.field.extras:
  var grass=w.field.extras
  var planted:=hash(grass.packed)
  grass.last=Vector2i(800,800)
  grass.update(w,game.s.step*.05)
  check(grass.patches.size()>=221 and planted==hash(grass.packed),"same plants on return")
  check(w.field.snag.get_shader_parameter("bark")!=null,"bark without texture readback")
 w.stand(point,33.,0.)
 game.controls.aim()
 await frames(3)

func losses()->void:
 var rows:=[]
 var k:=Ids.unit("walker-a")
 for i in 160:rows.append([0,point.x+i%16,point.y+floori(i/16.),2.,k,0.])
 event="deaths:160"
 var before:int=w.impacts.next[1]
 var start:=Time.get_ticks_usec()
 w.impacts.strike(rows)
 trace.lossUs=Time.get_ticks_usec()-start
 check(w.impacts.next[1]-before==rows.size(),"all death marks")
 await frames(4)
