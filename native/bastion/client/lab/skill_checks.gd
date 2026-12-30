# Exercise real inputs and rendering in the shipped client. No simulated hit events or combat effects.
extends "res://lab/qa.gd"
const Book=preload("res://skills/book.gd")
const PEAK={"pillar":3.16,"tide":2.81,"rain":3.13,"storm":2.81,"current":.93,"dash":1.57,"ink":1.57,
 "quake":1.52,"gravity":2.13,"aegis":2.12,"bloom":2.38,"sunshot":1.525,"chains":1.32,
 "tempest":2.68,"glacier":2.21,"firestorm":2.68,"gate":3.14,"briar":2.77,"rift":.87,"seraph":1.74,"bloodmoon":1.932,
 "mirage":.673,"glaive":1.41,"riposte":.926,"brand":2.36,"miasma":1.796,"salvo":2.48,"banner":2.573,
 "rewind":2.213,"phoenix":3.176}

func verify(test:bool,detail:String)->void:
 if test:return
 failures+=1
 push_error(detail)

func sample(view,seconds:float)->int:
 view.draw_at(seconds)
 var result:=0
 for key in view.bank.live:
  var n:int=view.bank.live[key]
  var mesh:MultiMesh=view.bank.lists[key]
  verify(n==mesh.visible_instance_count and n<=mesh.instance_count,key+" count")
  if n:
   for j in n:
    var xf:=mesh.get_instance_transform(j)
    if not xf.is_finite():verify(false,key+" transform at "+str(seconds))
    var d:=mesh.get_instance_custom_data(j)
    if not Vector4(d.r,d.g,d.b,d.a).is_finite():verify(false,key+" data")
    result=hash([result,xf,mesh.get_instance_custom_data(j),mesh.get_instance_color(j)])
 return result

func route(code:Key)->void:
 var e:=InputEventKey.new()
 e.keycode=code
 e.pressed=true
 game._input(e)

func click(at:Vector2,down:bool)->void:
 var e:=InputEventMouseButton.new()
 e.position=at
 e.button_index=MOUSE_BUTTON_LEFT
 e.pressed=down
 game._input(e)

func check_rate(lab,view)->void:
 var player=view.player
 await wait(.24)
 route(KEY_SPACE)
 await wait(.15)
 var stopped:float=view.last_time
 await wait(.16)
 verify(game.paused and stopped==view.last_time,"pause")
 route(KEY_SPACE)
 lab.act("slow")
 await wait(.12)
 # The battle clock can take a tick or two to start again. Measure the rate once it moves.
 var start:float=view.last_time
 for i in 60:
  if view.last_time!=start:break
  await game.get_tree().process_frame
 verify(view.last_time!=start,"resume")
 start=view.last_time
 var now:=Time.get_ticks_usec()
 await wait(.41)
 var ratio:float=(view.last_time-start)*1000000./(Time.get_ticks_usec()-now)
 print("SKILL half-speed ratio ",ratio)
 verify(game.speed==0 and ratio>.36 and ratio<.67,"half speed")
 if not player.preview_only:
  verify(player.playing and player.pitch_scale==.5,"foley follows speed")
  verify(absf(player.get_playback_position()-view.last_time)<.118,"audio drift")
 lab.act("slow")

func check_clock(lab,view)->void:
 var player=view.player
 await check_rate(lab,view)
 route(KEY_M)
 verify(player.mute and not player.playing,"mute")
 route(KEY_M)
 route(KEY_R)
 await settled()
 verify(view.last_time<.3 and view.visible,"replay")
 route(KEY_F)
 view.draw_at(view.row.hit+view.row.after[0]+.013)
 verify(view.lens.pulse==0. and view.lens.flash==0.,"reduced flash")
 route(KEY_F)
 await check_bar(lab,view)
 await check_auto(lab,view)
 # Allow the night order to take effect before freezing the field for the photo comparisons.
 var limit:=Time.get_ticks_msec()+3000
 while game.s.step<6 and Time.get_ticks_msec()<limit:await get_tree().process_frame
 if not game.paused:lab.act("pause")
 await wait(.16)
 verify(game.paused and game.s.night,"paused field at night")

