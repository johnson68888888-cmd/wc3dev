# The four order exercises are deterministic combat histories. The cinematic is still available on key 1.
extends "res://lab/retinue/practice.gd"
const LABELS=["整招","跟随","驻守","指定","自主"]
const NOTES=["","只跟随主人，保持队形","守住蓝色标记，在警戒范围内行动","只处理金色标记的目标","自主选择目标，完成后归队"]
var mode:=0
var focus:=1
var scene:Dictionary
var index:=0

func supports(key:String)->bool:
 return key in BODIES

func clear()->void:
 mode=0
 focus=1
 index=0
 scene={}

func respond(lab,id:String)->bool:
 var v=lab.skills
 if not supports(v.key):return false
 if id=="night" and mode:
  relight(lab)
  return true
 if not id.begins_with("band") and not id.begins_with("focus"):return false
 var change:=id.begins_with("focus")
 var choice:=3 if change else int(id.trim_prefix("band"))
 var pin:=int(id.trim_prefix("focus")) if change else focus
 if choice<0 or choice>=LABELS.size() or pin<1 or pin>3:return false
 if choice==0:
  v.select(v.key,v.dark)
  return true
 var text:String=ClassDB.class_call_static("BastionCompanions","rehearse",v.key,choice,pin)
 var data=JSON.parse_string(text)
 if not data is Dictionary or not data.has("frames"):
  push_error("No order playback for "+v.key)
  return false
 var retained:float=v.player.seconds if mode and lab.game.paused else .0
 scene=data
 mode=choice
 focus=pin
 v.player.reset(v.key)
 v.player.stream=preload("res://lab/retinue/foley.gd").score(v,scene)
 v.player.all=false
 v.row=Book.preview(v.key).duplicate()
 v.row.life=scene.life
 v.row.hit=.0
 v.row.note=NOTES[mode]+"　·　指令演练"
 v.row.markers=[]
 for j in scene.frames.size():
  if scene.frames[j].impacts.size():v.row.markers.append(float(j)/scene.hz)
 for pair in v.actor:
  for node in pair:node.hide()
 for node in v.targets+v.roles.allies:node.hide()
 v.actor[0][0].material_override.set_shader_parameter("poses",v.clips)
 v.player.jump_to(retained,v)
 return true

# Switching day and night reloads the actual battlefield. Restore the rehearsal and its clock afterwards.
func relight(lab)->void:
 var v=lab.skills
 var key:String=v.key
 var pin:=focus
 var action:=mode
 var paused:bool=lab.game.paused
 var speed:int=lab.game.speed
 var time:float=v.player.seconds
 lab.night=not lab.night
 await lab.stage()
 if lab.busy or not v.visible or v.key!=key:return
 focus=pin
 if not respond(lab,"band%d"%action):return
 lab.game.set_speed(speed)
 lab.game.set_pause(paused)
 v.player.jump_to(time,v)

func settings(lab,y:float)->void:
 lab.line(20.,y,lab.LEFT-26.)
 lab.tx("召唤指令",21.,y+16.,15,lab.TITLE)
 lab.rtx("数字键 1 – 5",lab.LEFT-10.,y+16.,12,lab.FAINT)
 var options:=[]
 for i in LABELS.size():options.append(["band%d"%i,LABELS[i],mode==i])
 var at:float=lab.row(options,18.,y+31.,lab.LEFT-20.,25.,13)
 if not mode:
  lab.tx("选择指令，查看召唤物的独立行动",21.,at+13.,13,lab.INK)
  return
 var p:Dictionary=scene.tuning
 var stats:="生命 %d%%　攻击 %d%%　×%d"%[p.health_percent,p.attack_percent,p.count]
 lab.tx("继承　"+stats,21.,at+11.,13,lab.INK)
 var group:Array=scene.frames[index].targets
 var buttons:=[]
 for c in group:
  var n:int=c.id
  var tag:String=["甲","乙","丙"][n-1]
  var status:=" %d"%c.hp if c.hp>0 else " —"
  var caption:="拦截来袭飞弹" if c.role=="Missile" else "救助友军" if c.role=="Friend" else "攻击敌军"
  var hint:=["指定"+tag,caption+"　生命 %d / %d"%[c.hp,c.max_hp],"暂停时保留当前进度"]
  buttons.append(["focus%d"%n,tag+status,mode==3 and focus==n,false,hint])
  label(lab,c,tag)
 lab.row(buttons,18.,at+26.,lab.LEFT-20.,23.,13)

func label(lab,c:Dictionary,tag:String)->void:
 if c.hp<=0.:return
 var camera:Camera3D=lab.skills.world.cam
 var point:=ground(lab.skills.bank,c.at)+UP*(3.12 if c.role=="Missile" else 2.32)
 if c.role=="Friend":point=lab.skills.roles.allies[int(c.id)-1].position+UP*2.31
 if camera.is_position_behind(point):return
 var pos:Vector2=camera.unproject_position(point)
 pos*=Vector2(lab.wide,lab.tall)/lab.get_viewport().get_visible_rect().size
 if pos.x<lab.LEFT+38. or pos.x>lab.wide-28. or pos.y>lab.tall-96. or pos.y<19.:return
 var rect:=Rect2(pos-Vector2(21,13),Vector2(42,26))
 var lit:bool=c.id==focus and mode==3
 lab.note("focus%d"%int(c.id),rect)
 lab.plate(rect,rect.has_point(lab.pointer),lit)
 lab.tx(tag,pos.x,pos.y-2.,13,lab.TITLE if lit else lab.INK,lab.body,true)
 var tone:Color=lab.GOLD if c.role=="Enemy" else Color(.45,.92,.81)
 lab.draw_rect(Rect2(pos.x-18.,pos.y+8.,36.*c.hp/c.max_hp,2.),tone)

func draw(v,t:float)->void:
 var at:=clampf(t*scene.hz,.0,scene.frames.size()-1.)
 index=floori(at)
 var frame:Dictionary=scene.frames[index]
 var to:Dictionary=scene.frames[mini(index+1,scene.frames.size()-1)]
 var u:=at-index
 if v.studio:camera_track(v,t)
 v.last_view=v.world.cam.transform
 var b=v.bank
 b.begin()
 b.tint=v.hue
 b.salt=650
 b.distant=v.world.cam.position.length_squared()>1521.
 if mode==2:portal(b,ground(b,scene.anchor)+UP*.035,UP,1.29,t,.96,MOON)
 hero(v,frame.owner,to.owner,u,t)
 seats.clear()
 sockets.resize(frame.members.size())
 for j in frame.members.size():show_pet(v,frame.members[j],to.members[j],j,u,t)
 for j in frame.targets.size():
  draw_target(v,frame.targets[j],to.targets[j],u,t,j,scene.frames,index,mode==3 and focus==j+1)
 for i in range(maxi(0,index-15),index+1):
  for e in scene.frames[i].impacts:v.bank.contact(e,(at-i)/scene.hz,650+int(e.slot),v.hue)
 b.finish()
