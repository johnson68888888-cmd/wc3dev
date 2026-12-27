# Hero status, talent tiers and aimed abilities. Commands always go through the simulation validator.
extends "res://world/chooser.gd"
const BLUE=Color("#5b97ea")
const ATTRS=[["力量",Color("#b9573f")],["敏捷",Color("#69a64c")],["智力",Color("#4f7fc4")]]
const SLOT=["Q","W","E","D","R"]
const KEYS=[KEY_Q,KEY_W,KEY_E,KEY_D,KEY_R]
var state:Dictionary
var map_view
var rules:Dictionary
var casting:=-1
var gifts:=false

func picked_hero()->bool:
 var h=game.s.get("leader")
 return h!=null and h.id!=0 and game.s.roster[h.k]>0

func split_words(s:String,width:=270.)->Array:
 var lines:=[]
 var row:=""
 for c in s:
  if body.get_string_size(row+c,HORIZONTAL_ALIGNMENT_LEFT,-1,13).x>width and c not in "，。、；：！？）％% ":
   var keep:=row.length()
   while keep>0 and (row[keep-1]+c).to_utf8_buffer().size()==2 and row[keep-1]!=" " and c!=" ":
    keep-=1
    c=row[keep]+c
   if keep==0:
    c=c.right(1)
    keep=row.length()
   row=row.left(keep)
   lines.append(row.strip_edges())
   row=""
  row+=c
 if not row.is_empty():lines.append(row.strip_edges())
 return lines

func hero_tag()->void:
 var h=state.leader
 if h==null:return
 var box:=Rect2(10,50,143,56)
 var alive:bool=h.id!=0
 var chosen:=picked_hero()
 frame(box)
 if chosen or box.has_point(pointer) and alive:rim(box,WARM,2.)
 portrait(false,h.k,Rect2(14,54,48,48),alive)
 cap("F1",15,55,9)
 var lv:="%d"%h.level
 draw_rect(Rect2(46,88,15,13),Color(0,0,0,.8))
 tx(lv,53.5,94.5,11,INK,numbers,true)
 var hero:String=rules.units[h.k].name
 tx(hero if alive else "等待复活",68,68,13,TITLE if alive else EMBER,title)
 gauge(Rect2(68,80,80,7),h.hp/h.stat.hp,HP)
 gauge(Rect2(68,90,80,6),h.mp/maxf(h.stat.mana,1.),MANA)
 var xp=rules.champion.xpTo
 var lvl:int=h.level
 var prev:float=xp[lvl-2] if lvl>=2 else 0.
 var pct:float=(h.xp-prev)/(xp[lvl-1]-prev) if lvl<=xp.size() else 1.
 draw_rect(Rect2(68,99,80*pct,2),XP[0])
 note("hero" if alive else "block",box,[hero,"选择并定位英雄    F1" if alive else "在英雄祭坛复活"])
 if alive and (h.points>0 or ready_gifts(h)>0):
  var plus:=Rect2(40,54,22,14)
  draw_rect(plus,Color("#5a3413"))
  rim(plus,LIGHT)
  tx("+%d"%(h.points+ready_gifts(h)),51,61,10,LIGHT,numbers,true)

# One number for a fighter: sustained damage, effective health and speed, with the web client's weights.
func power(a:Dictionary)->float:
 var armor:float=minf(a.armor,rules.soft.at)+maxf(a.armor-rules.soft.at,0.)*rules.soft.rate
 var dps:float=a.damage/a.rate*(1.+minf(a.crit,1.)*(a.mul-1.))*(1.+a.range*.02)
 var body_hp:float=a.hp*(1.+armor*rules.armor_k)/(1.-minf(a.evade,.9))
 return dps*8.+body_hp*.5+a.speed*20.