func check_bar(lab,view)->void:
 var box:Rect2=view.player.bar
 verify(box.size.x>0. and lab.hit(box.get_center())=="time","timeline missing")
 if get_viewport().size.y>=1080:verify(lab.most==0.,"cropped skill list")
 var bounds:Rect2=lab.get_viewport_rect()
 for b in lab.buttons:verify(bounds.encloses(b[0]),"outside viewport "+b[1])
 click(box.get_center(),true)
 click(box.get_center(),false)
 await wait(.11)
 var point:float=view.row.life*.5
 verify(game.paused and absf(view.last_time-point)<.001,"timeline seek")
 route(KEY_PERIOD)
 verify(absf(view.last_time-point-1./60.)<.001,"forward")
 route(KEY_COMMA)
 route(KEY_COMMA)
 verify(absf(view.last_time-point+1./60.)<.001,"reverse")
 await shot("timeline")
 var start:Transform3D=game.world.cam.transform
 view.adjust(Vector2(172.,63.),MOUSE_BUTTON_MASK_LEFT,.81)
 verify(game.world.cam.transform!=start,"orbit while paused")
 lab.act("look")
 verify(game.world.cam.transform.is_equal_approx(start),"reset camera")
 route(KEY_H)
 await get_tree().process_frame
 await get_tree().process_frame
 verify(lab.buttons.is_empty(),"hidden buttons")
 route(KEY_H)
 route(KEY_SPACE)

func check_auto(lab,view)->void:
 var player=view.player
 var keys:Array=lab.book[lab.leaf].groups[lab.shelf].items.map(func(item):return item.effect)
 route(KEY_A)
 player.jump_to(view.row.life,view)
 await wait(.35)
 verify(view.key==keys[1] and player.all and view.last_time<.44,"autoplay")
 route(KEY_A)
 route(KEY_LEFT)
 verify(view.key==keys[0],"previous")
 route(KEY_LEFT)
 verify(view.key==keys[-1],"wrap from first")
 route(KEY_RIGHT)
 verify(view.key==keys[0],"wrap from last")
 lab.act("night")
 await settled()
 verify(not lab.night and not view.stage.night,"daylight")
 await show_at(view,1.13,"day")
 lab.act("night")
 await settled()
 lab.act("replay")

func show_at(view,age:float,id:String)->void:
 view.fixed=age
 view.draw_at(age)
 await get_tree().process_frame
 await get_tree().process_frame
 await shot(id)

func check_views(view,key:String,row:Dictionary)->void:
 var peak:float=row.hit+1. if key in Book.AURAS else PEAK.get(key,row.hit+.05)
 var times:=[row.hit*.63,row.hit+.1,row.hit+.57,row.hit+1.27,row.life-.59,peak]
 if key in Book.AURAS:times.append(row.hit+lerpf(row.after[0],row.after[1],.5))
 for offset in row.after:times.append(row.hit+offset+.065)
 for j in times.size():await show_at(view,times[j],key+str(j))
 view.lens.orbit.x=PI
 view.stage.enable(true,key,false)
 await show_at(view,peak,key+"-back")
 view.stage.enable(true,key,true)
 route(KEY_C)
 verify(not view.studio and not view.stage.visible and game.world.field.visible,"battlefield restored")
 await show_at(view,peak,key+"-field")
 game.world.zoom=47.
 game.world.camera_update()
 game.lab.act("tint")
 await show_at(view,peak,key+"-far")
 verify(view.bank.distant,key+" distant rendering")
 if key=="phoenix":
  var meters:float=game.world.cam.position.distance_to(view.origin)
  print("PHOENIX distant caster=",meters," aim=",game.world.cam.position.distance_to(view.goal))
  for part in ["firebird","hackles","train","pinions"]:
   var expected:=2 if part=="pinions" else 1
   verify(view.bank.live[view.bank.reduced[part]]==expected,"distant phoenix lost "+part)
   verify(not view.bank.live[part] and not view.bank.live["shade-"+part],"distant phoenix duplicate "+part)
 game.lab.act("tint")
 route(KEY_C)
 verify(view.studio and view.stage.visible,"stage restored")

func marker(image:Image,vertex:int,rows:int,index:int)->Vector3:
 var p:=image.get_pixel(vertex%image.get_width(),index*rows+floori(float(vertex)/image.get_width()))
 return Vector3(p.r,p.g,p.b)

func check_rest(view)->void:
 var rest:Dictionary=view.moves.settle
 var actor:Image=view.clips.get_image()
 var sword:Image=view.actor[0][1].material_override.get_shader_parameter("poses").get_image()
 var body_step:=int(view.world.meshes.blademaster.rows)
 var edge_step:=int(view.world.meshes["blade-sword"].rows)
 var largest:=0.
 for i in range(100,int(rest.offset+rest.frames)):
  var palm:=marker(actor,4010,body_step,i)
  var hilt:=marker(sword,1554,edge_step,i)
  largest=maxf(largest,hilt.distance_to(palm))
 verify(largest<.011,"palm detached from sword")
 var start:float=rest.start
 for end in [false,true]:
  verify(view.socket(start-.0001,end).distance_to(view.socket(start,end))<.002,"recovery snap")
 verify(view.socket(rest.end,true).y-view.socket(rest.end).y<-.36,"sword should rest below the hand")
 print("RECOVER frames=",rest.frames," palm to hilt max=",largest)

