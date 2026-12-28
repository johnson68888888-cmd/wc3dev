# The briefing reads the same sources and wave schedule as the field. Bearings are north, east, south, west.
extends "res://city/forts.gd"
const BEARINGS=["北","东","南","西"]

func night_rows()->Array:
 if state.trip==null:return []
 var key=state.trip.key
 if key is float or key is int:return rules.maps[int(key)].layer.get("nights",[])
 for m in rules.maps:
  if m.id==str(key).trim_prefix("core:"):return m.layer.get("nights",[])
 return []

func march_sides(sides:Array)->String:
 return "、".join(sides.map(func(k):return BEARINGS[int(k)]))

func road_note(row:Dictionary)->String:
 var names:=march_sides(row.roads)
 if row.fixed or row.roads.size()==1:return names+"路来袭"
 var fan:="两路夹击" if row.twin else "单路来袭"
 return fan+" · "+("方向待定" if row.roads.size()==4 else "候选 "+names)

func march_note(i:int,cycle:Array)->Dictionary:
 var briefing:Dictionary=state.console.fronts
 var now:Dictionary=briefing.rows[i]
 var next=now.next
 var h:={"t":"最终波 · "+str(now.title),"sub":march_sides(now.roads)+"路来袭","lines":[],"rows":[]}
 if next!=null:
  h.t="第 %d 波 · %s"%[next.wave,next.title]
  h.sub=road_note(next)
  h.rows.append(["僵尸","%d 只"%next.size])
  h.rows.append(["生命 / 攻击","×%.2f   /   ×%.2f"%[next.hp,next.attack]])
  h.rows.append(["快跑者 / 胖子","%d%%   /   %d%%"%[roundi(100.*next.fast),roundi(100.*next.fat)]])
  for k in next.kinds:
   h.rows.append([rules.units[k[0]].name,"%d 只"%k[1]])
  if next.king:h.lines.append("开战 %d 秒后尸王出战"%rules.wave.bossDelay)
  if now.active:h.lines.append("当前 · 第 %d 波从%s面来袭"%[now.wave,march_sides(now.roads)])
 else:h.lines.append("最终尸潮已来袭，歼灭余敌")
 var rows:=night_rows()
 var omens:Array=next.omens if next!=null else briefing.omens
 for j in omens:
  if j<rows.size():h.lines.append(rows[j].title+" · "+rows[j].text)
 h.lines.append_array(cycle)
 h.foot="小地图上红色表示来袭路线，金色表示预计路线"
 return h