func hero_info()->void:
 var h=state.leader
 var a=h.stat
 var k:int=h.k
 var lv:int=h.level
 var xp=rules.champion.xpTo
 var prev:float=xp[lv-2] if lv>=2 else 0.
 big_portrait(false,k,str(lv))
 note("hero",Rect2(341,650,140,140),[rules.units[k].name,"点击定位英雄"])
 if h.points>0:
  tx("技能点  %d"%h.points,411,838,13,LIGHT,title,true)
 var worth:=power(a)
 for n in h.learned:worth+=40.*n
 for g in state.items.slots.slice(0,6):
  if g!=null:worth+=120. if g.get("leg")!=null or g.get("art")!=null else 60. if g.get("set")!=null else 0.
 power_line(worth)
 heading(rules.units[k].name,"坚守中" if state.unit.hold else "")
 hp_line(682,h.hp,a.hp,HP,"+%.1f/秒"%a.regen)
 hp_line(706,h.mp,a.mana,MANA,"+%.1f/秒"%a.recovery)
 tx("经验",495,734,12,DIM)
 var pct:float=(h.xp-prev)/(xp[lv-1]-prev) if lv<=xp.size() else 1.
 draw_rect(Rect2(526,731,216,6),Color(0,0,0,.7))
 grad(Rect2(526,731,216*pct,6),XP[0],XP[1])
 rtx("%d / %d"%[h.xp,xp[lv-1]] if lv<=xp.size() else "满级",803,734,12,DIM,numbers)
 var kind:Dictionary=rules.champion.kinds[Ids.hero_index(k)]
 for i in 3:
  var x:=495.+104.*i
  grad(Rect2(x,753,2,48),ATTRS[i][1],Color(ATTRS[i][1],.35))
  var main_one:bool=int(kind.primary)==i
  tx(ATTRS[i][0],x+10,760,12,DIM)
  if main_one:
   jewel(x+42,760,3.5,Color("#9c8258"))
   tx("主属性",x+49,760,11,DIM)
  var amount:=measure(snappedf(h.attrs[i],.1))
  tx(amount,x+10,785,22,Color("#e9d3a4") if main_one else INK,numbers)
  tx("+%s/级"%measure(kind.gain[i]),x+15+width_of(amount,22,numbers),789,10,FAINT)
 status_row()
 columns()
 var d:Dictionary=rules.units[k]
 var atk:=kind_of(d.attack,ATTACKS)
 figure(0,"atk:"+atk,"攻击",str(roundi(a.damage)),"",["攻击 · "+ATTACKS[atk]])
 var arm:=kind_of(d.shield,ARMOURS)
 figure(1,"arm:"+arm,"护甲",measure(snappedf(a.armor,.1)),"",["护甲 · "+ARMOURS[arm]])
 var rows:=[["射程",measure(snappedf(a.range,.1)),"攻击距离，单位米"],["攻速","%.2fs"%a.rate,"每次攻击的间隔"],
  ["移速",measure(snappedf(a.speed,.1)),"每秒移动的米数"],["闪避","%d%%"%roundi(a.evade*100)],["暴击","%d%%"%roundi(a.crit*100)],
  ["暴击倍率","%.2f"%a.mul],["击杀",str(int(state.unit.score))]]
 if k==Ids.unit("frost-knight"):rows.append(["魂火",str(int(h.soul)),"每 %d 点提升召唤强度"%rules.champion.summon.souls.per])
 table(rows)

# Timed effects on the hero and the army.
func status_row()->void:
 var x:=495.
 for row in [["swordmaster",4,2,7,state.haste,"嗜血","全军移速与攻速提高"],["icons-combat",4,4,4,state.double,"双倍伤害","全军伤害翻倍"]]:
  var left:float=(row[4]-state.step)*.05
  if left<=0.:continue
  var box:=Rect2(x,850,26,26)
  tile(row[0],row[1],row[2],row[3],box)
  rim(box,Color("#5f9c4a"))
  tx("%ds"%ceili(left),x+13,872,10,INK,numbers,true)
  note("block",box,[row[5],row[6],"剩余 %.1f 秒"%left])
  x+=32

func ready_gifts(h:Dictionary)->int:
 var tiers=rules.champion.kinds[Ids.hero_index(h.k)].talents
 var count:=0
 for j in tiers.size():
  if h.level>=tiers[j].at and h.gifts[j]==null:count+=1
 return count

