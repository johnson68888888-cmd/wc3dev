# Inspect both entry points, live hero submission, the moving footprints, arbitrary seeks and a sustained hold.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Source=preload("res://skills/auras/source.gd")

static func run(qa,lab,view)->void:
 var group:Array=lab.book[lab.leaf].groups
 var tab:=Book.opening(group,["auras"])
 qa.verify(tab>0 and group[tab].items.size()==Book.AURAS.size(),"aura shelf")
 await choose(qa,lab,"shelf%d"%tab)
 qa.verify(lab.shelf==tab and view.key==Book.AURAS.keys()[0],"open auras")
 stride(qa,view)
 await hold(qa,view)
 for i in Book.AURAS.size():
  if i:qa.route(KEY_RIGHT)
  await qa.settled()
  var key:String=Book.AURAS.keys()[i]
  qa.verify(view.key==key and lab.shelf==tab,"select "+key)
  var row:Dictionary=Book.preview(key)
  check(qa,view,key,row)
  await qa.check_views(view,key,row)
 var bank=qa.game.world.visual.rites
 hero(qa,bank,view.actor[0][0].position)
 for key in ["hoarfrost","cinder"]:perimeter(qa,bank,key,view.actor[0][0].position)
 await choose(qa,lab,"shelf0")
 qa.verify(lab.shelf==0 and not view.player.still and view.key==Book.ROWS.keys()[0],"return to casts")
 print("AURAS checked=",Book.AURAS.size()," samples=",ceili(Book.aura_data.preview.life*60.)," failures=",qa.failures)

static func stride(qa,view)->void:
 var actor:Image=view.clips.get_image()
 var sword:Image=view.actor[0][1].material_override.get_shader_parameter("poses").get_image()
 var rows:=int(view.world.meshes.blademaster.rows)
 var weapon:=int(view.world.meshes["blade-sword"].rows)
 var blend:=int(view.moves.settle.offset+view.moves.settle.frames)
 var largest:=.0
 for i in range(20)+range(60,80)+[blend,blend+1]:
  var palm:Vector3=qa.marker(actor,4010,rows,i)
  largest=maxf(largest,palm.distance_to(qa.marker(sword,1554,weapon,i)))
 qa.verify(largest<.011,"sword grip through idle, blend and stride")
 var row:Dictionary=view.row
 var lift:=.0
 for j in 6:
  var contact:float=row.hit+lerpf(row.after[0],row.after[1],j/6.)
  var frame:float=view.roles.auras.pose(view,contact)
  var id:=771 if j%2 else 21361
  var foot:Vector3=qa.marker(actor,id,rows,int(frame))
  foot=foot.lerp(qa.marker(actor,id,rows,int(frame)+1),fposmod(frame,1.))
  lift=maxf(lift,absf(foot.y))
 qa.verify(lift<.024,"footfall audio ahead of the boot")
 print("AURA grip=",largest," footfall=",lift)

static func choose(qa,lab,id:String)->void:
 await qa.settled()
 for entry in lab.buttons:
  if entry[1]==id:
   var spot:Vector2=entry[0].get_center()
   qa.click(spot,true)
   qa.click(spot,false)
   await qa.settled()
   return
 qa.verify(false,"missing control "+id)

static func hold(qa,view)->void:
 var player=view.player
 qa.route(KEY_G)
 if not player.preview_only:await ambient(qa,view)
 var t:float=view.row.life*4.17
 player.jump_to(t,view)
 var first:int=qa.sample(view,t)
 var pose:Transform3D=view.actor[0][0].transform
 var lens:Transform3D=view.world.cam.transform
 qa.verify(player.still and not player.all and player.stream==player.beds[view.key],"sustained mode")
 qa.verify(first!=0 and first!=qa.sample(view,t+.48),"sustained motion")
 qa.verify(view.actor[0][0].transform==pose and view.world.cam.transform==lens,"stationary lens and feet")
 await qa.show_at(view,t,"holding")
 qa.verify(not player.bar.has_area(),"no finite timeline during hold")
 qa.route(KEY_PERIOD)
 qa.verify(is_equal_approx(player.seconds,t+1./60.),"sustained step")
 view.adjust(Vector2(62.,-32.),MOUSE_BUTTON_MASK_LEFT,.94)
 var chosen:Transform3D=view.world.cam.transform
 qa.route(KEY_8)
 qa.verify(view.key==Book.AURAS.keys()[7] and chosen==view.world.cam.transform,"compare at chosen angle")
 qa.route(KEY_1)
 qa.route(KEY_RIGHT)
 qa.verify(player.still and player.seconds>t and view.bank.active==1,"stay when changing auras")
 qa.verify(player.stream==player.beds[view.key],"change ambient loop")
 qa.route(KEY_LEFT)
 qa.route(KEY_A)
 qa.verify(not player.still and player.all and player.seconds==0.,"return to timed play")
 qa.verify(player.stream==player.tracks[view.key],"route audio restored")
 qa.route(KEY_A)
 await qa.settled()