func check_strokes(view)->void:
 check_rest(view)
 for i in 4:
  var t:=Book.stops(i)
  var centre:=Book.sweep_point(view.origin,view.goal,i)
  view.draw_at(view.row.hit+t)
  var tip:Vector3=view.socket(t,true)
  var target:Vector3=view.targets[mini(i,2)].position
  var distance:=Vector2(target.x-tip.x,target.z-tip.z).length()
  var blade:=Vector3(tip.x-centre.x,0.,tip.z-centre.z).normalized()
  verify(blade.dot(Book.face(i))>.999,"blade angle "+str(i))
  verify(distance<.15 and tip.y-target.y>.69 and tip.y-target.y<1.57,"blade contact "+str(i))
  print("STROKE ",i+1," reach delta=",snappedf(distance,.001)," height=",snappedf(tip.y-target.y,.001))

func check_spear(view)->void:
 var hit:float=view.row.hit
 var spear:MultiMesh=view.bank.lists.spear
 for i in 12:
  var t:=lerpf(-.93,Book.RELEASE,i/11.)
  view.draw_at(hit+t)
  var grip:Vector3=view.socket(t)
  verify(spear.visible_instance_count==1 and spear.get_instance_transform(0).origin.distance_to(grip)<.002,"grip")
 view.draw_at(hit)
 var xf:=spear.get_instance_transform(0)
 var head:=xf*(Vector3.UP*spear.mesh.get_aabb().end.y)
 var error:=head.distance_to(Book.chest(view.targets[0].position))
 verify(error<.065,"spear contact "+str(error))
 view.draw_at(hit+.31)
 var air:float=view.targets[0].position.y-view.goal.y
 verify(air>.84,"no lift")
 view.draw_at(hit+.92)
 verify(absf(view.targets[0].position.y-view.goal.y)<.015,"airborne defender")
 print("TIDE release=",hit+Book.RELEASE," impact=",hit," reach delta=",error," lift=",air)

func check_feet(view)->void:
 var run:Image=view.special.get_image()
 var rows:=int(view.world.meshes.blademaster.rows)
 var heel:MultiMesh=view.bank.lists.heel
 var peak:=0.
 for i in Book.FEET.size():
  var beat:float=Book.FEET[i]
  view.draw_at(beat+view.row.hit+.00001)
  var active:=heel.visible_instance_count-1
  verify(active>=0,"missing heel spray")
  if active<0:continue
  var mark:=heel.get_instance_transform(active).origin
  var frame:float=view.pose(beat)
  var id:=21361 if i%2 else 771
  var v:=marker(run,id,rows,int(frame))
  v=v.lerp(marker(run,id,rows,int(frame)+1),fposmod(frame,1.))
  var foot:Vector3=view.body(beat)*v
  peak=maxf(peak,foot.distance_to(mark))
  verify(absf(foot.y-mark.y)<.044 and foot.distance_to(mark)<.062,"footfall "+str(i))
  verify(heel.get_instance_custom_data(active).g<.001,"spray age")
 print("FEET ",view.key," count=",Book.FEET.size()," boot to spray max=",peak)

func check_book(view,key:String,row:Dictionary)->void:
 preload("res://lab/skill_contacts.gd").check(self,view,key)
 preload("res://lab/skill_precision.gd").check(self,view,key)
 preload("res://lab/skill_alignment.gd").check(self,view,key)
 if key in ["dash","ink"]:
  check_feet(view)
  preload("res://lab/stride_checks.gd").check(self,view)
 if key=="tide":check_spear(view)
 verify(row.cut[0]>=0. and row.cut[0]+row.cut[1]<=ceili(row.life*60.),key+" cut timing")
 for age in row.after:verify(row.hit+age<row.life,key+" echo after cleanup")
 if key=="current":check_strokes(view)
 verify(view.visible and view.key==key,key+" selection")
 verify(is_equal_approx(Book.age(row,1.2,1.2),row.hit),key+" retime")
 verify(is_equal_approx(Book.age(row,1.74,1.2),row.hit+.54),key+" post-contact clock")
 verify(absf(view.player.tracks[key].get_length()-row.life)<.001,key+" take length")
 var first:=sample(view,row.hit+.09)
 verify(first!=0,key+" empty")
 verify(sample(view,row.life)==0 and view.bank.active==0,key+" cleanup")
 verify(first==sample(view,row.hit+.09),key+" rewind")
 for step in ceili(row.life*60.):sample(view,step/60.)
 verify(not view.bank.overflow,key+" overflow")
