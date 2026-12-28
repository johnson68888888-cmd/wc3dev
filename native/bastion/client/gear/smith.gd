# The trays over the slot column: inscribe, promote, socket, automation, tidy-up, materials and the wish.
extends "res://gear/market.gd"
const TRAY_RIGHT=1258.8
const TRAY_LOW=634.2
var ink_at:=1
var ink_pick:=0
var hole:=0
# The chosen way to orange: an index of the piece's choices, or -1 for a sacrifice, and the piece given up.
var route:=0
var donor:=-1
# The automation's open menu, and what its switches go back to.
var menu_open:=""
var auto_mem:={}

func piece_mark(g:Dictionary)->String:
 return "%d|%d|%d|%s|%s"%[g.base,g.lv,g.q,g.leg,g.set]

func can_bench(g,mode:String)->bool:
 if g==null:return false
 if mode=="reroll":return g.aff.size()>1
 return int(g.q) in [2,3] and g.set==null and g.ink==null and g.grow==null and g.get("art")==null

func set_bench(i:int)->void:
 bench=i
 ink_at=1
 ink_pick=0
 hole=0
 route=0
 donor=-1
 if i>=0:bench_mark=piece_mark(state.items.slots[i])

func set_forge(mode:String)->void:
 var old:=bench
 set_bench(-1)
 menu_open=""
 held=-1
 if mode!="":drawer=""
 forge=mode
 if mode not in ["promote","reroll"]:return
 var pick:=-1
 if old>=0 and can_bench(state.items.slots[old],mode):pick=old
 else:
  for i in 12:
   if can_bench(state.items.slots[i],mode):
    pick=i
    break
 if pick>=0:set_bench(pick)

func set_drawer(key:String)->void:
 var opening:=drawer!=key
 if opening:set_forge("")
 drawer=key if opening else ""

func benched():
 if bench<0:return null
 var g=state.items.slots[bench]
 if g==null or piece_mark(g)!=bench_mark:
  set_bench(-1)
  return null
 return g

func workshop()->void:
 var g=benched()
 match forge:
  "autoGear":auto_tray()
  "socket":
   if g!=null:socket_tray(g)
  "promote":
   if g!=null:promote_tray(g)
   else:empty_tray("升品","请选择蓝装或紫装")
  "reroll":
   if g!=null:inscribe_tray(g)
   else:empty_tray("铭刻","请选择有副词条的装备")

# The anvil's frame with its title, material shortcuts and close button. Returns the first free line.
func anvil(title_text:String,inner:float)->float:
 var h:=inner+56.6
 var box:=Rect2(TRAY_RIGHT-330.,TRAY_LOW-h,330.,h)
 tray(box)
 var y:=box.position.y+10.8
 tx(title_text,box.position.x+10.8,y+14,12,WARM,title)
 var x:=box.end.x-10.8-24.
 var close:=Rect2(x,y+2,24,24)
 var hot:=knob("forge:",close)
 tx("×",close.get_center().x,close.get_center().y,13,WARM if hot else INK,body,true)
 rich("forge:",close,func():return {"title":"收起"})
 var ways:=[["promote","升品"],["reroll","铭刻"],["gearUp","强化"]]
 for i in 3:
  var k:=2-i
  var n:=str(int(state.items.mats[k]))
  var w:=36.+width_of(n,11)
  x-=w+5.
  var b:=Rect2(x,y,w,28)
  var id:String="forge:"+ways[i][0]
  if forge==ways[i][0]:id="block"
  hot=knob(id,b)
  mat_icon(k,Rect2(x+6,y+4,20,20))
  tx(n,x+30,y+14,11,WARM if hot else INK)
  rich(id,b,func():return {"title":rules.stores.mats[k],"lines":[ways[i][1]]})
 draw_rect(Rect2(box.position.x+10.8,y+34,box.size.x-21.6,1),GOLD)
 return y+42.

func empty_tray(title_text:String,s:String)->void:
 var y:=anvil(title_text,16.)
 tx(s,TRAY_RIGHT-319,y+7,10,INK)

