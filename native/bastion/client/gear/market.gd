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
 sock(box)
 if h!=null:
  var d:Dictionary=rules.stores.items[h.item]
  left=maxf(0.,state.item_cd[d.group]-state.step)
  item_badge(h.item,box.grow(-2.),state.leader.id!=0)
  if left>0.:
   sweep(box,left/(d.cd*20.),"%d"%ceili(left*.05))
  var rb:=box.end
  tx("%d"%h.count,rb.x-9,rb.y-8,12,INK,numbers,true)
  info=item_description(h.item)
  info.append("左键使用    小键盘 %d"%(7+index))
  if edit:info.append("右键移动或合并同类物品")
 rim(box,LIGHT if hot or index==swapping else Color(GOLD,.5))
 cap(str(index+7),x+1,y+1,8)
 note(("stack" if edit else "drink")+str(index),box,info)

func hero_panel_open()->bool:
 return picked_hero() and state.count==1 and state.orders.inspect==null and state.selected==0

# Potions sit under the hero's portrait while something else fills the console.
func supplies()->void:
 dock_low=0.
 if state.leader==null:return
 left_side()
 var y:=112.
 if not hero_panel_open():
  icon_btn("inventory","arm:hero",Rect2(10,y,34,34),inventory,["行囊    "+key_text("inventory"),"装备、传奇与随身物品"])
  for i in 3:item_slot(i,Rect2(47+i*36,y,34,34),false)
  y+=42.
 if ready_gifts(state.leader)>0 and state.leader.id!=0:
  chip("talents","选择天赋",Rect2(10,y,143,26),true)
  y+=32.
 if state.items.offers.size()>0:
  chip("legends","选择传奇  ×%d"%state.items.offers.size(),Rect2(10,y,143,26),true)
  y+=32.
 if not state.items.ground.is_empty():
  chip("sweep","拾取附近    "+key_text("sweep"),Rect2(10,y,143,26))
  y+=32.
 dock_low=y
 if hero_panel_open():return
 for row in [[state.haste,"嗜血",EMBER],[state.double,"双倍伤害",LIGHT]]:
  if row[0]<=state.step:continue
  tx("%s   %.1f 秒"%[row[1],(row[0]-state.step)*.05],14,y+10,14,row[2],title)
  y+=22.
 dock_low=y

# Worn gear, the bag and the belt, beside the hero's figures.
func kit_column()->void:
 tx("装备",1082,656,14,TITLE,title)
 chip("inventory","行囊   "+key_text("inventory"),Rect2(1194,645,66,22),inventory,["行囊    "+key_text("inventory"),"穿戴、锻造、传奇与交易"])
 for i in 6:kit_slot(i,Rect2(1082+(i%3)*61,673+floori(i/3.)*61,55,55))
 tx("背包",1082,804,12,DIM)
 for i in 6:kit_slot(i+6,Rect2(1112+i*25,793,22,22))
 tx("随身",1082,846,12,DIM)
 for i in 3:item_slot(i,Rect2(1112+i*46,826,40,40),false)

func kit_slot(i:int,box:Rect2)->void:
 var g=state.items.slots[i]
 var hot:=box.has_point(pointer)
 sock(box,hot)
 if g==null:
  if i<6:tx(rules.stores.titles[i],box.get_center().x,box.get_center().y,12,FAINT,body,true)
  note("inventory",box,[rules.stores.titles[i] if i<6 else "背包","打开行囊"])
  return
 glyph(g,box.grow(-1.))
 if g.level>0 and i<6:tx("+%d"%g.level,box.end.x-10,box.end.y-9,11,LIGHT,numbers,true)
 note("inventory",box,full_help(g))

func trade_text()->String:
 if state.leader==null or not state.leader.id:return "先在祭坛召唤或复活英雄"
 return "可以交易" if state.shop else "英雄需在建成的商店 %d 米内"%rules.stores.radius

func counter(x:float,y:float,width:float)->void:
 for i in 3:
  var d:Dictionary=rules.stores.items[i]
  var box:=Rect2(x+i*width,y,width-9,75)
  var can:bool=state.shop and state.gold>=d.gold
  var hot:=box.has_point(pointer)
  plate(box,hot and can,false,can)
  var a:=box.position.x
  item_badge(i,Rect2(a+10,y+11,53,53),can)
  tx(d.name,a+77,y+24,18,INK if can else DIM,title)
  tx("购买    %d 金"%d.gold,a+77,y+51,15,GOLD if state.gold>=d.gold else EMBER)
  var info:=item_description(i)
  info.append(trade_text() if not state.shop else ("金币不足" if state.gold<d.gold else "点击购买一件"))
  note("buy"+str(i) if can else "block",box,info)

func store_card()->void:
 for i in 3:
  var d:Dictionary=rules.stores.items[i]
  var can:bool=state.shop and state.gold>=d.gold
  var info:=item_description(i)
  info.append("%d 金币"%d.gold)
  info.append(trade_text() if not state.shop else ("金币不足" if state.gold<d.gold else "点击购买一件"))
  var box:=open_cell(i,"buy"+str(i),info,can)
  if i==0:tile("items-basic",4,4,7,box.grow(-1.),Color.WHITE if can else Color(.42,.42,.42))
  else:tile("relics",5,3,1+i,box.grow(-1.),Color.WHITE if can else Color(.42,.42,.42))
  price_tag(box,d.gold,0,state.gold>=d.gold)
  seal(box,"",can)
 if state.leader!=null:order_cell(3,"inventory","armor",key_text("inventory"),["打开行囊","装备、锻造与出售"])

func price_tag(box:Rect2,gold:float,wood:float,enough:bool)->void:
 grad(Rect2(box.position+Vector2(1,box.size.y-20),Vector2(box.size.x-2,19)),Color(0,0,0,0),Color(0,0,0,.92))
 var words:=("%d"%gold if gold>0 else "")+("  " if gold>0 and wood>0 else "")+("%d"%wood if wood>0 else "")
 if gold>0 and wood>0:
  tx("%d"%gold,box.position.x+16,box.end.y-8,11,LIGHT if enough else EMBER,numbers,true)
  tx("%d"%wood,box.end.x-15,box.end.y-8,11,Color("#b7d98c") if enough else EMBER,numbers,true)
 else:tx(words,box.get_center().x,box.end.y-8,11,(LIGHT if gold>0 else Color("#b7d98c")) if enough else EMBER,numbers,true)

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
