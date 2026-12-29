# Forge selection, item costs and inscription choices.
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
 rich("forge:",close,func():return {"title":tr("收起")})
 var ways:=[["promote",tr("升品")],["reroll",tr("铭刻")],["gearUp",tr("强化")]]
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
 var y:=anvil(tr("铭刻"),51.6+8.3+pair+8.3+(28.+8.3 if ink else 0.)+33.)
 var x:=TRAY_RIGHT-319.2
 draw_rect(Rect2(x,y,308.4,51.6),WELL)
 var name_text:=tr("{0}（{1} 级）").format([label(g),int(g.lv)])
 var w:=42.+5.+width_of(name_text,11)
 var pic:=Rect2(x+154.2-w*.5,y+5,41.6,41.6)
 glyph(g,pic,2.)
 rich("block",pic,gear_tip.bind(g))
 tx(name_text,pic.end.x+5,y+26,11,LIGHT)
 y+=59.9
 var top:float=y+(pair-((g.aff.size()-1)*30.-3.))*.5
 for i in range(1,g.aff.size()):
  ink_entry("inkrow%d"%i,g.aff[i],Rect2(x,top+(i-1)*30.,144.7,27),i==at_row,ink,
   [tr("原副词条"),tr("已揭晓候选词条，请先点击「替换」或「保留」") if ink else tr("选择要重铸的副词条")])
 tx("→",x+154.2,y+pair*.5,12,INK,body,true)
 if ink:
  for i in 3:ink_entry("inknew%d"%i,g.offer[i],Rect2(x+163.7,y+i*30.,144.7,27),i==ink_pick,false,
   [tr("候选词条"),tr("选中后点击「替换」写入装备")])
 else:cost_mark(1,rules.stores.reroll[1],x+214,y+pair*.5)
 y+=pair+8.3
 if ink:
  ink_comparison(g,at_row,x,y)
  y+=36.3
 foot_rule(y)
 y+=20.5
 if ink:
  tx(tr("已支付"),x,y,10,INK)
  small_knob("inkapply",tr("替换"),Rect2(x+308.4-40,y-12.5,40,25))
  small_knob("inkkeep",tr("保留"),Rect2(x+308.4-86,y-12.5,40,25))
  return
 tx(tr("揭晓即扣费"),x,y,10,INK)
 var poor:bool=state.items.mats[1]<rules.stores.reroll[1]
 var s:=tr("材料不足") if poor else tr("揭晓")
 var bw:=width_of(s,11)+14.
 small_knob("inkroll",s,Rect2(x+308.4-bw,y-12.5,bw,25),false,not poor,func():return {"title":tr("铭刻"), \
  "lines":[tr("材料不足") if poor else tr("随机揭晓三条，可保留原词条。保留不退石。")]})

func ink_comparison(g:Dictionary,at_row:int,x:float,y:float)->void:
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

func ink_entry(id:String,a:Dictionary,box:Rect2,on:bool,locked:bool,words:Array)->void:
 var hot:=box.has_point(pointer) and not locked
 note("block" if locked else id,box)
 plate(box,hot,on,not locked or on)
 var tier:="T%d"%a.t if a.t>0 else ""
 var s:=affix_label(a)
 tx(fit(s,box.size.x-28.,10),box.position.x+6,box.get_center().y,11 if width_of(s,11)<box.size.x-28. else 10,
  LIGHT if on else (INK if not locked else BONE_DIM))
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
 var rows:=[[tr("品质"),"%s → %s"%[d.quality[g.q].grade,d.quality[q].grade],1]]
 var pool:Array=d.kinds[Ids.hero_index(state.leader.k)].pools[g.slot]
 if pool.any(func(k):return not g.aff.any(func(a):return a.k==k)):rows.append([tr("副词条"),"%d → %d"%[g.aff.size()-1, \
  g.aff.size()],1])
 var best:=1
 while best<d.tiers.size() and g.lv<d.tiers[best-1].lv:best+=1
 var tier:=maxi(int(d.quality[q].tier),best)
 if g.aff.any(func(a):return a.t>tier):rows.append([tr("词条档位"),tr("至少 T{0}").format([int(tier)]),1])
 if d.upgrade.caps[q]>d.upgrade.caps[g.q]:rows.append([tr("强化上限"),"+%d → +%d"%[d.upgrade.caps[g.q],
  d.upgrade.caps[q]],1])
 if sockets_of(g,q)>sockets_of(g,int(g.q)):rows.append([tr("宝石孔"),"%d → %d"%[sockets_of(g,int(g.q)),sockets_of(g,q)],1])
 return {"title":d.legends[leg].name if leg!=null else tr("{0}{1}").format([
  d.quality[q].grade,d.bases[g.base].name]),"color":QUALITY[q],
  "rows":rows}