func foot_rule(y:float)->void:
 draw_rect(Rect2(TRAY_RIGHT-319.2,y,308.4,1),GOLD)

func cost_mark(k:int,n:int,x:float,y:float)->void:
 mat_icon(k,Rect2(x,y-10,20,20))
 tx("×%d"%n,x+24,y,12,INK)
 rich("block",Rect2(x,y-10,48,20),stuff_tip.bind(k))

func affix_label(a:Dictionary)->String:
 return affix_text(int(a.k),a.v)

func inscribe_tray(g:Dictionary)->void:
 var ink:bool=g.ink!=null
 var at_row:int=int(g.ink[0]) if ink else ink_at
 at_row=clampi(at_row,1,g.aff.size()-1)
 var n:int=maxi(g.aff.size()-1,3 if ink else 1)
 var pair:=n*30.-3.
 var y:=anvil("铭刻",51.6+8.3+pair+8.3+(28.+8.3 if ink else 0.)+33.)
 var x:=TRAY_RIGHT-319.2
 draw_rect(Rect2(x,y,308.4,51.6),WELL)
 var name_text:="%s（%d 级）"%[label(g),g.lv]
 var w:=42.+5.+width_of(name_text,11)
 var pic:=Rect2(x+154.2-w*.5,y+5,41.6,41.6)
 glyph(g,pic,2.)
 rich("block",pic,gear_tip.bind(g))
 tx(name_text,pic.end.x+5,y+26,11,LIGHT)
 y+=59.9
 var top:float=y+(pair-((g.aff.size()-1)*30.-3.))*.5
 for i in range(1,g.aff.size()):
  ink_entry("inkrow%d"%i,g.aff[i],Rect2(x,top+(i-1)*30.,144.7,27),i==at_row,ink,["原副词条","已揭晓候选词条，请先点击「替换」或「保留」" if ink else "选择要重铸的副词条"])
 tx("→",x+154.2,y+pair*.5,12,INK,body,true)
 if ink:
  for i in 3:ink_entry("inknew%d"%i,g.offer[i],Rect2(x+163.7,y+i*30.,144.7,27),i==ink_pick,false,["候选词条","选中后点击「替换」写入装备"])
 else:cost_mark(1,rules.stores.reroll[1],x+214,y+pair*.5)
 y+=pair+8.3
 if ink:
  draw_rect(Rect2(x,y,308.4,28),WELL)
  var from:=affix_label(g.aff[at_row])
  var to:=affix_label(g.offer[ink_pick])
  var fw:=width_of(from,11)
  var total:=fw+width_of(to,11)+22.
  var fx:=x+154.2-total*.5
  tx(from,fx,y+14,11,EMBER)
  draw_rect(Rect2(fx,y+14.5,fw,1),EMBER)
  tx("→",fx+fw+5,y+14,11,LIGHT)
  tx(to,fx+fw+22,y+14,11,UP)
  y+=36.3
 foot_rule(y)
 y+=20.5
 if ink:
  tx("已支付",x,y,10,INK)
  small_knob("inkapply","替换",Rect2(x+308.4-40,y-12.5,40,25))
  small_knob("inkkeep","保留",Rect2(x+308.4-86,y-12.5,40,25))
  return
 tx("揭晓即扣费",x,y,10,INK)
 var poor:bool=state.items.mats[1]<rules.stores.reroll[1]
 var s:="材料不足" if poor else "揭晓"
 var bw:=width_of(s,11)+14.
 small_knob("inkroll",s,Rect2(x+308.4-bw,y-12.5,bw,25),false,not poor,func():return {"title":"铭刻","lines":["材料不足" if poor else "随机揭晓三条，可保留原词条。保留不退石。"]})

func ink_entry(id:String,a:Dictionary,box:Rect2,on:bool,locked:bool,words:Array)->void:
 var hot:=box.has_point(pointer) and not locked
 note("block" if locked else id,box)
 plate(box,hot,on,not locked or on)
 var tier:="T%d"%a.t if a.t>0 else ""
 var s:=affix_label(a)
 tx(fit(s,box.size.x-28.,10),box.position.x+6,box.get_center().y,11 if width_of(s,11)<box.size.x-28. else 10,LIGHT if on else (INK if not locked else BONE_DIM))
 rtx(tier,box.end.x-6,box.get_center().y,10,BONE_DIM)
 rich("block" if locked else id,box,func():return {"title":words[0],"lines":[affix_label(a),words[1]]})