func gift_panel()->void:
 var h=state.leader
 if h==null or not gifts:return
 var kind:=Ids.hero_index(h.k)
 right_side()
 seat(at.x,at.y+tall-900.)
 var box:=Rect2(1090,86,500,520)
 frame(box)
 note("block",box)
 tx(rules.units[h.k].name+" · 天赋",1112,116,22,TITLE,title)
 btn("talents","关闭",Rect2(1508,102,66,28))
 tx("每层可选一项，选定后本局生效",1112,146,13,DIM)
 var tiers=rules.champion.kinds[kind].talents
 for j in tiers.size():
  var y:int=164+108*j
  var both=tiers[j].picks
  var unlocked:bool=h.level>=tiers[j].at
  rule(1106,y,468)
  tx("%d 级"%tiers[j].at,1112,y+55,15,LIGHT if unlocked else FAINT,title)
  for col in 2:
   var x:=1166+col*206
   var g=both[col]
   var selected:bool=h.gifts[j]==col
   var live:bool=unlocked and h.gifts[j]==null
   var card:=Rect2(x,y+13,198,82)
   var hot:=card.has_point(pointer)
   plate(card,live and hot,selected,live or selected)
   if live:rim(card,LIGHT if hot else GOLD)
   badge("talents",8,4,kind*8+j*2+col,Rect2(x+12,y+26,56,56),live or selected)
   tx(g.name,x+80,y+42,17,TITLE if live or selected else FAINT,title)
   var tag:String="已选" if selected else ("可选" if live else ("未选" if unlocked else "未解锁"))
   tx(tag,x+80,y+68,13,UP if selected else (LIGHT if live else FAINT))
   note("gift%d%d"%[j,col] if live else "block",card,[g.name]+split_words(g.tip))

func power_text(a:Dictionary)->String:
 var d:Dictionary=rules.stores.skill[a.k]
 var value:float=a.v*(100. if d.get("pct",false) else 1.)
 var unit:String="%" if d.get("pct",false) else d.get("unit","")
 return "%s  %s %s%s%s"%[rules.champion.spells[a.k].name,d.label,"+" if value>=0 else "",String.num(value,2),unit]

func skill_notes(h:Dictionary,sp:Dictionary,j:int)->Array:
 var n:int=h.learned[j]
 var lines:=[sp.name+"    "+("被动" if sp.passive else SLOT[j])+"    "+("未学" if not n else "%d 级"%n)]
 lines.append_array(split_words(sp.tip))
 if h.skill_bonus[j]!=0:
  lines.append("装备    "+power_text({"k":(Ids.hero_index(h.k))*5+j,"v":h.skill_bonus[j]}))
 if h.socket_bonus[j]>0:
  var effect:String="冷却缩短" if j==4 else ("减伤增强" if sp.key=="bulwark" else "伤害增强")
  lines.append("宝石    %s %s%%"%[effect,String.num(h.socket_bonus[j]*100.,1)])
 if not sp.passive:
  lines.append("法力消耗 %d    冷却 %.1f 秒"%[sp.mana,h.full[j]*.05 if n else sp.ranks[0].cd])
  if n:
   lines.append("右键切换自动施法    "+("已开启" if h.auto[j] else "已关闭"))
   lines.append_array(split_words(sp.condition))
 if n<sp.learnAt.size():
  var next:int=sp.learnAt[n]
  lines.append("%d 级自动领悟"%next if j==4 else ("可加点    O + "+SLOT[j] if h.level>=next and h.points else "下一级需要英雄 %d 级和 1 技能点"%next))
 return lines

func skill_art(kind:int,j:int,box:Rect2,live:bool)->void:
 var tint:=Color.WHITE if live else Color(.38,.38,.38)
 if kind<2:tile("icons-skills-extra",4,4,kind*5+j,box,tint)
 elif kind==2:tile("swordmaster",4,2,j,box,tint)
 else:tile("icons-lich",3,3,2+j,box,tint)

func skill_cell(i:int,j:int)->void:
 var h=state.leader
 var kind:=Ids.hero_index(h.k)
 var sp=rules.champion.spells[kind*5+j]
 var n:int=h.learned[j]
 var learn:bool=j<4 and n<sp.learnAt.size() and h.level>=sp.learnAt[n] and h.points>0
 var poor:bool=n>0 and h.mp<sp.mana and not sp.passive
 var box:=open_cell(i,"skill"+str(j),[],true,casting==j)
 if box.has_point(pointer):note("skill"+str(j),box,skill_notes(h,sp,j))
 skill_art(kind,j,box.grow(-1.),n>0)
 if poor:draw_rect(box.grow(-1.),Color(.08,.17,.5,.55))
 if h.cd[j]>0:sweep(box.grow(-1.),h.cd[j]/maxf(1.,h.full[j]),"%d"%ceili(h.cd[j]/20.))
 for lv in sp.learnAt.size():
  var x:float=box.get_center().x+(lv-(sp.learnAt.size()-1)*.5)*8.
  draw_rect(Rect2(x-3,box.end.y-7,6,3),LIGHT if lv<n else Color(0,0,0,.75))
 seal(box,"" if sp.passive else SLOT[j],true,casting==j)
 if h.auto[j]:
  # Autocast runs a bright mark around the button, as in the web client.
  var t:=fmod(state.step*.05,2.)*.5
  rim(box.grow(1.),Color(UP,.8),1.5)
  for q in 4:
   var u:=fmod(t+q*.25,1.)*4.
   var side:=int(u)
   var a:=[box.position,Vector2(box.end.x,box.position.y),box.end,Vector2(box.position.x,box.end.y)]
   jewel(lerpf(a[side].x,a[(side+1)%4].x,u-side),lerpf(a[side].y,a[(side+1)%4].y,u-side),3.,LIGHT)
 if learn:
  var plus:=Rect2(box.end.x-21,box.position.y-2,23,22)
  grad(plus,Color("#7a4a1c"),Color("#3a200b"))
  rim(plus,LIGHT)
  tx("+",plus.get_center().x,plus.get_center().y-1,19,LIGHT,body,true)
  note("learn"+str(j),plus,["学习 "+sp.name]+split_words(sp.tip) if plus.has_point(pointer) else [])

