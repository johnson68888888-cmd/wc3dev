# One simulation query provides both a forecast and the exact availability reason for each project.
extends "res://hero/card.gd"
var academy:=false
var topic:=0
var school:={}
var queried:=-1
# Above 99 the picture comes from the combat sheet.
const TECH_ICON=[100,105,108,1,4,5,2,3,6,7,8,9]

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
 if k<12:badge("icons-combat" if TECH_ICON[k]>99 else "studies",4,4,TECH_ICON[k]%100,box,live)
 else:portrait(true,rules.studies.subjects[k].place,box,live)

func remaining(j:Dictionary)->String:
 return "%d 秒"%ceili((j.end-state.step)/20.)

# States of one step on the tree.
enum {DONE,BUSY,OPEN,SHUT}
const TREE_X=[329.,516.,703.,889.,1076.]

func node(k:int,x:float,y:float,label:String,state_now:int,art:int,chosen:bool)->void:
 var box:=Rect2(x-29,y-29,58,58)
 var hot:=box.grow(8.).has_point(pointer)
 if chosen:
  for i in 4:draw_rect(box.grow(2.+i*2.5),Color(WARM,.1))
 draw_rect(box,WELL)
 var tint:=Color.WHITE if state_now<SHUT else Color(.44,.43,.42)
 if art>=0:tile("icons-combat" if art>99 else "studies",4,4,art%100,box,tint)
 else:
  var icon_row:=portrait_art(true,int(rules.studies.subjects[k].place))
  tile(icon_row[0],int(icon_row[1]),int(icon_row[2]),int(icon_row[3]),box,tint)
 rim(box.grow(1.),Color.BLACK)
 rim(box,LIGHT if chosen or hot else (GOLD if state_now<SHUT else Color(GOLD,.42)),2. if chosen else 1.)
 var spot:=box.end-Vector2(9,9)
 match state_now:
  DONE:
   draw_rect(Rect2(spot-Vector2(9,9),Vector2(17,17)),Color("#14240f"))
   rim(Rect2(spot-Vector2(9,9),Vector2(17,17)),UP)
   draw_polyline(PackedVector2Array([spot+Vector2(-5,0),spot+Vector2(-1,4),spot+Vector2(5,-5)]),UP,2.,true)
  BUSY:
   var job:=study_job(k)
   sweep(box.grow(-1.),1.-(state.step-job.begin)/(job.end-job.begin),"%d"%ceili((job.end-state.step)/20.))
  SHUT:
   draw_rect(Rect2(spot-Vector2(7,4),Vector2(13,11)),Color(0,0,0,.8))
   rim(Rect2(spot-Vector2(7,4),Vector2(13,11)),DIM)
   draw_arc(spot+Vector2(-.5,-4),4.,PI,TAU,12,DIM,1.4,true)
 tx(label,x,y+45,14,LIGHT if chosen else (INK if state_now<SHUT or hot else DIM),body,true)
 note("topic%d"%k,Rect2(box.position.x-14,box.position.y,86,88))

func step_state(k:int,step:int)->int:
 var n:int=state.tech.levels[k]
 if n>=step:return DONE
 if n==step-1:
  if not study_job(k).is_empty():return BUSY
  if school.entries[k].site!=null:return OPEN
 return SHUT

# Two ranks, a choice for the rest of the match, then endless refinement.
func chain(k:int,y:float,art:int,picks:Array)->void:
 var name_text:String=rules.studies.subjects[k].name
 var n:int=state.tech.levels[k]
 var here:bool=topic==k
 line(180,y,867)
 node(k,TREE_X[0],y,name_text+" 1",step_state(k,1),art,here and n==0)
 node(k,TREE_X[1],y,name_text+" 2",step_state(k,2),art,here and n==1)
 var fork:=Rect2(632,y-44,328,108)
 draw_rect(fork,Color("#070605"))
 rim(fork,Color(GOLD,.4))
 tx("或",796,y,15,DIM,title,true)
 var chosen=state.tech.picked[k]
 for i in 2:
  var now:=step_state(k,3)
  if chosen!=null and int(chosen)!=i:now=SHUT
  node(k,711.+170.*i,y,rules.studies.subjects[k].picks[i],now,picks[i],here and n==2)
 node(k,TREE_X[4],y,"精研 %d"%maxi(1,n-2),step_state(k,maxi(4,n+1)),art,here and n>=3)