func donors()->Array:
 var out:=[]
 for i in 12:
  var g=state.items.slots[i]
  if g!=null and g.leg!=null and g.q==4 and not g.keep and g.ink==null and g.grow==null:out.append(i)
 return out

func chosen_legend(g:Dictionary):
 if g.q!=3:return null
 if route>=0:return g.choices[mini(route,g.choices.size()-1)] if not g.choices.is_empty() else null
 return state.items.slots[donor].leg if donor in donors() else null

func sockets_of(g:Dictionary,q:int)->int:
 return (1 if q==4 else 0)+(1 if q>=3 and int(g.slot) in [0,3] else 0)

func promoted_tip(g:Dictionary)->Dictionary:
 var d:Dictionary=rules.stores
 var q:=int(g.q)+1
 var leg=chosen_legend(g)
 var rows:=[["品质","%s → %s"%[d.quality[g.q].grade,d.quality[q].grade],1]]
 var pool:Array=d.kinds[Ids.hero_index(state.leader.k)].pools[g.slot]
 if pool.any(func(k):return not g.aff.any(func(a):return a.k==k)):rows.append(["副词条","%d → %d"%[g.aff.size()-1,g.aff.size()],1])
 var best:=1
 while best<d.tiers.size() and g.lv<d.tiers[best-1].lv:best+=1
 var tier:=maxi(int(d.quality[q].tier),best)
 if g.aff.any(func(a):return a.t>tier):rows.append(["词条档位","至少 T%d"%tier,1])
 if d.upgrade.caps[q]>d.upgrade.caps[g.q]:rows.append(["强化上限","+%d → +%d"%[d.upgrade.caps[g.q],d.upgrade.caps[q]],1])
 if sockets_of(g,q)>sockets_of(g,int(g.q)):rows.append(["宝石孔","%d → %d"%[sockets_of(g,int(g.q)),sockets_of(g,q)],1])
 return {"title":d.legends[leg].name if leg!=null else d.quality[q].grade+d.bases[g.base].name,"color":QUALITY[q],"rows":rows}