static func ambient(qa,view)->void:
 var player=view.player
 var length:float=player.stream.get_length()
 player.jump_to(view.row.hit+length-.16,view)
 qa.route(KEY_SPACE)
 await qa.wait(.41)
 var pos:float=player.get_playback_position()
 qa.verify(player.playing and pos<.57 and player.seconds>length+view.row.hit,"ambient loop boundary")
 qa.route(KEY_M)
 qa.verify(not player.playing,"ambient mute")
 qa.route(KEY_M)
 qa.route(KEY_SPACE)

static func check(qa,view,key:String,row:Dictionary)->void:
 var bank=view.bank
 qa.verify(row.radius>0. and row.period>0. and row.life>=row.hit+row.after[-1]+Source.COOL,key+" timing")
 qa.verify(absf(view.player.tracks[key].get_length()-row.life)<.001,key+" cue length")
 var loop:AudioStreamWAV=view.player.beds[key]
 qa.verify(loop.loop_mode==AudioStreamWAV.LOOP_FORWARD and loop.loop_end==roundi(row.period*4.*loop.mix_rate),
  key+" ambient period")
 var t:float=row.hit+lerpf(row.after[0],row.after[1],.57)
 var first:int=qa.sample(view,t)
 qa.verify(first!=0 and bank.live[key]>0 and bank.active==1,key+" incomplete layers")
 if key=="dynamo":
  qa.route(KEY_F)
  qa.verify(qa.sample(view,t)!=first,"reduce lightning")
  qa.route(KEY_F)
  qa.verify(qa.sample(view,t)==first,"restore lightning")
 var root:Vector3=view.actor[0][0].position
 var hilt:Transform3D=view.actor[0][1].transform
 qa.verify(hilt==view.actor[0][0].transform and view.actor[0][1].visible,key+" equipped sword")
 if key!="cinder":
  qa.verify(bank.lists.aura_air.get_instance_transform(0).origin.distance_to(root)<.001,key+" airborne origin")
 var soil:MultiMesh=bank.lists.aura_soil
 var anchor:=soil.get_instance_transform(1).origin
 if key=="cinder":
  qa.verify(bank.lists.vent_sparks.get_instance_transform(1).origin==anchor,"moving embers")
 qa.verify(anchor.distance_to(root)>.34,key+" missing wake")
 layers(qa,bank,key,root,anchor)
 qa.sample(view,t+Source.STEP)
 qa.verify(soil.get_instance_transform(0).origin.distance_to(anchor)<.001,key+" sliding wake")
 if key=="sanguine":
  var first_flow:Transform3D=bank.lists.sanguine.get_instance_transform(0)
  qa.verify(first_flow.origin.distance_to(anchor)<.001,"pool moves with the bearer")
 qa.verify(qa.sample(view,row.hit+row.after[-1]+.86)!=0 and bank.active==0,key+" residual heat")
 if key=="sanguine":qa.verify(bank.live.sanguine==0 and bank.live.beading==0,"retired pulse")
 if key in ["hoarfrost","tailwind","haunting"]:qa.verify(bank.live.aura_mist>0,key+" missing settled mist")
 qa.verify(qa.sample(view,row.life)==0 and bank.active==0,key+" after expiry")
 qa.verify(qa.sample(view,t)==first,key+" non-reproducible rewind")
 for j in ceili(row.life*60.):qa.sample(view,j/60.)
 qa.verify(not bank.overflow,key+" overflow")

static func layers(qa,bank,key:String,root:Vector3,anchor:Vector3)->void:
 if key in ["hoarfrost","tailwind","haunting"]:
  var vapour:MultiMesh=bank.lists.aura_mist
  qa.verify(vapour.visible_instance_count==bank.live.aura_soil,key+" extra fog")
  qa.verify(vapour.get_instance_transform(1).origin.distance_to(anchor)<.001,key+" floating mist")
 if key=="cinder":
  var lava:MultiMesh=bank.lists.cinder_rock
  qa.verify(lava.get_instance_transform(1).origin.distance_to(anchor)<.001,"wrong vent")
  qa.verify(lava.get_instance_custom_data(1)==bank.lists.cinder.get_instance_custom_data(1),"ember drift")
 if key=="dynamo":
  var discharge:MultiMesh=bank.lists.aura_corona
  qa.verify(discharge.visible_instance_count==6,"missing arc")
  for i in 3:
   var at:=discharge.get_instance_transform(i*2).origin
   var foot:=discharge.get_instance_transform(i*2+1).origin
   qa.verify(bank.lists.dynamo.get_instance_transform(i).origin==at,"split plasma")
   qa.verify(foot.distance_to(bank.on_ground(root+(at-root)*1.26))<.001,"floating arc")
 if key!="sanguine":return
 qa.verify(bank.live.sanguine==bank.live.beading and bank.live.sanguine>2,"unpaired blood")
 for i in bank.live.sanguine:
  var m:Transform3D=bank.lists.sanguine.get_instance_transform(i)
  var delta:=Vector3(m.basis.x.z,m.basis.x.y,m.basis.y.z)
  qa.verify((m.origin+delta).distance_to(root)<.001,"detached flow")
  qa.verify(bank.lists.beading.get_instance_transform(i)==m,"bead attachment")
  qa.verify(m.origin==bank.lists.aura_soil.get_instance_transform(i).origin,"missing pool")

