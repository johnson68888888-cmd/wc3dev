# One simulation query provides both a forecast and the exact availability reason for each project.
extends "res://hero/card.gd"
var academy:=false
var topic:=0
var school:={}
var queried:=-1
const GROUPS=[0,3,12,19]
const TOPICS=["军备","战术","城建"]
const ORIGINS=[195,327,589]
const TECH_ICON=[0,7,8,6,1,12,3,5,13,9,8,4]

func project_for(k:int)->int:
 for i in range(12,19):
  if int(rules.studies.subjects[i].place)==k:return i
 return -1

func plan_for(k:int,tier:int)->Dictionary:
 return rules.buildings[k] if tier==0 else rules.designs[k][tier-1]

func study_job(k:int)->Dictionary:
 for item in state.tech.jobs:
  if item.topic==k:return item
 return {}

func study_info(k:int)->String:
 var n:int=state.tech.levels[k]
 if k<3:
  var chosen=state.tech.picked[k]
  var part:String=rules.studies.subjects[k].picks[chosen] if chosen!=null else ""
  return ("精研 %d  "%(n-rules.studies.max) if n>rules.studies.max else "%d 级  "%n)+part
 if k<12:return "已掌握" if n else "未研究"
 if k==12:return "已扩建 %d 次"%n
 return "全城 %d 级"%(n+1)

func tech_badge(k:int,box:Rect2,live:=true)->void:
 if k<12:badge("icons-combat",4,4,TECH_ICON[k],box,live)
 else:portrait(true,rules.studies.subjects[k].place,box,live)

func remaining(j:Dictionary)->String:
 return "%d 秒"%ceili((j.end-state.step)/20.)

func topic_card(k:int,x:int,y:int)->void:
 var job:=study_job(k)
 var entry:Dictionary=school.entries[k]
 var done:bool=entry.price==null
 var box:=Rect2(x,y,201,58)
 var hot:=box.has_point(pointer)
 var color:=GOLD if topic==k else LINE
 draw_rect(box,Color("#30251b") if topic==k else (WELL.lightened(.06) if hot else WELL))
 draw_rect(box,LIGHT if hot else color,false,1.)
 note("topic%d"%k,box)
 tech_badge(k,Rect2(x+9,y+8,42,42),entry.site!=null or not job.is_empty() or done or topic==k)
 tx(rules.studies.subjects[k].name,x+62,y+17,17,LIGHT if topic==k else INK,title)
 var msg:=study_info(k)
 if not job.is_empty():
  msg="进行中    "+remaining(job)
  bar(Rect2(x+57,y+49,139,8),(state.step-job.begin)/(job.end-job.begin),WARM)
 tx(msg,x+62,y+39,14,WARM if not job.is_empty() else (UP if done else DIM))

func forecast(k:int,d:Dictionary)->String:
 match k:
  0:return "攻击 +%.1f%%      攻速 +%.1f%%"%[(d.damage-1.)*100.,(1./d.rate-1.)*100.]
  1:return "护甲 +%d          生命 +%.1f%%"%[d.armor,(d.hp-1.)*100.]
  _:return "耐久 +%.1f%%      射程 +%s 米"%[(d.wall-1.)*100.,measure(d.range)]

func project_lines(d:Dictionary)->Array:
 var rows:=["耐久  %d"%roundi(d.hp*state.bonus.wall),"护甲  %d"%d.armor]
 if d.damage>0:rows.append("攻击  %d    射程  %s 米"%[d.damage*state.bonus.damage,measure(d.range+state.bonus.range)])
 if d.multi>1:rows.append("同时攻击 %d 个目标"%d.multi)
 if d.income[0] or d.income[1]:rows.append("收入  %d 金    %d 木"%d.income)
 if d.pop:rows.append("人口  +%d"%d.pop)
 if d.key=="saw":rows.append("采伐半径  %s 米"%str(d.saw[0]))
 if d.garrison:rows.append("驻军  %d 位"%d.garrison)
 return rows