func promote_tray(g:Dictionary)->void:
 var orange:bool=g.q==3
 var leg=chosen_legend(g)
 var give:=orange and route<0
 var list:=donors()
 var about:=legend_text(leg) if leg!=null else ("选择传奇效果" if orange else "保留强化与词条")
 var words:=fold(about,172.,10)
 var flow:=maxf(51.6,words.size()*15.+10.)
 var rows:=ceili(list.size()/8.)
 var mid:=0.
 if orange:mid=(rows*36.+(5. if rows else 0.)+25. if give else 65.)+8.3
 var y:=anvil("升品",flow+8.3+mid+33.)
 var x:=TRAY_RIGHT-319.2
 draw_rect(Rect2(x,y,308.4,flow),WELL)
 var text_w:=0.
 for s in words:text_w=maxf(text_w,width_of(s,10))
 var cx:=x+154.2-(41.6*2.+22.+5.+text_w)*.5
 var cy:=y+flow*.5
 var a:=Rect2(cx,cy-20.8,41.6,41.6)
 var b:=Rect2(cx+63.6,cy-20.8,41.6,41.6)
 glyph(g,a,2.)
 tx("→",cx+52.6,cy,12,LIGHT,body,true)
 if leg!=null:legendary(leg,b)
 else:base_icon(int(g.base),b)
 rim(b,QUALITY[int(g.q)+1],2.)
 for box in [a,b]:
  if g.level>0:outlined_level(int(g.level),box)
 rich("block",a,gear_tip.bind(g))
 rich("block",b,promoted_tip.bind(g))
 for i in words.size():tx(words[i],b.end.x+5,cy-(words.size()-1)*7.5+i*15.,10,INK)
 y+=flow+8.3
 if orange and give:
  for i in list.size():
   var box:=Rect2(x+(i%8)*38.9,y+floori(i/8.)*36.,35.6,32.7)
   var other:Dictionary=state.items.slots[list[i]]
   note("donor%d"%list[i],box)
   plate(box,box.has_point(pointer),donor==list[i])
   glyph(other,Rect2(box.get_center()-Vector2(13.3,13.3),Vector2(26.6,26.6)),1.)
   rich("donor%d"%list[i],box,func():return {"title":label(other)+"（%d 级）"%other.lv,"color":QUALITY[4],"lines":[legend_text(other.leg)]})
  y+=rows*36.+(5. if rows else 0.)
  if leg!=null:tx("永久消耗 · %s（%d 级）"%[label(state.items.slots[donor]),state.items.slots[donor].lv],x,y+12.5,11,EMBER)
  else:tx("无可用祭品" if list.is_empty() else "选择祭品",x,y+12.5,11,INK)
  small_knob("route0","返回",Rect2(x+308.4-40,y,40,25))
  y+=33.3
 elif orange:
  var n:int=g.choices.size()+1
  var w:=(308.4-5.*(n-1))/n
  for i in n:
   var box:=Rect2(x+i*(w+5.),y,w,65)
   var last:=i==n-1
   var id:="route%d"%i if not last else "route-1"
   note(id,box)
   var on:=route==i and not last
   plate(box,box.has_point(pointer),on)
   var pic:=Rect2(box.get_center().x-19,y+5,38,38)
   if last:mat_icon(2,pic)
   else:legend_icon(g.choices[i],pic)
   tx(fit("献祭" if last else rules.stores.legends[g.choices[i]].name,w-4.,10),box.get_center().x,y+54,10,LIGHT if on else (INK if last or box.has_point(pointer) else BONE_DIM),body,true)
   if last:rich(id,box,func():return {"title":"献祭刻印","lines":["消耗一件未锁定的橙装，转移其传奇效果，退还宝石"]})
   else:
    var k:int=g.choices[i]
    rich(id,box,func():return {"title":rules.stores.legends[k].name,"color":QUALITY[4],"lines":[legend_text(k)]})
  y+=73.3
 foot_rule(y)
 y+=20.5
 var cost:int=rules.stores.promote[g.q]
 cost_mark(2,cost,x,y)
 var lack:bool=state.items.mats[2]<cost
 var want:=orange and leg==null
 var s:="升品石不足" if lack else ("确认献祭" if give else "确认升品")
 var about_btn:="需要 %d 颗升品石，当前仅有 %d 颗"%[cost,state.items.mats[2]] if lack else (("请先选择一件未锁定的橙装作为祭品" if give else "请先选择一项传奇效果") if want else ("消耗选中的橙装祭品转移传奇效果并升品" if give else "消耗 %d 颗升品石提升装备品质"%cost))
 var bw:=width_of(s,11)+14.
 small_knob("rise",s,Rect2(x+308.4-bw,y-12.5,bw,25),false,not lack and not want,func():return {"title":"确认献祭" if give else "确认升品","lines":[about_btn]})

func outlined_level(n:int,box:Rect2)->void:
 var s:="+%d"%n
 var x:=box.end.x-3-width_of(s,9,numbers)
 draw_string_outline(numbers,Vector2(x,box.end.y-3),s,HORIZONTAL_ALIGNMENT_LEFT,-1,9,3,Color.BLACK)
 draw_string(numbers,Vector2(x,box.end.y-3),s,HORIZONTAL_ALIGNMENT_LEFT,-1,9,INK)