func row_house(k:int,y:float)->void:
 var place:int=rules.studies.subjects[k].place
 portrait(true,place,Rect2(104,y-38,76,76))
 tx(rules.buildings[place].name,142,y+53,14,TITLE,title,true)

func single(k:int,x:float,y:float)->void:
 var job:=study_job(k)
 var entry:Dictionary=school.entries[k]
 var now:=BUSY if not job.is_empty() else (DONE if entry.price==null else (OPEN if entry.site!=null else SHUT))
 var label:String=rules.studies.subjects[k].name
 if k==12:label="扩建  %d"%state.tech.levels[k]
 elif k>12:label+="  %d 级"%(state.tech.levels[k]+1)
 node(k,x,y,label,now,TECH_ICON[k] if k<12 else -1,topic==k)

func forecast(k:int,d:Dictionary)->Array:
 match k:
  0:return ["攻击  +%.1f%%"%((d.damage-1.)*100.),"攻速  +%.1f%%"%((1./d.rate-1.)*100.)]
  1:return ["护甲  +%d"%d.armor,"生命  +%.1f%%"%((d.hp-1.)*100.)]
  _:return ["耐久  +%.1f%%"%((d.wall-1.)*100.),"射程  +%s 米"%measure(d.range)]

func project_lines(d:Dictionary)->Array:
 var rows:=["耐久  %d"%roundi(d.hp*state.bonus.wall),"护甲  %d"%d.armor]
 if d.damage>0:rows.append("攻击  %d    射程  %s 米"%[d.damage*state.bonus.damage,measure(d.range+state.bonus.range)])
 if d.multi>1:rows.append("同时攻击 %d 个目标"%d.multi)
 if d.income[0] or d.income[1]:rows.append("收入  %d 金    %d 木"%d.income)
 if d.pop:rows.append("人口  +%d"%d.pop)
 if d.key=="saw":rows.append("采伐半径  %s 米"%str(d.saw[0]))
 if d.garrison:rows.append("驻军  %d 位"%d.garrison)
 return rows

func facts(x:float,y:float,head:String,rows:Array,color:Color)->float:
 tx(head,x,y,14,GOLD,title)
 for i in rows.size():tx(rows[i],x,y+27+i*23,15,color)
 return y+27+rows.size()*23+16

func describe_topic(entry:Dictionary,d:Dictionary)->void:
 var n:int=state.tech.levels[topic]
 var y:=256.
 if topic<3:
  y=facts(1213,y,"全军现有效果",forecast(topic,state.bonus),INK)
  for i in entry.preview.size():
   y=facts(1213,y,("专精 · "+d.picks[i]) if entry.choice else "完成后",forecast(topic,entry.preview[i]),UP)
 elif topic<12:
  facts(1213,y,"全城永久生效",split_words(d.detail,275.),INK)
 else:
  for i in range(1 if entry.price==null else 2):
   var head:String="现有效果" if not i else ("扩建后" if topic==12 else "全城升级后")
   y=facts(1213,y,head,project_lines(plan_for(d.place,n+i)),UP if i else INK)
  if entry.price!=null:tx("已完工和新建的同类建筑同步生效",1213,y+4,13,DIM)