func describe_topic(entry:Dictionary,d:Dictionary)->void:
 var n:int=state.tech.levels[topic]
 if topic<3:
  tx("全军现有效果",920,316,17,GOLD)
  tx(forecast(topic,state.bonus),921,355,19,INK)
  for i in entry.preview.size():
   var y:int=417+94*i
   tx(("专精 · "+d.picks[i]) if entry.choice else "完成后",920,y,17,GOLD)
   tx(forecast(topic,entry.preview[i]),920,y+35,19,UP)
 elif topic<12:
  tx("全城永久生效",920,318,17,GOLD)
  var lines:=split_words(d.detail,390.)
  for j in lines.size():tx(lines[j],920,366+36*j,16,INK)
 else:
  for i in range(1 if entry.price==null else 2):
   var stats:=plan_for(d.place,n+i)
   var x:=920+235*i
   var head:String="现有效果" if not i else ("扩建后" if topic==12 else "全城升级后")
   tx(head,x,317,17,GOLD)
   var rows:=project_lines(stats)
   for j in rows.size():tx(rows[j],x,358+j*32,15,UP if i else INK)
  if entry.price!=null:tx("已完工和新建的同类建筑同步生效",920,564,16,DIM)

func topic_detail()->void:
 var d:Dictionary=rules.studies.subjects[topic]
 var entry:Dictionary=school.entries[topic]
 var job:=study_job(topic)
 var place:String=rules.buildings[d.place].name
 tech_badge(topic,Rect2(920,188,76,76))
 tx(d.name,1021,209,28,TITLE,title)
 tx(place+"     ·     "+study_info(topic),1021,249,16,DIM)
 line(920,288,453)
 describe_topic(entry,d)
 line(920,597,453)
 if not job.is_empty():
  tx("正在进行    "+remaining(job),920,639,20,LIGHT)
  bar(Rect2(920,679,450,14),(state.step-job.begin)/(job.end-job.begin),WARM)
  btn("abandon","取消并退还资源",Rect2(920,728,450,49),false,[d.name,"%d 金币    %d 木材"%[job.gold,job.wood]])
 elif entry.price==null:
  tx("研究已完成",1145,698,24,UP,title,true)
 else:
  tx("%d 金币      %d 木材      %d 秒"%entry.price,920,639,19,LIGHT)
  var ready:bool=entry.site!=null
  var reason:String=entry.reason+place if entry.reason=="需要先建造" else entry.reason
  var help:="专精一经确定，本局无法更改" if entry.choice else "研究期间可关闭此面板"
  tx(help if ready else reason,920,684,16,DIM if ready else EMBER)
  if entry.choice:
   for i in 2:btn("study%d"%i,"专精 · "+d.picks[i],Rect2(920+235*i,728,215,49),false,[],false,ready)
  else:btn("study","开始扩建" if topic>=12 else "开始研究",Rect2(920,728,450,49),true,[],false,ready)

func school_panel()->void:
 if not academy:return
 if queried<0 or state.step>=queried+4:
  school=JSON.parse_string(game.sim.academy())
  queried=int(state.step)
 var cover:=Rect2(0,64,1600,836)
 draw_rect(cover,Color("#030301ab"))
 note("block",cover)
 frame(Rect2(174,88,1252,730))
 tx("城防与科技",218,135,35,TITLE,brush)
 tx("研究中   %d"%state.tech.jobs.size(),483,136,17,WARM)
 tx("战役已暂停" if game.paused else "战役进行中    空格暂停",1087,135,16,LIGHT if game.paused else DIM)
 btn("academy","关闭",Rect2(1303,116,88,35))
 line(205,165,1190)
 line(875,182,0,604)
 for i in 3:
  tx(TOPICS[i],218,ORIGINS[i],17,GOLD,title)
  line(281,ORIGINS[i],561)
  for j in range(GROUPS[i],GROUPS[i+1]):
   var pos:int=j-GROUPS[i]
   topic_card(j,218+pos%3*211,ORIGINS[i]+19+floori(pos/3.)*65)
 topic_detail()