static func hero(qa,bank,p:Vector3)->void:
 var q:=p+Vector3.RIGHT*1.2
 var tint:=Color(.71,.35,.12)
 var id:=0
 bank.begin()
 for key in Book.AURAS:
  var owner:Source=bank.source(key,id)
  var extent:float=Book.AURAS[key].radius
  owner.record(p,0.)
  bank.aura(owner,q,extent,Source.STEP*1.5,tint)
  qa.verify(owner.marks[1].distance_to(bank.on_ground(p.lerp(q,2./3.)))<.001,key+" stepped origin")
  qa.verify(bank.live[key]>0,key+" unregistered hero layer")
  id+=1
 bank.finish()
 var list:MultiMesh=bank.lists.aura_air
 qa.verify(list.visible_instance_count==id-1 and bank.live.vent_sparks>0 and not bank.overflow,"eight at once")
 qa.verify(absf(list.get_instance_color(0).g-tint.g)<.01,"aura tint")
 bank.begin()
 var last:Source=bank.source("sunward",47)
 last.record(p,.0)
 bank.aura(last,q,1.,.6,tint,.26)
 bank.finish()
 qa.verify(list.visible_instance_count==1 and bank.live.aura_soil==1,"aura should fade before the mark")
 bank.begin()
 bank.aura(last,q,1.,1.07,tint,.26)
 bank.finish()
 qa.verify(list.visible_instance_count==0 and bank.live.aura_soil==1,"stopped source should leave a mark")
 qa.verify(bank.lists.aura_soil.get_instance_transform(0).origin==bank.on_ground(p),"moved after retirement")
 bank.begin()
 bank.aura(last,p,1.,.26+Source.COOL,tint,.26)
 bank.finish()
 qa.verify(bank.live.aura_soil==0 and bank.active==0,"retired source cleanup")
 bank.begin()
 var away:Source=bank.source("cinder",269)
 bank.aura(away,p,1.,0.)
 bank.aura(away,Vector3(132.,0.,146.),1.,.21)
 bank.finish()
 qa.verify(bank.live.aura_soil==1 and not bank.active,"lost nearby trail or kept distant light")
 bank.begin()
 bank.aura(away,Vector3(132.,0.,146.),1.,2.)
 bank.finish()
 qa.verify(bank.used==0 and not bank.active,"offscreen emission")

# Cross a live footprint twice, then walk through it once the worn layer has faded.
static func perimeter(qa,bank,key:String,p:Vector3)->void:
 var owner:Source=bank.source(key,827)
 var radius:float=Book.AURAS[key].radius
 var q:=p+Vector3.RIGHT*radius*.78
 var shift:=Vector3(.137,.0,.181)
 var patch:Vector3=bank.on_ground(p)
 var stop:=.59
 owner.record(p,0.)
 for step in [[.34,q],[.43,p+shift],[.54,q],[1.38,p]]:
  var here:Vector3=step[1]
  var active:bool=step[0]<stop
  bank.begin()
  bank.aura(owner,here,radius,step[0],Color.WHITE,stop)
  bank.finish()
  qa.verify(bank.live.mantle_wind==int(active),key+" gust lifetime")
  if active:
   var gust:Transform3D=bank.lists.mantle_wind.get_instance_transform(0)
   qa.verify(gust.origin.distance_to(bank.on_ground(here))<.001,key+" detached perimeter")
  for layer in ["aura_soil",key,"aura_mist" if key=="hoarfrost" else "vent_sparks"]:
   var list:MultiMesh=bank.lists[layer]
   qa.verify(list.visible_instance_count>0,key+" missing footprint "+layer)
   qa.verify(list.get_instance_transform(0).origin==patch,key+" sliding footprint "+layer)
   for i in list.visible_instance_count:
    var xf:=list.get_instance_transform(i)
    var error:=xf.origin+xf.basis.y-here
    qa.verify(Vector2(error.x,error.z).length()<.001,key+" misplaced clearance "+layer)
    qa.verify(absf(xf.basis.x.x-radius)<.001,key+" radius changed on return")
 bank.begin()
 bank.finish()
