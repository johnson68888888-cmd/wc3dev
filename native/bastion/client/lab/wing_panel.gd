# Wing-only choices share the lab's shelf, button geometry, hit testing and playback bar.
extends RefCounted
const Score=preload("res://skills/flight/score.gd")
const NAMES=["完整演示","召唤","待机","移动","悬浮","爆发","消散"]

func option(lab,area:Rect2,id:String,text:String,on:bool)->void:
 lab.note(id,area)
 lab.plate(area,area.has_point(lab.pointer),on)
 var centre:=area.get_center()
 lab.tx(text,centre.x,centre.y,14,lab.LIGHT if on else lab.INK,lab.body,true)

func settings(lab,y:float)->void:
 var preview=lab.skills.flight
 var room:float=lab.LEFT-26.
 lab.line(20.,y,room)
 y+=23.
 lab.tx("挂接英雄",19.,y,15,lab.TITLE,lab.title)
 lab.rtx("切换时保留当前动作",18.+room,y,12,lab.DIM)
 y+=15.
 var w:float=(room-4.)*.5
 for i in preview.actors.size():
  var area:=Rect2(18.+(w+4.)*(i%2),y+36.*floorf(i*.5),w,32.)
  var kind:int=lab.game.world.Ids.heroes[i]
  option(lab,area,"wear%d"%i,lab.game.world.rules.units[kind].name,i==preview.hero)
 y+=93.
 lab.tx("翼展",19.,y,15,lab.TITLE,lab.title)
 lab.rtx("%d%%"%roundi(preview.span()*100.),room+18.,y,13,lab.LIGHT)
 y+=15.
 var step:float=(room+4.)/preview.SPANS.size()
 for i in preview.SPANS.size():
  var label:="%d%%"%roundi(preview.SPANS[i]*100.)
  option(lab,Rect2(18.+i*step,y,step-4.,30.),"span%d"%i,label,i==preview.size_index)
 y+=51.
 lab.line(20.,y,room)
 y+=14.
 option(lab,Rect2(18.,y,w,32.),"worn-gear","携带武器",preview.armed)
 option(lab,Rect2(22.+w,y,w,32.),"reverse","查看背面",absf(wrapf(lab.skills.lens.orbit.x,-PI,PI))>PI*.5)
 if y+85.<lab.tall:
  lab.tx("左键旋转　右键平移　滚轮缩放",19.,y+57.,13,lab.DIM)
  lab.tx("左右切换幻翼　数字 1–6 选择动作",19.,y+79.,13,lab.DIM)

func chapters(lab,x:float,y:float,room:float,seconds:float)->void:
 var view=lab.skills
 var current:int=view.flight.action_id
 var items:=[]
 for i in NAMES.size():
  items.append(["chapter%d"%i,NAMES[i],current==i])
 lab.row(items,x,y-36.,room,30.,14)
 if current==0:
  var section:=Score.section(seconds)
  lab.rtx("正在演示　"+NAMES[section],x+room-10.,y-21.,13,lab.LIGHT)

func respond(lab,id:String)->bool:
 var view=lab.skills
 var stage=view.flight
 if id.begins_with("chapter"):
  stage.action_id=int(id.trim_prefix("chapter"))
  view.player.reset(view.key)
  stage.select(view)
  if lab.game.paused:lab.act("pause")
  return true
 if id.begins_with("wear"):stage.hero=int(id.trim_prefix("wear"))
 elif id.begins_with("span"):stage.size_index=int(id.trim_prefix("span"))
 elif id=="worn-gear":stage.armed=not stage.armed
 elif id=="reverse":
  if not view.studio:view.toggle()
  view.lens.orbit.x=wrapf(view.lens.orbit.x+PI,-PI,PI)
 else:return false
 var fixed:float=view.fixed
 var moment:float=view.last_time
 var zoom:float=view.world.zoom/view.row.zoom
 stage.select(view)
 if not view.studio:
  view.world.zoom=view.row.zoom*zoom
  view.world.camera_update()
 view.fixed=fixed
 view.draw_at(maxf(0.,moment))
 return true