func topic_detail()->void:
 var d:Dictionary=rules.studies.subjects[topic]
 var entry:Dictionary=school.entries[topic]
 var job:=study_job(topic)
 var place:String=rules.buildings[d.place].name
 well(Rect2(1192,101,358,752))
 tech_badge(topic,Rect2(1213,124,82,82))
 tx(d.name,1314,152,21,TITLE,title)
 tx(place+"  ·  "+study_info(topic),1314,186,13,DIM)
 rule(1213,225,315)
 describe_topic(entry,d)
 if not job.is_empty():
  tx("正在进行    "+remaining(job),1213,752,16,LIGHT)
  gauge(Rect2(1213,771,315,12),(state.step-job.begin)/(job.end-job.begin),[WARM,WARM.darkened(.5)])
  btn("abandon","取消并退还资源",Rect2(1213,794,315,44),false,[d.name,"%d 金币    %d 木材"%[job.gold,job.wood]])
 elif entry.price==null:
  tx("研究已完成",1370,806,20,UP,title,true)
 else:
  icon("gold",Rect2(1213,738,22,22))
  tx("%d"%entry.price[0],1241,750,17,INK if state.gold>=entry.price[0] else EMBER,numbers)
  icon("wood",Rect2(1303,738,22,22))
  tx("%d"%entry.price[1],1331,750,17,INK if state.wood>=entry.price[1] else EMBER,numbers)
  tx("%d 秒"%entry.price[2],1393,750,15,DIM)
  var ready:bool=entry.site!=null
  var reason:String=entry.reason+place if entry.reason=="需要先建造" else entry.reason
  tx(("专精一经确定，本局无法更改" if entry.choice else "研究期间可关闭此面板") if ready else reason,1213,778,13,DIM if ready else EMBER)
  if entry.choice:
   for i in 2:btn("study%d"%i,d.picks[i],Rect2(1213+161*i,794,154,44),false,["专精 · "+d.picks[i]]+forecast(topic,entry.preview[i]),false,ready)
  else:btn("study","开始扩建" if topic>=12 else "开始研究",Rect2(1213,794,315,44),ready,[],false,ready)

func school_panel()->void:
 if not academy:return
 if queried<0 or state.step>=queried+4:
  school=JSON.parse_string(game.sim.academy())
  queried=int(state.step)
 seat(0,0)
 var cover:=Rect2(0,0,wide,tall)
 draw_rect(cover,Color("#030301b4"))
 note("block",cover)
 page()
 frame(Rect2(27,24,1546,853))
 tx("科技",49,62,30,TITLE,title)
 var army:bool=topic in [0,1,3,4,5,6,7]
 btn("topic0","军队",Rect2(131,44,72,34),army)
 btn("topic2","城池",Rect2(211,44,72,34),not army)
 if not state.tech.jobs.is_empty():tx("研究中   %d"%state.tech.jobs.size(),312,62,14,WARM)
 tx("战役已暂停" if game.paused else "战役进行中，"+key_text("pause")+" 暂停",1048,62,13,LIGHT if game.paused else DIM)
 icon("gold",Rect2(1240,50,24,24))
 tx(str(int(state.gold)),1269,62,17,INK,numbers)
 icon("wood",Rect2(1338,50,24,24))
 tx(str(int(state.wood)),1367,62,17,INK,numbers)
 btn("academy","收起   Esc",Rect2(1454,44,97,34))
 rule(49,90,1502)
 if army:
  chain(0,180,100,[12,13])
  chain(1,372,105,[10,11])
  line(142,255,0,309)
  line(142,372,38)
  line(142,564,934)
  for i in 5:single(3+i,TREE_X[i],564)
  row_house(0,180)
 else:
  chain(2,163,108,[14,15])
  row_house(2,163)
  tx("城防战术",142,316,16,TITLE,title,true)
  line(200,316,689)
  for i in 4:single(8+i,TREE_X[i],316)
  rule(49,398,1120)
  tx("全城升级",142,482,16,TITLE,title,true)
  line(200,482,876)
  for i in 5:single(12+i,TREE_X[i],482)
  line(300,620,216)
  for i in 2:single(17+i,TREE_X[i],620)
 topic_detail()
