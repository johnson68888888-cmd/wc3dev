# Inspect a wing on the real lab clock or verify all mounts, chapters, lenses, rewind and cleanup.
extends "res://lab/skill_checks.gd"
const Flight=preload("res://skills/flight/score.gd")
var args:=OS.get_cmdline_user_args()
var shelf:int
const Contacts=preload("res://lab/wing_contacts.gd")

func run(host,path:String)->void:
 game=host
 folder=path
 await settled()
 var lab=game.lab
 var view=lab.skills
 shelf=Book.opening(lab.book[-1].groups,args)
 verify(shelf>0 and lab.shelf==shelf,"flight shelf")
 verify(view.flight.visible and view.key==Flight.keys[0],"direct flight entry")
 if not game.paused:lab.act("pause")
 if args.has("probe"):await inspect(lab,view)
 else:await exercise(lab,view)
 print("WINGS failures=",failures)
 game.shutdown(1 if failures else 0)

func setting(key:String,initial:String)->String:
 for a in args:
  if a.begins_with(key+"="):return a.substr(key.length()+1)
 return initial

func inspect(lab,view)->void:
 var names:=setting("only",",".join(Flight.keys)).split(",")
 var times:=setting("at","2.2,7.3,10.1").split(",")
 lab.bare=not args.has("ui")
 if args.has("day") and lab.night:
  lab.act("night")
  await settled()
 var stage=view.flight
 stage.hero=int(setting("hero","2"))
 stage.size_index=int(setting("size","2"))
 stage.action_id=int(setting("part","0"))
 stage.armed=not args.has("empty")
 for key in names:
  lab.choose(lab.book.size()-1,shelf,Flight.keys.find(key))
  await settled()
  view.lens.orbit=Vector2(float(setting("yaw","0")),float(setting("pitch","0")))
  view.lens.scale_by=float(setting("scale","1"))
  if not view.studio:
   view.world.zoom=float(setting("zoom",str(view.row.zoom)))
   view.world.camera_update()
  if args.has("solo"):view.bank.hide()
  for i in times.size():
   view.fixed=float(times[i])
   view.player.seconds=view.fixed
   view.draw_at(view.fixed)
   lab.queue_redraw()
   await get_tree().process_frame
   await get_tree().process_frame
   await shot(key+"-"+str(i))
  print("WING ",key," anchor=",stage.socket.origin," foot=",stage.soles)

func exercise(lab,view)->void:
 var stage=view.flight
 # Exercise each compiled variant, including the second grip sample during crossfades.
 for members in stage.actors+[[stage.target]]:
  for piece in members:
   var shader:Shader=piece.material_override.shader
   var uniforms:=shader.get_shader_uniform_list()
   verify(uniforms.any(func(u):return u.name=="alternate"),"missing flight pose "+str(piece.name))
 await controls(lab,view)
 var count:=0
 for i in Flight.keys.size():
  stage.hero=2
  stage.size_index=2
  stage.action_id=0
  stage.armed=true
  lab.choose(lab.leaf,shelf,i)
  await settled()
  verify(view.key==Flight.keys[i],"choose "+str(i))
  verify(absf(view.player.stream.get_length()-Flight.life)<.001,"foley "+view.key)
  for frame in ceili(Flight.life*60.):sample(view,frame/60.)
  var hash_at:=sample(view,Flight.hit)
  verify(hash_at!=0,"empty "+view.key)
  verify(sample(view,Flight.life)==0 and view.bank.active==0,view.key+" cleanup")
  verify(hash_at==sample(view,Flight.hit),view.key+" rewind")
  for h in stage.actors.size():
   for size_index in stage.SPANS.size():
    stage.hero=h
    stage.size_index=size_index
    stage.armed=size_index%2==0
    stage.select(view)
    mount(view)
    count+=1
  verify(not view.bank.overflow,"overflow "+view.key)
  print("VERIFIED ",view.key," hero/size cases=",count)
 pool(view)
 distance_check(view)
 hero_bank(view)
 await leave(lab,view)

