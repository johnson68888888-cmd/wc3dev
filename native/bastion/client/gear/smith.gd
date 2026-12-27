# Read forge costs from the same data as the transaction. A paid reroll can be resumed after a load.
extends "res://gear/market.gd"
var smith_page:=0

func price_line(d:Dictionary,g:Dictionary)->void:
 var rank:int=state.items.levels[g.slot]
 tx("部位强化",266,252,19,TITLE,title)
 tx(d.titles[g.slot]+"    +%d"%rank,413,252,19,LIGHT,numbers)
 for i in int(d.upgrade.max):
  draw_rect(Rect2(266+i*54,282,47,11),GOLD if i<rank else LINE.darkened(.48))
 var price:int=d.upgrade.cost[rank][0] if rank<d.upgrade.max else 0
 btn("enhance","强化   %d 精铁"%price if price else "已满级",Rect2(587,228,207,40),
  price>0,upgrade_help(g),false,price>0 and price<=state.items.mats[0])
 tx("当前品质生效上限 +%d   ·   换装保留部位等级"%d.upgrade.caps[g.q],266,320,15,DIM)
 for i in g.aff.size():
  var a:Dictionary=g.aff[i]
  var x:=266+int(i%2)*269
  var y:=362+floori(i/2.)*35
  tx("T%d"%a.t,x,y,14,DIM)
  tx(trait_text(a,g),x+34,y,15,INK)
 if g.skill!=null:tx(power_text(g.skill),266,481,16,BLUE)
 if g.leg!=null:tx(story(g.leg),266,519,16,GOLD)
 elif g.set!=null:tx(d.sets[g.set[0]].name+"    "+SET_BONUS[g.set[0]][1],266,517,15,JADE)

func upgrade_help(g:Dictionary)->Array:
 return ["强化"+rules.stores.titles[g.slot],"强化永久保留在此部位，低品质装备受到生效上限限制。","+4 主词缀增强    +7 宝石增强    +10 词缀升阶"]

func inscriptions(d:Dictionary,g:Dictionary)->void:
 tx("重铸副词缀",266,253,19,TITLE,title)
 if g.ink==null:
  tx("每次消耗 %d 铭刻石，生成三个候选。主词缀固定。"%d.reroll[1],267,288,15,DIM)
  for j in range(1,g.aff.size()):
   var a:Dictionary=g.aff[j]
   var x:=266+((j-1)%2)*267
   var y:=313+floori((j-1)/2.)*78
   btn("etch"+str(j),trait_text(a,g),Rect2(x,y,254,62),false,["重铸","消耗 %d 铭刻石"%d.reroll[1]],false,state.items.mats[1]>=d.reroll[1])
  if g.aff.size()<2:tx("此装备没有副词缀",268,365,16,DIM)
 else:
  tx("现有    "+trait_text(g.aff[g.ink[0]],g),266,294,17,LIGHT)
  for i in 3:
   var a:Dictionary=g.ink[1][i]
   btn("rerolled"+str(i),"T%d    "%a.t+trait_text(a,g),Rect2(266,331+i*60,332,47))
  btn("original","保留原词缀",Rect2(622,331,172,47))

func gems(d:Dictionary,g:Dictionary)->void:
 tx("镶嵌宝石",266,252,19,TITLE,title)
 if g.holes.is_empty():
  tx("武器和护甲从紫色起拥有宝石孔，其他部位需要橙色。",266,300,15,DIM)
  return
 if socket>=g.holes.size():socket=0
 for i in g.holes.size():
  var j=g.holes[i]
  btn("hole"+str(i),"空槽" if j==null else d.mats[j],Rect2(394+i*131,232,119,36),socket==i)
 btn("eject","取下",Rect2(696,231,98,36),false,[],false,g.holes[socket]!=null)
 for i in 9:
  var j:=i+3
  var x:=266+(i%3)*180
  var color:=floori(i/3.)
  var y:=289+color*79
  var stock:int=state.items.mats[j]
  var idx:=i%3
  var bonus:String=["力量","敏捷","智力"][color]+" +"+String.num(d.gems.armor[idx]*g.gems,2)
  if g.slot==0:
   var amount:float=d.gems.weapon[color][idx]*g.gems
   bonus=["技能强化","技能强化","大招冷却"][color]+(" -" if color==2 else " +")+String.num(amount*100.,1)+"%"
  elif g.slot==5:
   var amount:float=d.gems.trinket[color][idx]*g.gems
   bonus=["生命","攻速","暴击"][color]+" +"+String.num(amount if not color else amount*100.,1)+("" if not color else "%")
  var box:=Rect2(x,y,168,69)
  draw_rect(box,WELL.lightened(.08) if box.has_point(pointer) else WELL)
  draw_rect(box,GOLD if stock else LINE,false,1.)
  tx("%s    ×%d"%[d.mats[j],stock],x+12,y+19,16,[EMBER,JADE,BLUE][color])
  tx(bonus,x+12,y+47,14,INK if stock else DIM)
  note("gem"+str(j) if stock else "block",box,[d.mats[j],bonus,"每 %d 颗自动合成更高一级"%d.combine])