func socket_tray(g:Dictionary)->void:
 var count:int=g.holes.size()
 hole=clampi(hole,0,maxi(0,count-1))
 var now=g.holes[hole] if count>0 else null
 var stock:=[]
 for j in range(3,12):
  if state.items.mats[j]>0:stock.append(j)
 var h:=23.4+18.
 if count>0:
  h+=5.8+25.+5.8+15.+stock.size()*33.8
  if now!=null:h+=33.8
 var box:=Rect2(TRAY_RIGHT-266.7,TRAY_LOW-h,266.7,h)
 tray(box)
 var x:=box.position.x+11.7
 var w:=box.size.x-23.4
 var y:=box.position.y+11.7
 tx("镶嵌 · "+("选择宝石孔" if count>0 else "此装备没有孔"),x,y+9,12,WARM,title)
 small_knob("benchoff","收起",Rect2(box.end.x-7.5-32,box.position.y+7.5,32,21))
 if count==0:return
 y+=23.8
 var bx:=x
 for i in count:
  var s:="%d · %s"%[i+1,"空孔" if g.holes[i]==null else rules.stores.mats[g.holes[i]]]
  var bw:=width_of(s,10)+10.
  small_knob("hole%d"%i,s,Rect2(bx,y,bw,25),i==hole)
  bx+=bw+3.5
 y+=30.8
 if now!=null:
  small_knob("eject","免费取下 · "+jewel_text(g,int(now)),Rect2(x,y,w,28))
  y+=33.8
 tx("库存 · 点击镶嵌，替换时退回原宝石" if not stock.is_empty() else "库存没有宝石",x,y+7,10,INK)
 y+=20.8
 for j in stock:
  var same:bool=now!=null and int(now)==j
  var b:=Rect2(x,y,w,28)
  var id:="gem%d"%j if not same else "block"
  var hot:=knob(id,b,false,not same)
  mat_icon(j,Rect2(x+6,y+5,18.3,18.3))
  tx("%s ×%d"%[jewel_text(g,j),state.items.mats[j]],x+30,y+14,11,Color(WARM if hot else INK,.55 if same else 1.))
  rich(id,b,func():return {"title":rules.stores.mats[j],"lines":["当前宝石孔已镶嵌此宝石" if same else jewel_text(g,j)+" · 点击镶嵌（替换免费退回原宝石）"]})
  y+=33.8

func routine()->Dictionary:
 var o:Dictionary=state.items.routine
 var d:Dictionary=rules.stores.auto
 if auto_mem.is_empty():auto_mem={"radius":d.radii[0],"q":1,"cap":d.caps[2]}
 if o.radius>0:auto_mem.radius=o.radius
 if state.items.auto!=null:auto_mem.q=int(state.items.auto)
 if o.cap>0:auto_mem.cap=int(o.cap)
 return o

func auto_choices(key:String)->Array:
 var d:Dictionary=rules.stores.auto
 match key:
  "radius":return d.radii.map(func(v):return [v,"%d 米"%v])
  "q":return range(int(rules.stores.loot.autoMax)+1).map(func(v):return [v,"≤ "+rules.stores.quality[v].name])
  "cap":return d.caps.map(func(v):return [v,"上限 +%d"%v])
  "priority":return range(d.priorities.size()).map(func(v):return [v,d.priorities[v]])
 return d.reserves.map(func(v):return [v,"保留 %d"%v])

func auto_value(key:String):
 var o:=routine()
 return o[key] if key in ["priority","reserve"] else auto_mem[key]

func auto_tray()->void:
 var o:=routine()
 var y:=anvil("自动设置",4.*31.+33.-4.)
 var x:=TRAY_RIGHT-319.2
 var pick:bool=o.radius>0
 var melt:bool=state.items.auto!=null
 var up:bool=o.cap>0
 var popup:=[]
 switch_row("pick","自动拾取","只捡身边掉落，不追赶，不捡主动丢下的装备。",pick,x,y)
 popup.append(menu_box("radius","拾取距离",pick,x+308.4,y))
 y+=31.
 switch_row("melt","拾取即分解","手动和自动拾取均生效。",melt,x,y)
 popup.append(menu_box("q","分解品质",melt,x+308.4,y))
 y+=31.
 switch_row("up","自动强化","只强化穿戴部位，达到品质上限或精铁保留量即停。",up,x,y)
 popup.append(menu_box("cap","强化上限",up,x+308.4,y))
 y+=31.
 popup.append(menu_box("priority","强化顺序",up,x+74.,y))
 mat_icon(0,Rect2(x+144,y+2,20,20))
 rich("block",Rect2(x+144,y+2,20,20),stuff_tip.bind(0))
 popup.append(menu_box("reserve","精铁保留",up,x+308.4,y))
 y+=31.
 foot_rule(y)
 y+=18.
 tx("可用精铁 %d"%maxi(0,int(state.items.mats[0]-o.reserve)) if up else "自动强化关闭",x,y,10,INK)
 rtx("即时生效",x+308.4,y,10,INK)
 for p in popup:
  if not p.is_empty():menu_list(p[0],p[1])

