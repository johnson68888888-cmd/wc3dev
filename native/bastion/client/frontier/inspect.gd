# Reuse the inventory tooltip and give approaching troops a safe destination on the landmark's footprint.
extends "res://gear/bag.gd"
const REALMS={"canyon":["熔岩峡谷","焚山之主"],"grove":["荆棘古林","荆冠鹿王"],"court":["沉没王庭","深渊女帝"],
 "sky":["苍穹神庭","苍翼龙皇"],"arcane":["万象奥庭","万法之主"]}

func realm_rows()->Array:
 if state.trip==null:return []
 var key=state.trip.key
 if key is float:return game.catalog.maps[int(key)].layer.get("domains",[])
 for m in game.catalog.maps:
  if m.id==str(key).trim_prefix("core:"):return m.layer.get("domains",[])
 return []

func boon_line(id:String,amount:float)->String:
 match id:
  "canyon":return "全军攻击伤害 +%d%%"%roundi(amount*100.)
  "grove":return "全军每秒额外恢复 %s 点生命"%String.num(amount,1).trim_suffix(".0")
  "court":return "全军受到的伤害 -%d%%"%roundi(amount*100.)
  "sky":return "防御建筑伤害 +%d%%"%roundi(amount*100.)
  "arcane":return "英雄技能冷却再缩短 %d%%"%roundi(amount*100.)
 return ""

func domain_lines(site_id:int)->Array:
 var list:=realm_rows()
 for j in mini(list.size(),state.console.realms.size()):
  var d:Dictionary=list[j]
  if not d.sites.has(float(site_id)):continue
  var status:Array=state.console.realms[j]
  if not status[0]:return []
  var place:String=REALMS[d.id][0]+("外围" if d.march else "")
  var rows:=[("已拿下" if status[1] else "拿下")+place+" · "+boon_line(d.id,status[5])]
  if not status[1]:rows.append("还差 %d 处守军、%d 座建筑"%[status[3],status[4]])
  return rows
 return []

func post_text(d:Dictionary,i:int)->Array:
 var cell:Array=state.outposts[i]
 if cell[0]<0:return []
 var f:Dictionary=rules.frontier
 var owned:bool=cell[0]==1.
 var status:="已占领" if owned else "中立"
 var line1:="靠近后驻守 %d 秒，占领这处地标。"%f.takeT
 if owned:line1="敌军独占 %d 秒后失守。"%f.loseT
 if d.kind=="cache":
  status="已打开" if owned else "尚未打开"
  line1="已领取宝藏。" if owned else "派一支部队靠近即可领取。"
 if d.kind=="seat":line1="击败守卫王庭的首领。"
 if cell[2]>0.:
  status="守卫 %d 名"%cell[2]
  line1="先消灭驻守此地的敌人。"
 elif cell[1]>0. and cell[1]<100.:
  status=("控制度 " if owned else "占领中 ")+"%d%%"%cell[1]
 var rows:=[d.name+"   ·   "+status,line1]
 match d.kind:
  "mine":rows.append("每 %d 秒提供 %d 金币。"%[rules.income,f.mine.gold])
  "lumber":rows.append("每 %d 秒提供 %d 木材。"%[rules.income,f.lumber.wood])
  "shrine":rows.append("每秒为 %d 米内的友军恢复 %d 生命。"%[f.shrine.r,f.shrine.heal])
  "tower":rows.append("射程 %d 米，每 %.1f 秒造成 %d 穿刺伤害。"%[f.tower.range,f.tower.period,f.tower.dmg])
  "trap":
   var a:Dictionary=f.trap
   rows.append("%d 米内聚集 %d 名敌军时落石。"%[a.r,a.crowd])
   rows.append("造成 %d 攻城伤害，眩晕 %d 秒。"%[a.dmg,a.stun])
  "beacon":rows.append("占领后获得 %d 米视野。"%d.vision)
  "cache":
   if d.get("gold",0.)>0:rows.append("可获 %d 金币，超出仓库上限的部分不计入。"%d.gold)
   if d.has("drop"):rows.append("可获得装备战利品。")
 match d.skin:
  "iron-mine":rows.append("每 %d 秒额外产出 %d 精铁。"%[f.iron.cd,f.iron.scrap])
  "arcane-mine","gem-mine":
   rows.append("每 %d 秒额外产出一枚宝石碎片。"%[f.gem.cd if d.skin=="gem-mine" else f.arcane.mine.shard])
  "gate":rows.append("占领两座传送门后，选中部队右键门洞传送。")
  "arcane-portal":rows.append("占领后，选中部队右键门洞返回主城。")
 var troupe:=[]
 for k in rules.buildings[Ids.site("mercenaryCamp")].train:
  if rules.units[k].origin==d.skin:troupe.append(rules.units[k].name)
 if not troupe.is_empty():
  rows.append("从雇佣兵营招募" if owned else "占领后可在雇佣兵营招募")
  for j in range(0,troupe.size(),3):rows.append("、".join(troupe.slice(j,j+3)))
 if owned and cell[3]>0. and d.kind!="tower":rows.append("距下次生效 %d 秒。"%ceili(cell[3]*.05))
 rows.append_array(domain_lines(i))
 return rows

func outpost_marks()->void:
 if state.trip==null:return
 var models=map_view.field.monuments
 var busy:bool=game.dialog or academy or casting>=0
 for i in state.outposts.size():
  var row:Array=state.outposts[i]
  if row[0]<0 or row[1] in [0.,100.]:continue
  var p:Vector3=models.masts[i][0].position
  if map_view.cam.is_position_behind(p):continue
  var screen:Vector2=map_view.cam.unproject_position(p)
  bar(Rect2(screen.x-37.,screen.y+18.,74.,6.),row[1]*.01,UP if not row[0] else EMBER)
 if busy or not on_field(pointer) or hit(pointer)!="":return
 var index:int=models.pick(pointer)
 if index>=0 and index<state.outposts.size() and state.outposts[index][0]>=0:
  var x:=pointer.x+(220. if pointer.x<wide-400. else -220.)
  tip=[Rect2(Vector2(x,pointer.y+36.)-Vector2.ONE*12.,Vector2.ONE*24.),post_text(models.rows[index],index)]