func upgrade_quality(d:Dictionary,g:Dictionary)->void:
 tx("装备升品",266,253,19,TITLE,title)
 if int(g.q) not in [2,3] or g.set!=null or g.grow!=null or g.ink!=null:
  tx("普通蓝装和紫装可升品，重铸中的装备需先决定词缀。",266,298,15,DIM)
  return
 var cost:int=d.promote[g.q]
 tx("消耗 %d 升品石，保留原词缀并新增副词缀。"%cost,266,293,15,DIM)
 if g.q==2:
  btn("refine","升至紫色",Rect2(266,330,194,50),true,[],false,cost<=state.items.mats[2])
  return
 for i in g.choices.size():
  var k:int=g.choices[i]
  var box:=Rect2(266+i*180,320,166,139)
  var active:bool=state.items.mats[2]>=cost
  draw_rect(box,WELL.lightened(.08) if box.has_point(pointer) and active else WELL)
  draw_rect(box,GOLD if active else LINE,false,1.)
  var x:=box.get_center().x
  legendary(k,Rect2(x-36,334,72,72))
  tx(d.legends[k].name,x,432,17,QUALITY[4],title,true)
  note("infuse"+str(k) if active else "block",box,[d.legends[k].name,story(k),"点击两次确认升品" if active else "升品石不足"])
  if pending=="infuse"+str(k):tx("再次点击确认",x,482,15,EMBER,body,true)
 var offers:=[]
 for j in 12:
  var item=state.items.slots[j]
  if item!=null and item.leg!=null and not item.keep and item.ink==null:offers.append(j)
 if not offers.is_empty():
  tx("献祭传奇",266,519,15,DIM)
  for i in mini(offers.size(),11):
   var j:int=offers[i]
   var item:Dictionary=state.items.slots[j]
   var b:=Rect2(339+i*41,500,37,37)
   legendary(item.leg,b)
   note("offer"+str(j),b,[label(item),"消耗此件并继承传奇效果，宝石返还。","再次点击确认" if pending=="offer"+str(j) else "需要二次确认"])
   if pending=="offer"+str(j):draw_rect(b,EMBER,false,3.)

func smith_panel(g:Dictionary)->void:
 var d:Dictionary=rules.stores
 var box:=Rect2(236,91,588,579)
 frame(box)
 note("block",box)
 glyph(g,Rect2(258,107,57,57))
 tx(label(g)+"   Lv. %d"%g.lv,334,120,19,grade(g),title)
 tx("精铁  %d      铭刻石  %d      升品石  %d"%state.items.mats.slice(0,3),335,149,15,INK)
 btn("smith","收起",Rect2(712,113,84,33))
 for j in 4:btn("craft"+str(j),["强化","重铸","宝石","升品"][j],Rect2(263+j*136,180,126,36),smith_page==j)
 match smith_page:
  0:price_line(d,g)
  1:inscriptions(d,g)
  2:gems(d,g)
  3:upgrade_quality(d,g)
 line(263,554,535)
 for j in 4:
  var token:String=["lockGear","discard","melt","trade"][j]
  var name_text:String=["解锁" if g.keep else "锁定","放下","分解","卖 %d 金"%g.price][j]
  var enabled:bool=j<2 or (not g.keep and (j!=3 or state.shop))
  var info:Array=[name_text,trade_text()] if j==3 else []
  if j==2:info=["分解装备","获得 %d 精铁，%d 铭刻石，%d 升品石"%d.salvage[g.q].slice(0,3),"镶嵌的宝石返还"]
  btn(token,"再次确认" if pending==token else name_text,Rect2(263+j*136,570,126,42),pending==token,info,false,enabled)
 tx("右键另一件装备切换。分解、出售和放下需再次确认。",263,636,15,DIM)