func mount(view)->void:
 var stage=view.flight
 var id:String=view.key+" "+str(stage.hero)+" "+str(stage.span())
 for h in stage.actors.size():
  for j in stage.actors[h].size():
   var selected:bool=h==stage.hero and (j==0 or stage.armed)
   verify(stage.actors[h][j].visible==selected,"gear "+id)
 for t in [.86,2.23,4.71,6.97,9.54,Flight.hit,10.4,12.46]:
  verify(sample(view,t)!=0,"inactive "+id)
  var actor:MeshInstance3D=stage.actors[stage.hero][0]
  var rel:Vector3=actor.transform.affine_inverse()*stage.socket.origin
  verify(rel.is_finite() and rel.y>.43 and rel.y<2.31 and absf(rel.x)<.85,"anchor "+id+" "+str(rel))
  var expected:float=stage.soles.y+Flight.lift(t)
  verify(absf(actor.position.y-expected)<.001,"actor elevation "+id)
  var row:Vector2=view.world.cam.unproject_position(stage.socket.origin)
  verify(view.get_viewport().get_visible_rect().has_point(row),"camera "+id)
  for mesh in stage.actors[stage.hero]:
   verify(mesh.transform==actor.transform and mesh.material_override.get_shader_parameter("pose")<80.,"pose "+id)
  if t<9.:Contacts.shoulder(self,view.bank,view.key,stage.socket,t,id)
  if t==9.54 or t==Flight.hit:Contacts.contact(self,view,id,t)
 verify(sample(view,Flight.life)==0 and not stage.target.visible,"residue "+id)

func press(lab,id:String)->void:
 for button in lab.buttons:
  if button[1]!=id:continue
  var point:Vector2=button[0].get_center()
  verify(lab.hit(point)==id,"covered "+id)
  click(point,true)
  click(point,false)
  return
 verify(false,"missing button "+id)

func controls(lab,view)->void:
 await wait(.16)
 var stage=view.flight
 var player=view.player
 if game.paused:route(KEY_SPACE)
 lab.act("slow")
 await wait(.11)
 var at:float=view.last_time
 var stamp:=Time.get_ticks_usec()
 await wait(.51)
 var rate:float=(view.last_time-at)*1000000./float(Time.get_ticks_usec()-stamp)
 print("WING half-speed ",rate)
 verify(rate>.37 and rate<.652 and game.speed==0,"half speed")
 if not player.preview_only:verify(player.playing and player.pitch_scale==.5,"half-speed sound")
 lab.act("slow")
 await check_bar(lab,view)
 if not game.paused:route(KEY_SPACE)
 player.jump_to(7.33,view)
 await wait(.08)
 var socket:Transform3D=stage.socket
 press(lab,"wear0")
 press(lab,"span4")
 press(lab,"worn-gear")
 press(lab,"reverse")
 verify(stage.hero==0 and stage.size_index==4 and not stage.armed,"settings")
 verify(absf(view.lens.orbit.x)>3. and socket!=stage.socket,"reverse")
 verify(game.paused and absf(view.last_time-7.33)<.002,"keep playhead")
 press(lab,"reverse")
 for i in range(1,7):
  route(KEY_1+i-1)
  verify(stage.action_id==i and is_zero_approx(player.seconds),"chapter "+str(i))
  verify(is_equal_approx(view.row.start,Flight.offset(i)),"source clock")
  verify(is_equal_approx(view.row.start+view.row.life,Flight.marks[i]),"end clock")
  player.jump_to(view.row.life*.5,view)
  verify(view.bank.used>0,"empty chapter "+str(i))
  if not player.preview_only:
   await wait(.17)
   var drift:float=player.get_playback_position()-view.row.start-player.seconds
   verify(player.playing and absf(drift)<.123,"chapter sound "+str(i)+" "+str(drift))
 press(lab,"chapter0")
 await playback(lab,view)

func playback(lab,view)->void:
 route(KEY_A)
 view.player.jump_to(Flight.life,view)
 await wait(.43)
 verify(view.key==Flight.keys[1] and view.player.all,"auto")
 route(KEY_A)
 route(KEY_LEFT)
 route(KEY_LEFT)
 verify(view.key==Flight.keys[-1],"wrap")
 route(KEY_RIGHT)
 route(KEY_C)
 verify(not view.studio and view.world.field.visible,"battlefield")
 if not game.paused:route(KEY_SPACE)
 view.draw_at(2.)
 var start:Vector2=view.world.focus
 view.draw_at(6.)
 verify(start.distance_to(view.world.focus)>5.,"camera follows run")
 route(KEY_C)
 verify(view.studio and view.stage.visible,"studio")
 route(KEY_F)
 route(KEY_M)
 verify(view.lens.reduced and view.player.mute,"reduced flash and mute")
 route(KEY_F)
 route(KEY_M)
 press(lab,"shelf0")
 verify(not view.flight.visible and view.key=="pillar","to combat")
 press(lab,"shelf%d"%Book.opening(lab.book[-1].groups,["auras"]))
 route(KEY_G)
 verify(view.player.still and view.key in Book.AURAS,"holding aura")
 press(lab,"shelf%d"%shelf)
 verify(view.flight.visible and view.key==Flight.keys[0],"to wings")
 verify(not view.player.still and view.player.stream==view.player.tracks[view.key],"wing clock after aura")
 for parts in view.actor:
  for part in parts:verify(not part.visible,"old wearer hidden")