func switch_row(id:String,s:String,about:String,on:bool,x:float,y:float)->void:
 var box:=Rect2(x,y+5.5,13.3,13.3)
 var area:=Rect2(x,y,22.+width_of(s,12),24)
 draw_rect(box,WARM if on else WELL)
 rim(box,WARM if on or area.has_point(pointer) else GOLD)
 if on:draw_polyline(PackedVector2Array([box.position+Vector2(3,6.8),box.position+Vector2(5.7,9.6),box.position+Vector2(10.4,3.6)]),Color("#1b1209"),2.,true)
 tx(s,x+19,y+12,12,INK)
 rich("auto:"+id,area,func():return {"title":s,"lines":[about]})

func menu_box(key:String,name_text:String,on:bool,right_x:float,y:float)->Array:
 var list:=auto_choices(key)
 var w:=0.
 for row in list:w=maxf(w,width_of(row[1],11))
 w+=30.
 var box:=Rect2(right_x-w,y,w,24)
 var id:="menu:"+key if on else "block"
 note(id,box)
 var dim:=1. if on else .5
 draw_rect(box,WELL)
 rim(box,WARM if on and (box.has_point(pointer) or menu_open==key) else Color(GOLD,dim))
 var now=auto_value(key)
 for row in list:
  if row[0]==now:tx(row[1],box.position.x+7,y+12,11,Color(INK,dim))
 var c:=Vector2(box.end.x-10,y+12)
 draw_polyline(PackedVector2Array([c+Vector2(-3.5,-1.8),c+Vector2(0,1.8),c+Vector2(3.5,-1.8)]),Color(INK,dim),1.4,true)
 rich(id,box,func():return {"title":name_text,"lines":["修改后立即生效" if on else "开启左侧开关后可调整"]})
 if menu_open==key and on:return [key,box]
 return []

func menu_list(key:String,over:Rect2)->void:
 var list:=auto_choices(key)
 var box:=Rect2(over.position.x,over.end.y,over.size.x,list.size()*21.+2.)
 note("block",box)
 draw_rect(box,Color("#0f0c09"))
 rim(box,WARM)
 for i in list.size():
  var row:=Rect2(box.position.x+1,box.position.y+1+i*21.,box.size.x-2,21)
  var hot:=row.has_point(pointer)
  note("choose:%s:%d"%[key,i],row)
  if hot or list[i][0]==auto_value(key):draw_rect(row,Color(GOLD,.4 if hot else .2))
  tx(list[i][1],row.position.x+6,row.get_center().y,11,LIGHT if hot else INK)

func spares()->Array:
 var out:=[]
 for i in range(6,12):
  var g=state.items.slots[i]
  if g!=null and g.q<=2 and g.gain<=0 and not g.keep and g.set==null and g.grow==null and g.ink==null and not g.holes.any(func(v):return v!=null):out.append(i)
 return out

# The worn place where the iron in stock buys the most levels that count.
func advice()->int:
 var d:Dictionary=rules.stores.upgrade
 var best:=-1
 var most:=0
 for i in 6:
  var g=state.items.slots[i]
  var n:int=state.items.levels[i]
  if g==null or n>=d.max or state.items.mats[0]<d.cost[n][0]:continue
  var from:=n
  var iron:float=state.items.mats[0]
  while n<d.caps[g.q] and iron>=d.cost[n][0]:
   iron-=d.cost[n][0]
   n+=1
  if n-from>most:
   most=n-from
   best=i
 return best

