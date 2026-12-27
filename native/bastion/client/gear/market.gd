# Keep the three consumables handy in battle. A separate panel handles trading and gear.
extends "res://gear/loot.gd"

func item_badge(k:int,box:Rect2,active:=true)->void:
 if k==0:badge("items-basic",4,4,7,box,active)
 else:badge("relics",5,3,1+k,box,active)

func item_description(k:int)->Array:
 var d:Dictionary=rules.stores.items[k]
 var base:=[d.name]
 match k:
  0:base.append("立即恢复英雄 %d 点生命"%d.heal)
  1:
   var buff:Dictionary=rules.stores.buff
   base.append("全军移速 +%d%%，攻击间隔缩短 %d%%"%[roundi((buff.hasteSpd-1.)*100),roundi((1.-buff.hasteRate)*100)])
   base.append("持续 %d 秒"%d.haste)
  2:
   base.append("英雄与 %d 米内的友军返回指挥中心"%d.tp)
   base.append("各恢复 %d 点生命，停止原地指令"%d.tpHeal)
 base.append("同类冷却 %d 秒    堆叠上限 %d"%[d.cd,d.stack])
 return base

func item_slot(index:int,box:Rect2,edit:bool)->void:
 var h=state.belt[index]
 var hot:=box.has_point(pointer)
 var x:=box.position.x
 var y:=box.position.y
 var left:=0.
 var info:=["消耗品   小键盘 %d"%(7+index),"在商店购买药水或卷轴"]
 draw_rect(box,WELL)
 if h!=null:
  var d:Dictionary=rules.stores.items[h.item]
  left=maxf(0.,state.item_cd[d.group]-state.step)
  item_badge(h.item,box.grow(-2.),state.leader.id!=0)
  if left>0.:
   var dy:float=box.size.y*left/(d.cd*20.)
   draw_rect(Rect2(x,y,box.size.x,dy),Color("#030405c3"))
   tx("%d"%ceili(left*.05),box.get_center().x,box.get_center().y,19,LIGHT,numbers,true)
  var rb:=box.end
  draw_rect(Rect2(rb.x-19,rb.y-19,18,18),Color("#070503ee"))
  tx("%d"%h.count,rb.x-10,rb.y-11,14,INK,numbers,true)
  info=item_description(h.item)
  info.append("左键使用    小键盘 %d"%(7+index))
  if edit:info.append("右键移动或合并同类物品")
 draw_rect(box,LIGHT if hot or index==swapping else LINE,false,1.)
 draw_rect(Rect2(x+1,y+1,16,17),Color("#070503ce"))
 tx("%d"%(index+7),x+9,y+9,13,GOLD,numbers,true)
 note(("stack" if edit else "drink")+str(index),box,info)

func supplies()->void:
 if state.leader==null:return
 var y:=194 if ready_gifts(state.leader)>0 and state.leader.id!=0 else 154
 btn("inventory","行囊   V",Rect2(20,y,164,33),inventory)
 for i in 3:item_slot(i,Rect2(20+i*56,y+39,52,52),false)
 if state.haste>state.step:
  tx("嗜血   %.1f 秒"%[(state.haste-state.step)*.05],21,y+109,16,EMBER)
 if state.double>state.step:
  tx("双倍伤害   %.1f 秒"%[(state.double-state.step)*.05],21,y+131,16,LIGHT)
 var low:=y+145 if state.haste>state.step or state.double>state.step else y+100
 if state.items.offers.size()>0:
  btn("legends","选择传奇  ×%d"%state.items.offers.size(),Rect2(20,low,164,35),true)
  low+=41
 if not state.items.ground.is_empty():btn("sweep","拾取附近    I",Rect2(20,low,164,34))

func trade_text()->String:
 if state.leader==null or not state.leader.id:return "先在祭坛召唤或复活英雄"
 return "可以交易" if state.shop else "英雄需在建成的商店 %d 米内"%rules.stores.radius

func counter(x:float,y:float,width:float)->void:
 for i in 3:
  var d:Dictionary=rules.stores.items[i]
  var box:=Rect2(x+i*width,y,width-9,75)
  var can:bool=state.shop and state.gold>=d.gold
  var hot:=box.has_point(pointer)
  draw_rect(box,WELL.lightened(.08) if hot else WELL)
  draw_rect(box,LIGHT if hot else (GOLD if can else LINE),false,1.)
  var a:=box.position.x
  item_badge(i,Rect2(a+10,y+11,53,53),can)
  tx(d.name,a+77,y+24,18,INK if can else DIM,title)
  tx("购买    %d 金"%d.gold,a+77,y+51,15,GOLD if state.gold>=d.gold else EMBER)
  var info:=item_description(i)
  info.append(trade_text() if not state.shop else ("金币不足" if state.gold<d.gold else "点击购买一件"))
  note("buy"+str(i) if can else "block",box,info)

func store_panel()->void:
 btn("inventory","打开行囊   V",Rect2(1084,712,126,33),inventory,[],false,state.leader!=null)
 tx(trade_text(),1231,728,15,UP if state.shop else DIM)
 counter(814,777,256.)

func supplies_page()->void:
 tx("随身物品",878,399,19,TITLE,title)
 tx("右键选择，再点另一格移动或合并" if swapping<0 else "点另一格放置，右键取消",878,428,14,DIM)
 for i in 3:
  var x:=1154+i*134
  item_slot(i,Rect2(x,384,54,54),true)
  var h=state.belt[i]
  if h!=null:
   var price:=floori(rules.stores.items[h.item].gold*rules.stores.sell)
   btn("sell"+str(i),"卖 %d"%price,Rect2(x+59,396,62,32),false,["出售一件",trade_text()],false,state.shop)
 line(877,466,660)
 tx("商店",878,495,20,TITLE,title)
 tx(trade_text(),955,495,15,UP if state.shop else DIM)
 tx("金币   %d"%state.gold,1383,495,16,GOLD)
 counter(877,524,224.)
 tx("左键使用药水或卷轴    ·    小键盘 7、8、9 快捷使用",878,632,15,DIM)
