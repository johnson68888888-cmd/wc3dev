# The same five clocks are used in the campaign, observer and replay.
# A missing location has no button. A public clock never lights the fog.
extends "res://console/approach.gd"
const FATES={"sleeps":"沉睡","saves":"等待资源","grows":"培育中","barred":"出口被堵","out":"已出世","dead":"已死亡","razed":"巢穴已毁"}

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
 var name_text:="五灾齐世" if chapter.final else "灾厄苏醒" if not rows.is_empty() else "禁忌祭坛"
 tx(name_text,24,top+21,16,TITLE,title)
 if rows.size():
  rtx("%d 灾在场"%int(chapter.active),206,top+21,12,WARM if chapter.active else DIM)
 rule(22,top+37,186)
 var y:=top+40.
 for i in rows.size():
  chapter_line(i,rows[i],chapter,y)
  y+=43.
 for trial in trials:
  var boss:="哀恸天父" if trial.kind==1 else "尸王"
  tx("复活 · "+boss,24,y+12,12,INK)
  rtx("已暂停" if trial.paused else clock_text(trial.left*20.),206,y+12,13,WARM)
  note("block",Rect2(16,y,198,26),["禁忌祭坛","仪式剩余 %d 秒"%trial.left,"拆毁祭坛后暂停，重建后继续。"])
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
 var side:="遗怒" if a.wrath else "觉醒" if a.form!=i else fate
 if alive:
  gauge(Rect2(63,y+24,140,7),a.hp/a.max,FOE)
  rtx("%d%%"%ceili(a.hp*100./a.max),204,y+11,11,ink,numbers)
 elif growing:
  bar(Rect2(63,y+25,140,5),a.share,ink)
  rtx("被堵" if a.fate=="barred" else clock_text(a.left*20),204,y+11,12,ink,numbers)
 else:tx(fate,63,y+28,11,ink)
 if point!=null:jewel(211,y+20,2.5,GOLD)
 var lines:=[site.name+" · "+side]
 if alive:
  lines.append("生命 %d / %d"%[ceili(a.hp),a.max])
  if c.active>1:lines.append("同族协战 · 伤害 +%d%%    减伤 %d%%"%[roundi(c.might*100.),roundi(c.hide*100.)])
  if a.wrath:lines.append("同族战死，暂时加速并缩短大招冷却。")
 elif growing:
  lines.append("出口受阻，灾厄正在破障。" if a.fate=="barred" else "距出世还有 %d 秒"%a.left)
  lines.append("摧毁巢穴可中断培育。")
 elif c.final and ended:lines.append("终章中不再重生。")
 var id:="block"
 var foot:="尚未侦察到位置" if not ended else ""
 if point!=null:
  id="recall%d_%d"%[roundi(point[0]*2),roundi(point[1]*2)]
  foot="点击定位灾厄" if a.beast!=null else "点击定位巢穴"
 elif growing:foot="出世前 %d 秒公开巢穴位置"%rules.unsealed.breed.shown
 note(id,area,[{"t":words,"lines":lines,"foot":foot}])

func chapter_clock(battle:Dictionary)->Array:
 var c:Dictionary=state.get("chapter",{})
 if c.get("kneeling",false):return ["终章","逆时"]
 if c.get("final",false):return ["五灾齐世","%d 灾"%c.left] if c.left>0 else ["最终波","余敌"]
 if c.get("breach")!=null:return ["主巢已毁","决战"]
 if battle.last:
  if c.get("hell",false):return ["最终波","天父"]
  if c.get("left",0)>0 and not battle.active and state.console.king==null:return ["灾厄未灭","%d 灾"%c.left]
  return ["最终波","尸王"]
 return [("无尽 %d 波" if state.endless else "第 %d 波")%[state.wave+1],clock_text(state.next+19)]