func ready_row()->void:
 var box:=Rect2(TRAY_RIGHT-433.3,TRAY_LOW-59.,433.3,59)
 tray(box)
 tx("整备",box.position.x+8.3,box.get_center().y,12,WARM,title)
 var list:=spares()
 var up:=advice()
 var x:=box.position.x+42.
 var w:=(box.end.x-8.3-x-10.)/3.
 var part:String=rules.stores.titles[up] if up>=0 else ""
 var price:int=rules.stores.upgrade.cost[state.items.levels[up]][0] if up>=0 else 0
 var rows:=[["tidy","分解多余","%d 件无提升蓝装及以下"%list.size(),"仅分解 %d 件无战力提升的蓝装及以下装备（保护锁定、铭刻中与带宝石的装备）"%list.size() if not list.is_empty() else "背包里没有无提升的多余蓝装及以下装备",not list.is_empty()],
  ["advice","强化建议","%s +1 · %d 精铁"%[part,price] if up>=0 else "暂无可强化部位","将%s强化 +1，消耗 %d 精铁"%[part,price] if up>=0 else "精铁不足或所有穿戴部位均已满级",up>=0],
  ["sortGain","按提升排序","高 → 低","按相对当前穿戴的战力提升从高到低整理背包",true]]
 for i in 3:
  var r:Array=rows[i]
  var b:=Rect2(x+i*(w+5.),box.position.y+8.3,w,42.4)
  var hot:=knob(r[0],b,false,r[4])
  tx(r[1],b.position.x+7.5,b.position.y+14,12,Color(WARM if hot else INK,1. if r[4] else .62))
  tx(fit(r[2],w-10.,10),b.position.x+7.5,b.position.y+31,10,Color(BONE_DIM,1. if r[4] else .62))
  rich(r[0] if r[4] else "block",b,func():return {"title":r[1],"lines":[r[3]]})

func material_shelf()->void:
 var h:=8.3*2.+21.+4.*(36.+4.2)
 var box:=Rect2(TRAY_RIGHT-293.3,TRAY_LOW-h,293.3,h)
 frame(box)
 note("block",box)
 tx("锻造材料",box.position.x+8.3,box.position.y+16,12,WARM,title)
 var w:=(293.3-16.6-8.4)/3.
 for k in 12:
  var b:=Rect2(box.position.x+8.3+(k%3)*(w+4.2),box.position.y+29.3+floori(k/3.)*40.2,w,36)
  draw_rect(b,Color(1,.914,.714,.04))
  rim(b,WARM if b.has_point(pointer) else GOLD)
  mat_icon(k,Rect2(b.position+Vector2(3.3,3.8),Vector2(28.3,28.3)))
  tx(rules.stores.mats[k],b.position.x+37.5,b.position.y+11.5,9,INK)
  tx(str(int(state.items.mats[k])),b.position.x+37.5,b.position.y+25,11,WARM)
  rich("block",b,stuff_tip.bind(k))

func wish_panel()->void:
 var group:Array=rules.stores.kinds[Ids.hero_index(state.leader.k)].special
 var w:=533.3
 var cw:=(w-23.4-5.8)*.5
 var rows:=[]
 for i in range(0,group.size(),2):rows.append(maxf(option_height(group[i],cw),option_height(group[i+1],cw) if i+1<group.size() else 0.))
 var h:=23.4+21.+18.+28.+5.8
 for v in rows:h+=v+5.8
 var box:=Rect2(TRAY_RIGHT-w,TRAY_LOW-h,w,h)
 tray(box)
 var x:=box.position.x+11.7
 var y:=box.position.y+11.7
 tx("本命心愿 · 橙装权重 ×3",x,y+8,12,WARM,title)
 tx("选择一件，首领奖励必入选。再点取消。",x,y+27,10,INK)
 y+=41.
 for i in group.size():
  var on:bool=state.items.wish!=null and int(state.items.wish)==int(group[i])
  legend_option("wish%d"%group[i],group[i],Rect2(x+(i%2)*(cw+5.8),y,cw,rows[i/2]),on)
  if i%2==1 or i==group.size()-1:y+=rows[i/2]+5.8
 small_knob("drawer:","收起",Rect2(x,y,w-23.4,28))
