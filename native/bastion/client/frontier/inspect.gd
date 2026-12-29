# Reuse the inventory tooltip and give approaching troops a safe destination on the landmark's footprint.
extends "res://gear/bag.gd"
@onready var REALMS:={"canyon":[tr("熔岩峡谷"),tr("焚山之主")],"grove":[tr("荆棘古林"),tr("荆冠鹿王")],"court":[tr("沉没王庭"),tr("深渊女帝")],
 "sky":[tr("苍穹神庭"),tr("苍翼龙皇")],"arcane":[tr("万象奥庭"),tr("万法之主")]}

func realm_rows()->Array:
 if state.trip==null:return []
 var key=state.trip.key
 if key is float:return game.catalog.maps[int(key)].layer.get("domains",[])
 for m in game.catalog.maps:
  if m.id==str(key).trim_prefix("core:"):return m.layer.get("domains",[])
 return []

func boon_line(id:String,amount:float)->String:
 match id:
  "canyon":return tr("全军攻击伤害 +{0}%").format([roundi(amount*100.)])
  "grove":return tr("全军每秒额外恢复 {0} 点生命").format([String.num(amount,1).trim_suffix(".0")])
  "court":return tr("全军受到的伤害 -{0}%").format([roundi(amount*100.)])
  "sky":return tr("防御建筑伤害 +{0}%").format([roundi(amount*100.)])
  "arcane":return tr("英雄技能冷却再缩短 {0}%").format([roundi(amount*100.)])
 return ""

func domain_name(d:Dictionary)->String:
 var place:String=REALMS[d.id][0]
 return tr("{0}外围").format([place]) if d.march else place

func domain_lines(site_id:int)->Array:
 var list:=realm_rows()
 for j in mini(list.size(),state.console.realms.size()):
  var d:Dictionary=list[j]
  if not d.sites.has(float(site_id)):continue
  var status:Array=state.console.realms[j]
  if not status[0]:return []
  var action:=tr("已拿下{0} · {1}") if status[1] else tr("拿下{0} · {1}")
  var rows:=[action.format([domain_name(d),boon_line(d.id,status[5])])]
  if not status[1]:rows.append(tr("还差 {0} 处守军、{1} 座建筑").format([int(status[3]),int(status[4])]))
  return rows
 return []

func post_text(d:Dictionary,i:int)->Array:
 var cell:Array=state.outposts[i]
 if cell[0]<0:return []
 var f:Dictionary=rules.frontier
 var owned:bool=cell[0]==1.
 var status:=tr("已占领") if owned else tr("中立")
 var line1:=tr("靠近后驻守 {0} 秒，占领这处地标。").format([int(f.takeT)])
 if owned:line1=tr("敌军独占 {0} 秒后失守。").format([int(f.loseT)])
 if d.kind=="cache":
  status=tr("已打开") if owned else tr("尚未打开")
  line1=tr("已领取宝藏。") if owned else tr("派一支部队靠近即可领取。")
 if d.kind=="seat":line1=tr("击败守卫王庭的首领。")
 if cell[2]>0.:
  status=tr("守卫 {0} 名").format([int(cell[2])])
  line1=tr("先消灭驻守此地的敌人。")
 elif cell[1]>0. and cell[1]<100.:
  status=(tr("控制度 {0}%") if owned else tr("占领中 {0}%")).format([int(cell[1])])
 var rows:=[d.name+"   ·   "+status,line1]
 match d.kind:
  "mine":rows.append(tr("每 {0} 秒提供 {1} 金币。").format([int(rules.income),int(f.mine.gold)]))
  "lumber":rows.append(tr("每 {0} 秒提供 {1} 木材。").format([int(rules.income),int(f.lumber.wood)]))
  "shrine":rows.append(tr("每秒为 {0} 米内的友军恢复 {1} 生命。").format([int(f.shrine.r),int(f.shrine.heal)]))
  "tower":rows.append(tr("射程 {0} 米，每 {1} 秒造成 {2} 穿刺伤害。").format([int(f.tower.range),"%.1f"%f.tower.period,
   int(f.tower.dmg)]))
  "trap":
   var a:Dictionary=f.trap
   rows.append(tr("{0} 米内聚集 {1} 名敌军时落石。").format([int(a.r),int(a.crowd)]))
   rows.append(tr("造成 {0} 攻城伤害，眩晕 {1} 秒。").format([int(a.dmg),int(a.stun)]))
  "beacon":rows.append(tr("占领后获得 {0} 米视野。").format([int(d.vision)]))
  "cache":
   if d.get("gold",0.)>0:rows.append(tr("可获 {0} 金币，超出仓库上限的部分不计入。").format([int(d.gold)]))
   if d.has("drop"):rows.append(tr("可获得装备战利品。"))
 match d.skin:
  "iron-mine":rows.append(tr("每 {0} 秒额外产出 {1} 精铁。").format([int(f.iron.cd),int(f.iron.scrap)]))
  "arcane-mine","gem-mine":
   rows.append(tr("每 {0} 秒额外产出一枚宝石碎片。").format([int(f.gem.cd if d.skin=="gem-mine" else f.arcane.mine.shard)]))
  "gate":rows.append(tr("占领两座传送门后，选中部队右键门洞传送。"))
  "arcane-portal":rows.append(tr("占领后，选中部队右键门洞返回主城。"))
 var troupe:=[]
 for k in rules.buildings[Ids.site("mercenaryCamp")].train:
  if rules.units[k].origin==d.skin:troupe.append(rules.units[k].name)
 if not troupe.is_empty():
  rows.append(tr("从雇佣兵营招募") if owned else tr("占领后可在雇佣兵营招募"))
  for j in range(0,troupe.size(),3):rows.append(tr("、").join(troupe.slice(j,j+3)))
 if owned and cell[3]>0. and d.kind!="tower":rows.append(tr("距下次生效 {0} 秒。").format([ceili(cell[3]*.05)]))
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
