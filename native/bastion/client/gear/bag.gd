# The right panel always preserves the slot coordinates. A second panel opens for detailed forging.
extends "res://gear/smith.gd"

func shelf(i:int,box:Rect2)->void:
 var g=state.items.slots[i]
 var hot:=box.has_point(pointer)
 var line_color:Color=LIGHT if hot or i==smith or i==carry_from else LINE
 var hint:=[rules.stores.titles[i] if i<6 else "背包","右键打开锻造，Shift 加左键交换位置"]
 var mid:=box.get_center()
 draw_rect(box,WELL.lightened(.056) if hot else WELL)
 if g!=null:
  glyph(g,box.grow(-4))
  hint=full_help(g)
  hint.append("左键卸下    右键锻造" if i<6 else "左键穿戴    右键锻造")
  if g.keep:
   draw_rect(Rect2(box.position,Vector2(23,23)),CRIMSON)
   tx("锁",box.position.x+11,box.position.y+11,14,INK,body,true)
  if g.level>0:
   draw_rect(Rect2(box.end-Vector2(33,20),Vector2(33,20)),Color("#130d05ea"))
   tx("+%d"%g.level,box.end.x-17,box.end.y-12,15,GOLD,numbers,true)
  if g.ink!=null:jewel(box.end.x-7,box.position.y+7,6.,BLUE)
  if not g.holes.is_empty():
   for j in g.holes.size():
    var gem=g.holes[j]
    var color:Color=LINE if gem==null else [EMBER,JADE,BLUE][floori(gem/3.)-1]
    jewel(box.position.x+11+12*j,box.end.y-12,5.,color)
 else:
  tx(rules.stores.titles[i] if i<6 else "—",mid.x,mid.y,16,DIM,body,true)
 draw_rect(box,line_color,false,2. if i==smith or i==carry_from else 1.)
 if i<6:
  var rank:int=state.items.levels[i]
  tx(rules.stores.titles[i]+(" +%d"%rank if rank>0 else ""),mid.x,box.position.y-14,14,GOLD if rank else DIM,body,true)
 note("wear"+str(i),box,hint)

func inventory_page()->void:
 tx("已穿戴",878,226,18,TITLE,title)
 tx("背包",878,308,18,TITLE,title)
 for j in 6:
  var x:=973+j*94
  shelf(j,Rect2(x,194,67,67))
  shelf(j+6,Rect2(x,275,67,67))
 var prompt:="左键穿脱    右键锻造    Shift 加左键移动" if carry_from<0 else "点击目标栏位完成交换，右键取消"
 tx(prompt,876,362,14,DIM)
 btn("bagSort","整理",Rect2(1441,350,73,26))
 supplies_page()

func legend_page()->void:
 var d:Dictionary=rules.stores
 var list:Array=state.items.offers
 tx("传奇祈愿",878,198,20,TITLE,title)
 tx("许愿会提高专属传奇的掉落权重。再次点击取消。",1001,199,15,DIM)
 var group:Array=d.kinds[Ids.hero_index(state.leader.k)].special
 for i in 4:
  var key:int=group[i]
  var box:=Rect2(880+i*165,224,150,80)
  var active:bool=state.items.wish==key
  draw_rect(box,Color("#362715") if active else WELL)
  draw_rect(box,GOLD if active or box.has_point(pointer) else LINE,false,1.)
  legendary(key,Rect2(box.position+Vector2(9,13),Vector2(52,52)))
  tx(d.legends[key].name,box.position.x+68,251,14,INK)
  tx("已许愿" if active else "许愿",box.position.x+68,277,14,GOLD if active else DIM)
  note("wish"+str(key),box,[d.legends[key].name,story(key)])
 line(877,332,660)
 tx("传奇选择    × %d"%list.size(),879,364,19,TITLE,title)
 if list.is_empty():
  tx("部分强敌掉落传奇时，可在此三选一。",1206,471,20,DIM,title,true)
  return
 var offer:Dictionary=list.front()
 tx("选择后掉在原处，英雄可前往拾取",1083,362,15,DIM)
 for j in 3:
  var key:int=offer.keys[j]
  var x:=879+j*222
  var box:=Rect2(x,397,207,224)
  var hot:=box.has_point(pointer)
  draw_rect(box,WELL.lightened(.05) if hot else WELL)
  draw_rect(box,LIGHT if hot else LINE,false,1.)
  legendary(key,Rect2(x+68,411,71,71))
  tx(d.legends[key].name,x+103,506,20,QUALITY[4],title,true)
  var words:=split_words(story(key),176.)
  for n in words.size():tx(words[n],x+103,537+n*19,14,INK,body,true)
  btn("claim"+str(key),"选择   Lv. %d"%offer.lv,Rect2(x+19,575,169,33),hot)
  note("claim"+str(key),box)

func salvage_page()->void:
 var d:Dictionary=rules.stores
 tx("地面装备",878,200,20,TITLE,title)
 tx("只显示并批量拾取该品质及以上的装备",1002,200,15,DIM)
 for j in 5:
  btn("minimum"+str(j),d.quality[j].name,Rect2(879+134*j,230,118,42),minimum==j)
 var count:=0
 for g in state.items.ground:
  if g.q<=d.loot.reclaimQ and g.until<=state.step and not g.keep:count+=1
 btn("sweep","拾取附近   I",Rect2(879,290,174,36))
 btn("reclaim","白昼回收   %d / %d"%[count,d.loot.reclaimMin],Rect2(1070,290,190,36),false,
  ["回收","白天达到数量后，可分解所有未受保护的低品质遗落装备"],false,not state.night and count>=d.loot.reclaimMin)
 btn("clearBag","分解背包蓝装及以下" if pending!="clearBag" else "确认分解",Rect2(1282,290,249,36),pending=="clearBag")
 line(877,354,660)
 tx("拾取时自动分解",877,386,19,TITLE,title)
 for i in 4:
  btn("autoMelt"+str(i),"关闭" if i==0 else d.quality[i-1].short+"及以下",Rect2(879+i*166,423,153,41),
   state.items.auto==null if not i else state.items.auto==i-1)
 tx("锁定、套装、传奇、成长装备和待重铸装备都将保留。",879,493,15,DIM)
 line(877,525,660)
 tx("锻造材料",879,558,18,TITLE,title)
 for j in 3:
  tx("%s   %d"%[d.mats[j],state.items.mats[j]],882+213*j,606,18,GOLD)

func bag_panel()->void:
 if state.leader==null or not inventory:return
 var box:=Rect2(849,91,717,579)
 frame(box)
 note("block",box)
 tx("英雄行囊",880,127,25,TITLE,title)
 for i in 3:btn("bagPage"+str(i),["装备","传奇","回收"][i],Rect2(1020+i*77,110,70,34),bag_page==i)
 if state.trial and not state.items.practice:
  btn("sample","领取演练装备",Rect2(1275,110,150,34),true,["演练物资","首次领取后，按 I 拾取。仅在本次英雄演练有效。"])
 elif bag_page==0:btn("smith","锻造",Rect2(1310,110,116,34),smith>=0)
 btn("inventory","关闭   V",Rect2(1451,111,87,32))
 line(877,161,660)
 match bag_page:
  1:legend_page()
  2:salvage_page()
  _:
   inventory_page()
   if smith>=0 and state.items.slots[smith]!=null:smith_panel(state.items.slots[smith])
