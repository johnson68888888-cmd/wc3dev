# Hero status, talent tiers and aimed abilities. Commands always go through the simulation validator.
extends "res://world/chooser.gd"
const BLUE=Color("#75b8e8")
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

func split_words(s:String,width:=395.)->Array:
 var lines:=[]
 var row:=""
 for c in s:
  if body.get_string_size(row+c,HORIZONTAL_ALIGNMENT_LEFT,-1,15).x>width:
   lines.append(row)
   row=""
  row+=c
 if not row.is_empty():lines.append(row)
 return lines

func badge(atlas:String,cols:int,rows:int,i:int,box:Rect2,enabled:bool)->void:
 var tex:Texture2D=photos[atlas]
 var cell:=tex.get_size()/Vector2(cols,rows)
 var start:=Vector2(i%cols,floori(float(i)/cols))*cell
 draw_texture_rect_region(tex,box,Rect2(start,cell).grow(-1),Color.WHITE if enabled else Color(.48,.48,.48))
 draw_rect(box,GOLD if enabled else LINE,false,1.)
 draw_rect(box.grow(-1),Color("#00000094"),false,1.)

func hero_tag()->void:
 var h=state.leader
 if h==null:return
 var box:=Rect2(20,85,164,61)
 var alive:bool=h.id!=0
 frame(box)
 portrait(false,h.k,Rect2(26,91,49,49),alive)
 var hero:String=rules.units[h.k].name
 tx(("F1    Lv. %d"%h.level) if alive else "等待复活",85,102,14,TITLE if alive else EMBER)
 bar(Rect2(84,117,91,9),h.hp/h.stat.hp)
 bar(Rect2(84,130,91,9),h.mp/h.stat.mana,BLUE)
 note("hero" if alive else "block",box,[hero,"选择并定位英雄    F1" if alive else "在英雄祭坛复活"])
 if h.points>0 and alive:
  jewel(181,86,13.,Color("#6e3b17"))
  tx("%d"%h.points,181,85,14,LIGHT,numbers,true)
 if ready_gifts(h)>0 and alive:
  btn("talents","选择天赋",Rect2(20,154,164,32),true)

func hero_info()->void:
 var h=state.leader
 var a=h.stat
 var k:int=h.k
 var lv:int=h.level
 var xp=rules.champion.xpTo
 var prev:int=xp[lv-2] if lv>=2 else 0
 var pct:float=(h.xp-prev)/(xp[lv-1]-prev) if lv<=xp.size() else 1.
 portrait(false,k,Rect2(399,723,94,94))
 tx(rules.units[k].name,514,735,22,TITLE,title)
 tx("%d 级"%lv,711,735,17,LIGHT,title)
 bar(Rect2(514,758,245,16),h.hp/a.hp)
 bar(Rect2(514,786,245,16),h.mp/a.mana,BLUE)
 bar(Rect2(514,815,245,9),pct,WARM)
 tx("%d / %d"%[ceilf(h.hp),a.hp],636,765,13,INK,numbers,true)
 tx("%d / %d"%[floori(h.mp),a.mana],636,793,13,INK,numbers,true)
 tx("%d / %d  经验"%[h.xp,xp[lv-1]] if lv<=xp.size() else "已满级",397,842,14,DIM)
 tx("攻击 %d    护甲 %.1f    射程 %.1f"%[a.damage,a.armor,a.range],398,869,15,INK)
 btn("stop" if state.unit.hold else "hold","解除坚守" if state.unit.hold else "坚守",Rect2(656,840,103,37),state.unit.hold)
 var tip_stat:=[rules.units[k].name+"    %d 级"%lv,"力量 %.1f    敏捷 %.1f    智力 %.1f"%h.attrs,
  "每秒恢复 %.1f 生命、%.1f 法力"%[a.regen,a.recovery],"攻速 %.2f 秒    移速 %.2f 米 / 秒"%[a.rate,a.speed],
  "暴击率 %d%%    暴击倍率 %.2f    闪避 %d%%"%[a.crit*100,a.mul,a.evade*100]]
 if k==Ids.unit("frost-knight"):tip_stat.append("魂火 %d    每 %d 点提升召唤强度"%[h.soul,rules.champion.summon.souls.per])
 note("hero",Rect2(397,717,365,113),tip_stat)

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
 var box:=Rect2(1074,93,502,557)
 frame(box)
 note("block",box)
 tx(rules.units[h.k].name+"    天赋",1103,132,25,TITLE,title)
 btn("talents","关闭",Rect2(1479,114,74,33))
 tx("每层可选一项，选定后本局生效",1104,171,15,DIM)
 var tiers=rules.champion.kinds[kind].talents
 for j in tiers.size():
  var y:int=192+110*j
  var both=tiers[j].picks
  var unlocked:bool=h.level>=tiers[j].at
  line(1098,y,455)
  tx("%d 级"%tiers[j].at,1101,y+55,15,LIGHT if unlocked else DIM)
  for col in 2:
   var x:=1154+col*204
   var g=both[col]
   var selected:bool=h.gifts[j]==col
   var live:bool=unlocked and h.gifts[j]==null
   var card:=Rect2(x,y+14,193,82)
   var hot:=card.has_point(pointer)
   draw_rect(card,Color("#382b19") if selected or live and hot else WELL)
   draw_rect(card,LIGHT if live and hot else (GOLD if selected else LINE),false,1.)
   badge("talents",8,4,kind*8+j*2+col,Rect2(x+11,y+27,56,56),live or selected)
   tx(g.name,x+79,y+42,17,TITLE if live or selected else DIM,title)
   var tag:String="已选" if selected else ("可选" if live else ("已锁定" if unlocked else "未解锁"))
   tx(tag,x+79,y+68,14,UP if selected else (LIGHT if live else DIM))
   note("gift%d%d"%[j,col] if live else "block",card,[g.name]+split_words(g.tip,322.))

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

