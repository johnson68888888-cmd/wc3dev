# The shop's goods, prices, and the three places for potions and scrolls.
extends "res://gear/loot.gd"

# Under the hero's dock the web shows nothing. A drill keeps one button there, to be handed something to wear.
func supplies()->void:
 dock_low=0.
 if state.leader==null:return
 left_side()
 dock_low=112.
 if state.trial and not state.items.practice:
  chip("sample",tr("领取演练装备"),Rect2(10,112,143,26),true,[tr("演练物资"),tr("一套装备、材料和一次传奇选择，落在英雄身边。按 {0} 拾取").format([
   key_text("sweep")])])
  dock_low=144.

func trade_text()->String:
 if state.leader==null or not state.leader.id:return tr("先在祭坛召唤或复活英雄")
 return tr("可以交易") if state.shop else tr("英雄需在建成的商店 {0} 米内").format([int(rules.stores.radius)])

func buy_block(i:int)->String:
 if not state.shop:return trade_text()
 if state.gold<rules.stores.items[i].gold:return tr("金币不足")
 for h in state.belt:
  if h==null or h.item==i and h.count<rules.stores.items[i].stack:return ""
 return tr("消耗品栏已满")

func goods_tip(i:int)->Dictionary:
 var d:Dictionary=rules.stores.items[i]
 return {"title":d.name,"cost":[["gold",d.gold,state.gold>=d.gold]],"need":buy_block(i),
  "lines":[[item_effect(i),Color.WHITE]],
  "foot":[tr("用完即消失，每格最多 {0} 个，冷却 {1} 秒").format([int(d.stack),int(d.cd)])]}

func store_card()->void:
 for i in 3:
  var can:=buy_block(i)==""
  var box:=open_cell(i,"buy"+str(i),[],can)
  rich("buy"+str(i) if can else "block",box,goods_tip.bind(i))
  item_icon(i,box.grow(-1.),can)
  seal(box,"",can)

func price_tag(box:Rect2,gold:float,wood:float,enough:bool)->void:
 grad(Rect2(box.position+Vector2(1,box.size.y-20),Vector2(box.size.x-2,19)),Color(0,0,0,0),Color(0,0,0,.92))
 if gold>0 and wood>0:
  tx("%d"%gold,box.position.x+16,box.end.y-8,11,LIGHT if enough else EMBER,numbers,true)
  tx("%d"%wood,box.end.x-15,box.end.y-8,11,Color("#b7d98c") if enough else EMBER,numbers,true)
 else:tx("%d"%(gold if gold>0 else wood),box.get_center().x,box.end.y-8,11,(LIGHT if gold>0 else Color("#b7d98c"))
  if enough else EMBER,numbers,true)
