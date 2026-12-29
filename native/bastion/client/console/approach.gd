# The briefing reads the same sources and wave schedule as the field. Bearings are north, east, south, west.
extends "res://city/forts.gd"
@onready var BEARINGS:=[tr("北"),tr("东"),tr("南"),tr("西")]

func night_rows()->Array:
 if state.trip==null:return []
 var key=state.trip.key
 if key is float or key is int:return rules.maps[int(key)].layer.get("nights",[])
 for m in rules.maps:
  if m.id==str(key).trim_prefix("core:"):return m.layer.get("nights",[])
 return []

func march_sides(sides:Array)->String:
 return tr("、").join(sides.map(func(k):return BEARINGS[int(k)]))

func road_note(row:Dictionary)->String:
 var names:=march_sides(row.roads)
 if row.fixed or row.roads.size()==1:return tr("{0}路来袭").format([names])
 var fan:=tr("两路夹击") if row.twin else tr("单路来袭")
 return fan+" · "+(tr("方向待定") if row.roads.size()==4 else tr("候选 {0}").format([names]))

func march_note(i:int,cycle:Array)->Dictionary:
 var briefing:Dictionary=state.console.fronts
 var now:Dictionary=briefing.rows[i]
 var next=now.next
 var h:={"t":tr("最终波 · {0}").format([tr(now.title)]),"sub":tr("{0}路来袭").format([
  march_sides(now.roads)]),"lines":[],"rows":[]}
 if next!=null:
  h.t=tr("第 {0} 波 · {1}").format([int(next.wave),tr(next.title)])
  h.sub=road_note(next)
  h.rows.append([tr("僵尸"),tr("{0} 只").format([int(next.size)])])
  h.rows.append([tr("生命 / 攻击"),"×%.2f   /   ×%.2f"%[next.hp,next.attack]])
  h.rows.append([tr("快跑者 / 胖子"),"%d%%   /   %d%%"%[roundi(100.*next.fast),roundi(100.*next.fat)]])
  for k in next.kinds:
   h.rows.append([rules.units[k[0]].name,tr("{0} 只").format([int(k[1])])])
  if next.king:h.lines.append(tr("开战 {0} 秒后{1}出战").format([int(next.delay),tr("哀恸天父") if next.father else tr("尸王")]))
  if now.active:h.lines.append(tr("当前 · 第 {0} 波从{1}面来袭").format([int(now.wave),march_sides(now.roads)]))
 else:
  var chapter:Dictionary=state.get("chapter",{})
  if chapter.get("final",false):
   h.t=tr("终章 · 五灾齐世")
   h.lines.append(tr("拆掉巢穴或击败出世的灾厄，再清完剩余尸潮获胜。终章中不会重生。"))
  elif chapter.get("breach")!=null:
   h.t=tr("主巢已毁，剩余波次一齐进攻")
   h.lines.append(tr("待入场 {0} 只。击败尸王和天父，再清完尸潮获胜。").format([int(chapter.breach)]))
  elif chapter.get("hell",false):h.lines.append(tr("天父倒下后将逆转时间，开启终章。"))
  else:h.lines.append(tr("最终尸潮已来袭，歼灭余敌"))
 if state.endless:h.lines.append(tr("无尽试炼 · 摧毁主巢获胜。摧毁禁忌祭坛可暂停双王复活。"))
 var rows:=night_rows()
 var omens:Array=next.omens if next!=null else briefing.omens
 for j in omens:
  if j<rows.size():h.lines.append(rows[j].title+" · "+rows[j].text)
 h.lines.append_array(cycle)
 h.foot=tr("小地图上红色表示来袭路线，金色表示预计路线")
 return h