func pool(view)->void:
 var b=view.bank
 var at:Transform3D=view.flight.socket
 var origin:=at.translated(Vector3(350.,0.,0.))
 var prior:Color=b.tint
 var salt:int=b.salt
 b.begin()
 b.wing("unknown",at,1.)
 b.wing("fallen",origin,2.)
 b.wing("abyss",at,1.,.0)
 b.wing("shroud",at,-1.)
 b.wing("arsenal",at,1.,NAN)
 b.wing("nebula",at,1.,1.,-1)
 b.finish()
 verify(b.used==0 and b.active==0,"invalid or invisible wings")
 for part in [Flight.REST,Flight.RUN,Flight.HOVER]:
  b.begin()
  for key in Flight.keys:b.wing(key,at,61.37,1.,part)
  b.finish()
  verify(b.used>=8 and b.active==mini(Flight.keys.size(),b.lamps.size()),"sustained wings "+str(part))
 verify(b.tint==prior and b.salt==salt and not b.overflow,"pool state")
 b.begin()
 b.finish()
 verify(b.used==0 and b.active==0,"pool cleanup")

func distance_check(view)->void:
 var b=view.bank
 var eye:Camera3D=view.world.cam
 var start:=eye.position
 var socket:Transform3D=view.flight.socket
 var axis:=eye.basis.z
 for far in [true,false]:
  eye.position=socket.origin+axis*(91. if far else 6.)
  b.begin()
  for key in Flight.keys:b.wing(key,socket,Flight.hit+.15)
  b.finish()
  var high:int=0 if far else Flight.keys.size()
  verify(b.live["flight-dust"]==high and b.live["far-flight-dust"]==Flight.keys.size()-high,"wing detail")
  verify(b.live["far-flight-steel" if far else "flight-steel"]==1,"detail keeps execution blade")
  for k in ["empyrean","fallen","abyss","flight-steel"]:
   var shade:String="shade-"+k
   var count:int=0 if far else b.live[k]
   verify(b.live[shade]==count,"shadow detail "+k)
  var prefix:="far-" if far else ""
  for tag in ["empyrean","fallen","abyss"]:verify(b.live[prefix+tag]==1,"paired detail "+tag)
  verify(b.live[prefix+"sunpool"]==6 and b.live[prefix+"sunbeam"]==6 and not b.overflow,"six sunbeams")
 eye.position=start
 b.begin()
 b.finish()

func hero_bank(view)->void:
 var bank=view.world.visual.rites
 var original:Dictionary=bank.lists.duplicate()
 var socket:Transform3D=view.flight.socket
 var ground:Vector3=view.flight.soles
 verify(not original.has("flight-dust"),"eager hero wing allocation")
 bank.begin()
 for key in Flight.keys:bank.wing(key,socket,2.12)
 bank.cast("bloodmoon",ground,ground+Vector3.BACK,2.4,Book.ROWS.bloodmoon.hit+.09,27)
 bank.finish()
 for key in original:verify(original[key]==bank.lists[key],"replaced hero layer "+key)
 var wing_count:int=Flight.keys.size()
 verify(bank.live["flight-dust"]==wing_count,"minimum hero call")
 verify(not bank.lists.has("remiges"),"unrequested angel cast")
 bank.equip("seraph")
 verify(bank.live["flight-steel"]==26 and bank.live["flight-ink"]==1,"wings share draws")
 Contacts.support(self,bank,socket)
 verify(bank.live.redmoon>0 and not bank.overflow,"lunar cast with shadow wings")
 var ready:int=bank.lists.size()
 bank.begin()
 for key in Flight.keys:bank.equip(key)
 bank.finish()
 verify(bank.lists.size()==ready and bank.used==0 and bank.active==0,"hero wing reuse")

func leave(lab,view)->void:
 lab.choose(lab.leaf,0,0)
 await settled()
 verify(not view.flight.visible and sample(view,1.1)!=0,"combat restored")
 for key in ["flight-dust","flight-traces","flight-steel","flight-ink","fallen","abyss","nebula","empyrean"]:
  verify(view.bank.live[key]==0,"leaked layer "+key)
 for key in ["flight-rail","flight-ties","flight-clasp","flight-plunge","gilding","flight-nova"]:
  verify(view.bank.live[key]==0,"extra layers on exit "+key)
 lab.choose(0)
 await settled()
 verify(not view.visible and not view.player.playing and not view.stage.visible,"exit")
 verify(view.bank.used==0 and view.bank.active==0,"lights after exit")
 verify(view.stage.pool.render_target_update_mode==SubViewport.UPDATE_DISABLED,"mirror after exit")
