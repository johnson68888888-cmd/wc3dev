# The same five clocks are used in the campaign, observer and replay.
# A missing location has no button. A public clock never lights the fog.
extends "res://console/approach.gd"
@onready var FATES:={"sleeps":tr("沉睡"),"saves":tr("等待资源"),"grows":tr("培育中"),"barred":tr("出口被堵"),"out":tr("已出世"),
 "dead":tr("已死亡"),"razed":tr("巢穴已毁")}

func clock_text(ticks:float)->String:
 var secs:=floori(ticks/20.)
 return "%d:%02d"%[floori(secs/60.),secs%60]

func chapter_list(low:float)->void:
 var chapter:Dictionary=state.get("chapter",{})
 var rows:Array=chapter.get("rows",[])
 var trials:Array=chapter.get("rites",[])
 if rows.is_empty() and trials.is_empty():return
 left_side()
 var top:=maxf(56.,low+6.)
 var height:=46.+43.*rows.size()+30.*trials.size()
 var panel:=Rect2(10,top,210,height)
 frame(panel)
 var name_text:=tr("五灾齐世") if chapter.final else tr("灾厄苏醒") if not rows.is_empty() else tr("禁忌祭坛")
 tx(name_text,24,top+21,16,TITLE,title)
 if rows.size():
  rtx(tr("{0} 灾在场").format([int(chapter.active)]),206,top+21,12,WARM if chapter.active else DIM)
 rule(22,top+37,186)
 var y:=top+40.
 for i in rows.size():
  chapter_line(i,rows[i],chapter,y)
  y+=43.
 for trial in trials:
  var boss:=tr("哀恸天父") if trial.kind==1 else tr("尸王")
  tx(tr("复活 · {0}").format([boss]),24,y+12,12,INK)
  rtx(tr("已暂停") if trial.paused else clock_text(trial.left*20.),206,y+12,13,WARM)
  note("block",Rect2(16,y,198,26),[tr("禁忌祭坛"),tr("仪式剩余 {0} 秒").format([int(trial.left)]),tr("拆毁祭坛后暂停，重建后继续。")])
  y+=30.

func chapter_line(i:int,a:Dictionary,c:Dictionary,y:float)->void:
 var k:=Ids.lord_kind(a.form)
 var words:String=rules.units[k].name
 var site:Dictionary=rules.buildings[rules.unsealed.seal.sites[i].site]
 var alive:bool=a.fate=="out"
 var growing:bool=a.fate in ["grows","barred"]
 var ended:bool=a.fate in ["dead","razed"]
 var area:=Rect2(16,y,198,41)
 var hot:bool=area.has_point(pointer)
 var point=a.at
 var ink:Color=EMBER if a.soon or a.wrath else WARM if growing or alive else FAINT
 if hot:across(area,Color(GOLD,.17),Color(GOLD,.025))
 portrait(false,k,Rect2(22,y+4,33,33),not ended)
 var name_text:=words.get_slice("·",words.count("·"))
 tx(name_text,63,y+11,13,LIGHT if hot else FAINT if ended else INK,title)
 var fate:String=FATES[a.fate]
 var side:=tr("遗怒") if a.wrath else tr("觉醒") if a.form!=i else fate
 if alive:
  gauge(Rect2(63,y+24,140,7),a.hp/a.max,FOE)
  rtx("%d%%"%ceili(a.hp*100./a.max),204,y+11,11,ink,numbers)
 elif growing:
  bar(Rect2(63,y+25,140,5),a.share,ink)
  rtx(tr("被堵") if a.fate=="barred" else clock_text(a.left*20),204,y+11,12,ink,numbers)
 else:tx(fate,63,y+28,11,ink)
 if point!=null:jewel(211,y+20,2.5,GOLD)
 var lines:=[site.name+" · "+side]
 if alive:
  lines.append(tr("生命 {0} / {1}").format([ceili(a.hp),int(a.max)]))
  if c.active>1:lines.append(tr("同族协战 · 伤害 +{0}%    减伤 {1}%").format([roundi(c.might*100.),roundi(c.hide*100.)]))
  if a.wrath:lines.append(tr("同族战死，暂时加速并缩短大招冷却。"))
 elif growing:
  lines.append(tr("出口受阻，灾厄正在破障。") if a.fate=="barred" else tr("距出世还有 {0} 秒").format([int(a.left)]))
  lines.append(tr("摧毁巢穴可中断培育。"))
 elif c.final and ended:lines.append(tr("终章中不再重生。"))
 var id:="block"
 var foot:=tr("尚未侦察到位置") if not ended else ""
 if point!=null:
  id="recall%d_%d"%[roundi(point[0]*2),roundi(point[1]*2)]
  foot=tr("点击定位灾厄") if a.beast!=null else tr("点击定位巢穴")
 elif growing:foot=tr("出世前 {0} 秒公开巢穴位置").format([int(rules.unsealed.breed.shown)])
 note(id,area,[{"t":words,"lines":lines,"foot":foot}])

func chapter_clock(battle:Dictionary)->Array:
 var c:Dictionary=state.get("chapter",{})
 if c.get("kneeling",false):return [tr("终章"),tr("逆时")]
 if c.get("final",false):return [tr("五灾齐世"),tr("{0} 灾").format([int(c.left)])] if c.left>0 else [tr("最终波"),tr("余敌")]
 if c.get("breach")!=null:return [tr("主巢已毁"),tr("决战")]
 if battle.last:
  if c.get("hell",false):return [tr("最终波"),tr("天父")]
  if c.get("left",0)>0 and not battle.active and state.console.king==null:return [tr("灾厄未灭"),tr("{0} 灾").format([
   int(c.left)])]
  return [tr("最终波"),tr("尸王")]
 return [(tr("无尽 {0} 波") if state.endless else tr("第 {0} 波")).format([int(state.wave+1)]),clock_text(state.next+19)]