func skill_bar()->void:
 var h=state.leader
 var kind:=Ids.hero_index(h.k)
 skill_cell(5,4)
 for j in 4:skill_cell(8+j,j)
 var tiers=rules.champion.kinds[kind].talents
 for j in tiers.size():
  var picked=h.gifts[j]
  var open:bool=h.level>=tiers[j].at
  var ready:bool=open and picked==null
  var help:=["%d 级天赋"%tiers[j].at]
  if picked!=null:help=[tiers[j].picks[int(picked)].name]+split_words(tiers[j].picks[int(picked)].tip)
  else:help.append("点击选择" if ready else "英雄达到 %d 级后可选"%tiers[j].at)
  var box:=open_cell(12+j,"talents",help,true,false)
  if picked!=null:tile("talents",8,4,kind*8+j*2+int(picked),box.grow(-1.))
  else:
   var c:=box.get_center()-Vector2(0,5)
   var col:=WARM if ready else Color("#4d463c")
   if ready:
    draw_rect(Rect2(c.x-12,c.y-3,24,6),col)
    draw_rect(Rect2(c.x-3,c.y-12,6,24),col)
   else:
    draw_rect(Rect2(c.x-9,c.y-3,18,14),col,false,2.)
    draw_arc(Vector2(c.x,c.y-3),6.,PI,TAU,16,col,2.,true)
   tx("%d 级"%tiers[j].at,c.x,box.end.y-9,11,LIGHT if ready else FAINT,body,true)
  seal(box,"",open)
  if ready:rim(box,GOLD)

func aim_loop(p:Vector2,radius:float,col:Color)->void:
 var pts:=PackedVector2Array()
 for j in 61:pts.append(map_view.pixel(p+Vector2.from_angle(TAU*j/60.)*radius,.07))
 draw_polyline(pts,col,1.8,true)

# The skill in hand can land where the pointer is.
var aim_ok:=true
func target_marks()->void:
 var h=state.leader
 if h==null or h.id==0:
  casting=-1
  return
 if casting<0:return
 var sp=rules.champion.spells[(Ids.hero_index(h.k))*5+casting]
 var v=sp.ranks[int(h.learned[casting])-1]
 var q:Vector2=map_view.ground(pointer)
 var p:=Vector2(h.x,h.z)
 var ok:bool=maxf(absf(q.x),absf(q.y))<map_view.span*.5
 if v.has("width"):
  var length:float=v.len if v.has("len") else minf(p.distance_to(q),v.range)
  var dir:=p.direction_to(q)
  var side:Vector2=dir.orthogonal()*v.width*.5
  q=p+dir*length
  for offset in [side,-side]:draw_line(map_view.pixel(p+offset),map_view.pixel(q+offset),LIGHT,1.8,true)
 else:
  ok=ok and p.distance_to(q)<=v.range
  aim_loop(p,v.range,Color("#dabc8380"))
  aim_loop(q,h.radius[casting],LIGHT if ok else EMBER)
 aim_ok=ok
 var x:=clampf(pointer.x,171.,wide-180.)
 var y:=clampf(pointer.y+48,104.,tall-310.)
 draw_rect(Rect2(x-163,y-19,326,38),Color("#090907ed"))
 tx(sp.name+("    左键施放    右键取消" if ok else "    超出施法范围"),x,y,16,LIGHT if ok else EMBER,body,true)