func skill_bar()->void:
 var h=state.leader
 var start:=(Ids.hero_index(h.k))*5
 for j in 5:
  var sp=rules.champion.spells[start+j]
  var x:=825+j*100
  var box:=Rect2(x,761,69,69)
  var n:int=h.learned[j]
  var learn:bool=j<4 and n<sp.learnAt.size() and h.level>=sp.learnAt[n] and h.points>0
  var ready:bool=n>0 and h.mp>=sp.mana
  if j==4:draw_rect(box.grow(4),GOLD,false,1.)
  if start<10:badge("icons-skills-extra",4,4,start+j,box,ready)
  elif start==10:badge("swordmaster",4,2,j,box,ready)
  else:badge("icons-lich",3,3,2+j,box,ready)
  if h.cd[j]>0:
   var part:=box
   part.size.y*=clampf(h.cd[j]/maxf(1.,h.full[j]),0.,1.)
   draw_rect(part,Color("#10111acd"))
   tx("%.1f"%(h.cd[j]/20.),x+35,797,18,INK,numbers,true)
  if box.has_point(pointer) or casting==j:draw_rect(box.grow(2),LIGHT,false,2.)
  draw_rect(Rect2(x,761,20,20),Color("#090907ee"))
  tx(SLOT[j],x+10,771,14,LIGHT,numbers,true)
  if h.auto[j]:
   draw_rect(Rect2(x+32,811,37,19),Color("#19393b"))
   tx("自动",x+50,820,12,UP,body,true)
   draw_rect(box.grow(1),UP,false,1.)
  for lv in sp.learnAt.size():jewel(x+24+11*lv,838,3.7,LIGHT if lv<n else Color("#45382b"))
  tx(sp.name,x+34,863,14,TITLE if n else DIM,body,true)
  note("skill"+str(j),box,skill_notes(h,sp,j) if box.has_point(pointer) else [])
  if learn:
   var plus:=Rect2(x+52,753,27,27)
   draw_rect(plus,Color("#754119"))
   draw_rect(plus,LIGHT,false,1.)
   tx("+",x+65,765,22,LIGHT,body,true)
   note("learn"+str(j),plus,["学习 "+sp.name]+split_words(sp.tip) if plus.has_point(pointer) else [])
 line(1321,761,0,109)
 tx("技能点    %d"%h.points,1347,772,16,LIGHT if h.points else DIM)
 var count:=ready_gifts(h)
 btn("talents","天赋"+("    +%d"%count if count else ""),Rect2(1347,807,195,50),gifts or count>0)

func aim_loop(p:Vector2,radius:float,col:Color)->void:
 var pts:=PackedVector2Array()
 for j in 61:pts.append(map_view.pixel(p+Vector2.from_angle(TAU*j/60.)*radius,.07))
 draw_polyline(pts,col,1.8,true)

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
 var x:=clampf(pointer.x,171.,1420.)
 var y:=clampf(pointer.y+48,104.,650.)
 draw_rect(Rect2(x-163,y-19,326,38),Color("#090907ed"))
 tx(sp.name+("    左键施放    右键取消" if ok else "    超出施法范围"),x,y,16,LIGHT if ok else EMBER,body,true)
