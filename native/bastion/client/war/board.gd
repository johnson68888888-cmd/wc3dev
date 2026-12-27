# Siege status and close-up controls. No extra simulation or page-specific timers.
extends "res://city/forts.gd"
const GEMS=[Color("#74e2b8"),Color("#aaa7ff"),Color("#ed8292"),Color("#f6ac5f"),Color("#eb8348")]
var follow:=-1
var clear_view:=false

func banner()->String:
 if state.war.mode==1:return "五灾同击"
 if state.war.mode==2:return "五灾实战"
 if state.trial:return "英雄演练"
 return "万军演练" if state.heavy else "孤城守卫战"

func siege_bar()->void:
 if state.war.mode==0:return
 var panel:=Rect2(20,143,181,302)
 frame(panel)
 tx("五大灾厄",35,171,19,TITLE,title)
 btn("panout","全景",Rect2(129,155,58,30))
 line(34,197,150)
 for i in 5:
  var d:Dictionary=rules.war.forms[i]
  var a:Dictionary={}
  for boss in state.war.actors:
   if boss.form==i:a=boss
  var y:=207+i*46
  var box:=Rect2(28,y,164,43)
  var alive:bool=not a.is_empty() and a.hp>0
  var hot:=box.has_point(pointer)
  if hot or follow==i:draw_rect(box,WELL.lightened(.08))
  jewel(39,y+13,4,GEMS[i] if alive else DIM)
  var name_text:String=d.name.get_slice("·",d.name.count("·"))
  tx(name_text,51,y+12,15,LIGHT if hot else (INK if alive else DIM))
  if not alive:
   tx("已击退",51,y+30,13,DIM)
   continue
  var c:Dictionary=d.clips[a.clip]
  var move:Dictionary=d.clips[3]
  var casting:bool=a.clip>=3
  var ratio:float=a.hp/a.max
  bar(Rect2(47,y+24,133,9),ratio,GEMS[i])
  if casting:bar(Rect2(47,y+33,133,7),(state.step-a.start)*.05/c.seconds,WARM)
  tx("%d%%"%ceili(ratio*100),158,y+11,12,DIM,body,true)
  var info:=[name_text+"    %d / %d"%[ceili(a.hp),a.max]]
  info.append("正在施放    "+c.name if casting else ("大招冷却    %d 秒"%ceili(a.cd*.05) if a.cd>0 else "大招就绪"))
  info.append(move.name)
  info.append_array(split_words(move.note,336.))
  info.append("累计命中 %d    造成伤害 %d"%[state.war.strikes[i],state.war.wounds[i]])
  info.append("点击跟随   F4 全景   F10 隐藏界面")
  note("boss%d"%i,box,info)

func cast_titles()->void:
 for a in state.war.actors:
  if a.clip<3 or a.hp<=0:continue
  var f:Dictionary=rules.war.forms[a.form]
  var c:Dictionary=f.clips[a.clip]
  var pt:Vector2=map_view.pixel(Vector2(a.p[0],a.p[1]),f.tall+.46)
  if pt.y<101 or pt.y>681 or pt.x<80 or pt.x>1520:continue
  var color:Color=GEMS[a.form]
  var box:=Rect2(pt.x-69,pt.y-21,138,32)
  if a.clip==3:
   draw_rect(box,Color("#080706cd"))
   tx(c.name,pt.x,pt.y-8,16,color,title,true)
  bar(Rect2(pt.x-63,pt.y+3,126,8),a.hp/a.max,color)
func follow_lord()->void:
 if follow<0:return
 for a in game.s.war.actors:
  if a.form!=follow:continue
  var p:=Vector2(a.p[0],a.p[1])
  var look:float=[4.5,2.,2.5,3.4,5.][follow]
  var dest:=p+Vector2(sin(a.yaw),cos(a.yaw))*look-Vector2(0.,rules.war.forms[follow].tall*.19).rotated(-game.world.bearing)
  game.world.focus=dest
  game.world.camera_update()
  return
 follow=-1
