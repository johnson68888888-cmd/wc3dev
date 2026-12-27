# Skills on the command card, their live numbers, and the talent slots with their picker.
extends "res://hero/card.gd"
const KEYS=[KEY_Q,KEY_W,KEY_E,KEY_D,KEY_R]
# What each skill's damage is called. The field holds the number of a rank.
const HITS={"pierce":["dmg","每只伤害"],"flare":["dps","每秒伤害"],"dawn":["dmg","伤害"],"stomp":["dmg","伤害"],"cleave":["pct","溅射"],
 "dash":["dmg","每只伤害"],"bladestorm":["dmg","每跳伤害"],"frostnova":["dmg","伤害"],"frostmourne":["dmg","额外伤害"],"frostwyrm":["dmg","每次吐息"]}
var casting:=-1
# The open talent tier, the first click's choice, and when the mouse came to a slot or left the picker.
var tier_open:=-1
var tier_pick:=-1
var tier_over:=-1
var tier_stamp:=0

func skill_art(kind:int,j:int,box:Rect2,live:bool)->void:
 var tint:=Color.WHITE if live else Color(.38,.38,.38)
 if kind<2:tile("icons-skills-extra",4,4,kind*5+j,box,tint)
 elif kind==2:tile("swordmaster",4,2,j,box,tint)
 else:tile("icons-lich",3,3,2+j,box,tint)

func power_text(a:Dictionary)->String:
 var d:Dictionary=rules.stores.skill[a.k]
 var n:String=measure(snappedf(a.v*100.,.1))+"%" if d.get("pct",false) else measure(snappedf(a.v,.01))+d.get("unit","")
 return "%s：%s %s%s"%[rules.champion.spells[a.k].name,d.label,"+" if a.v>0. else "",n]

func skill_text(sp:Dictionary)->String:
 var s:String=sp.tip
 return s.trim_prefix("被动：").trim_suffix("。")

func cooling(h:Dictionary,j:int,lv:int)->float:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var bare:float=sp.ranks[lv-1].cd
 if h.learned[j]==0:return bare
 var part:float=h.full[j]*.05/maxf(.05,sp.ranks[int(h.learned[j])-1].cd)
 return snappedf(bare*part,.1)

# The numbers of one rank as rows, with talents and gems already in the damage.
func skill_rows(h:Dictionary,j:int,lv:int)->Array:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var key:String=sp.key.trim_prefix("core:")
 var v:Dictionary=sp.ranks[lv-1]
 var rows:=[]
 if HITS.has(key):
  var amount:float=v[HITS[key][0]]*h.amp[j]*(1.+(h.socket_bonus[j] if j!=4 else 0.))
  if key=="frostwyrm":amount+=h.stat.damage*.6
  rows.append([HITS[key][1],"%d%%"%roundi(amount*100.) if key=="cleave" else measure(snappedf(amount,.1))])
 if v.has("len"):rows.append(["距离",measure(v.len)+" 米"])
 if v.has("range"):rows.append(["施法距离",measure(v.range)+" 米"])
 if v.has("r"):rows.append(["范围",measure(snappedf(h.radius[j] if h.radius[j]>0. and lv==int(h.learned[j]) else v.r,.1))+" 米"])
 if v.has("dur"):rows.append(["持续",measure(v.dur)+" 秒"])
 if key=="raiseghoul":
  rows.append(["召唤数量",str(int(v.count))])
  rows.append(["霜爆",measure(v.burst)])
 if v.has("chance"):rows.append(["触发几率" if key=="frostmourne" else "暴击几率","%d%%"%roundi(v.chance*100.)])
 if v.has("hps"):rows.append(["每秒恢复",measure(v.hps)])
 if v.has("take"):rows.append(["减伤","%d%%"%roundi((1.-v.take)*100.)])
 if v.has("rate") and key!="frostwyrm":rows.append(["攻击间隔缩短","%d%%"%roundi((1.-v.rate)*100.)])
 if v.has("steal"):rows.append(["近战吸血","%d%%"%roundi(v.steal*100.)])
 if v.has("mul"):rows.append(["重击倍率" if key=="windwalk" else "暴击倍率加成",measure(v.mul)+" 倍"])
 return rows

func skill_tip(h:Dictionary,j:int)->Dictionary:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var n:int=h.learned[j]
 var facts:=["被动" if sp.passive else "主动","%d/%d 级"%[n,sp.learnAt.size()]]
 if not sp.passive:facts.append_array(["冷却 %s 秒"%measure(cooling(h,j,maxi(n,1))),"魔法 %d"%sp.mana])
 var d:={"title":sp.name,"sub":" · ".join(facts),"rows":skill_rows(h,j,maxi(n,1)),"rows_first":true,"lines":[skill_text(sp)],"foot":[]}
 if not sp.passive:d.key=key_text("skill%d"%j)
 if h.skill_bonus[j]!=0.:d.lines.append(["装备 "+power_text({"k":Ids.hero_index(h.k)*5+j,"v":h.skill_bonus[j]}),Color("#4f8cff")])
 if h.socket_bonus[j]>0.:
  d.lines.append(["宝石 %s %s"%["冷却 -" if j==4 else ("减伤 +" if sp.key.ends_with("bulwark") else "伤害 +"),pct(h.socket_bonus[j])],Color("#ff9d26")])
 if n==0:
  var need:int=sp.learnAt[0]
  d.need="英雄 %d 级自动领悟"%need if j==4 else ("" if h.points>0 and h.level>=need else ("需要英雄 %d 级"%need if h.level<need else "需要 1 点技能点"))
 elif not sp.passive:
  if h.mp<sp.mana:d.need="魔法不足"
  d.foot=["右键：自动施放（%s）· Shift+%s"%["已开启" if h.auto[j] else "已关闭",key_text("skill%d"%j)],sp.condition]
 return d

func learn_tip(h:Dictionary,j:int)->Dictionary:
 var sp:Dictionary=rules.champion.spells[Ids.hero_index(h.k)*5+j]
 var n:int=h.learned[j]
 var rows:=skill_rows(h,j,n+1)
 var d:={"title":("升级" if n>0 else "学习")+sp.name,"key":key_text("learn")+" + "+key_text("skill%d"%j),"rows":rows,"rows_first":true,"lines":[skill_text(sp)],
  "foot":["消耗 1 点技能点，当前有 %d 点"%h.points]}
 if n==0:
  d.sub=skill_tip(h,j).sub.replace("0/","1/")
  return d
 d.sub="%d → %d 级"%[n,n+1]
 var old:=skill_rows(h,j,n)
 for i in mini(rows.size(),old.size()):
  if old[i][1]!=rows[i][1]:rows[i]=[rows[i][0],"%s → %s"%[old[i][1],rows[i][1]],1]
 if not sp.passive:rows.append(["冷却","%s → %s 秒"%[measure(cooling(h,j,n)),measure(cooling(h,j,n+1))]])
 return d

func skill_cell(i:int,j:int)->void:
 var h=state.leader
 var kind:=Ids.hero_index(h.k)
 var sp=rules.champion.spells[kind*5+j]
 var n:int=h.learned[j]
 var learn:bool=j<4 and n<sp.learnAt.size() and h.level>=sp.learnAt[n] and h.points>0
 var poor:bool=n>0 and h.mp<sp.mana and not sp.passive
 var box:=open_cell(i,"skill"+str(j),[],true,casting==j)
 rich("skill"+str(j),box,skill_tip.bind(h,j))
 skill_art(kind,j,box.grow(-1.),n>0)
 if poor:draw_rect(box.grow(-1.),Color(.08,.17,.5,.55))
 if h.cd[j]>0:sweep(box.grow(-1.),h.cd[j]/maxf(1.,h.full[j]),"%d"%ceili(h.cd[j]/20.))
 if j==4 and n==0:
  draw_rect(Rect2(box.position.x+1,box.end.y-14,box.size.x-2,13),Color("#0b0a09e6"))
  tx("%d 级领悟"%sp.learnAt[0],box.get_center().x,box.end.y-7.5,9,INK,body,true)
 else:
  for lv in sp.learnAt.size():
   var x:float=box.get_center().x+(lv-(sp.learnAt.size()-1)*.5)*7.
   var pip:=Rect2(x-2.5,box.end.y-7,5,4)
   draw_rect(pip.grow(.8),Color(0,0,0,.8))
   draw_rect(pip,LIGHT if lv<n else Color("#3a342b"))
 seal(box,key_text("skill%d"%j) if not sp.passive or j<4 else "",true,casting==j)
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
  var plus:=Rect2(box.end.x-21,box.position.y,21,21)
  var hot:=plus.has_point(pointer)
  grad(plus,Color("#332a1d"),WELL)
  rim(plus,LIGHT if hot else GOLD)
  tx("+",plus.get_center().x,plus.get_center().y-1,17,INK if hot else LIGHT,body,true)
  rich("learn"+str(j),plus,learn_tip.bind(h,j))

func shape(key:String,box:Rect2)->void:
 if not drawn.has(key):
  var img:=Image.new()
  img.load_svg_from_string(SHAPES[key],5.)
  img.generate_mipmaps()
  drawn[key]=ImageTexture.create_from_image(img)
 draw_texture_rect(drawn[key],Rect2(box.position+Vector2(0,1.6),box.size),false,Color(0,0,0,.8))
 draw_texture_rect(drawn[key],box,false)

const SHAPES={"talent-plus":'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40"><path fill="#b8955a" stroke="#f0cf92" d="M15 3H25V15H37V25H25V37H15V25H3V15H15Z"/><path fill="#f0cf92" d="M15 3H25L22 6H18V18H6L3 15H15ZM25 15H37L34 18H22ZM15 25L18 22V34L15 37Z"/><path fill="#211b14" opacity=".55" d="M25 3V15L22 18V6ZM37 15V25H25V37H15L18 34H22V22H34V18ZM3 25L6 22H18L15 25Z"/></svg>',
 "talent-lock":'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32"><path d="M9 15V10A7 7 0 0 1 23 10V15" fill="none" stroke="#5d564b" stroke-width="3"/><path fill="#5d564b" fill-rule="evenodd" d="M5 13H27V29H5ZM15 22V25H17V22A2.5 2.5 0 1 0 15 22Z"/></svg>',
 "auto-gear":'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#e8a85a" stroke-width="1.6"><path d="M1 5h5m4 0h9M1 15h9m4 0h5"/><circle cx="8" cy="5" r="2.3"/><circle cx="12" cy="15" r="2.3"/></svg>'}

func talent_tip(j:int)->Dictionary:
 var h:Dictionary=state.leader
 var t:Dictionary=rules.champion.kinds[Ids.hero_index(h.k)].talents[j]
 var p=h.gifts[j]
 if p!=null:return {"title":"%d 级天赋 · %s"%[t.at,t.picks[int(p)].name],"lines":[t.picks[int(p)].tip,"已选择"]}
 return {"title":"英雄 %d 级解锁"%t.at,"lines":t.picks.map(func(v):return v.name+" · "+v.tip)}

func skill_bar()->void:
 var h=state.leader
 var kind:=Ids.hero_index(h.k)
 skill_cell(5,4)
 for j in 4:skill_cell(8+j,j)
 var tiers=rules.champion.kinds[kind].talents
 var over:=-1
 for j in tiers.size():
  var picked=h.gifts[j]
  var ready:bool=h.level>=tiers[j].at and picked==null
  var box:=cell(12+j)
  var hot:=box.has_point(pointer)
  draw_rect(box,WELL)
  var words:="%d 级"%tiers[j].at
  if picked!=null:
   tile("talents",8,4,kind*8+j*2+int(picked),box.grow(-1.))
   grad(Rect2(box.position.x+1,box.end.y-23,box.size.x-2,22),Color(0,0,0,0),Color(0,0,0,.92))
   words=tiers[j].picks[int(picked)].name
  elif ready:
   grad(box,Color(GOLD,.3 if tier_open==j else .2),Color(GOLD,.04))
   shape("talent-plus",Rect2(box.get_center().x-15.5,box.position.y+6,31,31))
  else:shape("talent-lock",Rect2(box.get_center().x-12,box.position.y+9.5,24,24))
  rim(box.grow(1.),Color.BLACK)
  rim(box,LIGHT if tier_open==j or hot and ready else Color(GOLD,1. if ready else .35))
  tx(words,box.get_center().x,box.end.y-8,9,INK if picked!=null else (LIGHT if ready else BONE_DIM),body,true)
  if ready:
   note("tier"+str(j),box)
   if hot:over=j
  else:rich("block",box,talent_tip.bind(j))
 follow_tier(over)

# A short rest on a slot opens its picker, and leaving both closes it. A quick pass does neither.
func follow_tier(over:int)->void:
 var now:=Time.get_ticks_msec()
 if tier_open>=0 and picker_box(tier_open).has_point(pointer):over=tier_open
 if over!=tier_over:
  tier_over=over
  tier_stamp=now
  get_tree().create_timer(.12 if over>=0 else .26).timeout.connect(queue_redraw)
 if over>=0 and over!=tier_open and now-tier_stamp>=110:
  tier_open=over
  tier_pick=-1
  queue_redraw()
 elif over<0 and tier_open>=0 and now-tier_stamp>=250:
  tier_open=-1
  tier_pick=-1

func picker_box(j:int)->Rect2:
 var t:Dictionary=rules.champion.kinds[Ids.hero_index(state.leader.k)].talents[j]
 var most:=0
 for p in t.picks:most=maxi(most,fold(p.tip,110.,10).size())
 var h:=147.+15.*most
 return Rect2(cell(15).end.x-283.,cell(12).position.y-6.-h,283.,h+6.)

func gift_panel()->void:
 var h=state.leader
 if h==null or tier_open<0:return
 var kind:=Ids.hero_index(h.k)
 var t:Dictionary=rules.champion.kinds[kind].talents[tier_open]
 if not picked_hero() or game.hud.tab!=3 or h.gifts[tier_open]!=null or h.level<t.at:
  tier_open=-1
  return
 bottom()
 var area:=picker_box(tier_open)
 var box:=Rect2(area.position,area.size-Vector2(0,6))
 note("block",area)
 frame(box)
 var mid:=box.get_center().x
 tx("%d 级天赋"%t.at,mid,box.position.y+17,14,Color("#e9d3a4"),title,true)
 var wells:=box.size.y-55.
 for i in 2:
  var card:=Rect2(box.position.x+9+i*136,box.position.y+31,129,wells)
  var hot:=card.has_point(pointer)
  draw_rect(card,Color("#211b14") if hot else WELL)
  rim(card,LIGHT if tier_pick==i else Color(GOLD,1. if hot else .35))
  if tier_pick==i:
   grad(card,Color(GOLD,.06),Color(GOLD,.2))
   draw_rect(Rect2(card.position.x+1,card.end.y-2,card.size.x-2,2),GOLD)
  var pic:=Rect2(card.get_center().x-31,card.position.y+7.5,62,62)
  tile("talents",8,4,kind*8+tier_open*2+i,pic)
  rim(pic,GOLD)
  tx(t.picks[i].name,card.get_center().x,pic.end.y+13,13,LIGHT,title,true)
  var words:=fold(t.picks[i].tip,110.,10)
  for n in words.size():tx(words[n],card.position.x+9,pic.end.y+30+15*n,10,INK)
  note("pick%d"%i,card)
 tx("二选一，选定后不可更改" if tier_pick<0 else "再点「%s」确认，Esc 取消"%t.picks[tier_pick].name,mid,box.end.y-11,10,Color("#e9d3a4"),body,true)

func talent_action(id:String)->bool:
 if id.begins_with("tier"):
  tier_open=int(id.right(1))
  tier_pick=-1
  tier_over=tier_open
  return true
 if not id.begins_with("pick") or tier_open<0:return false
 var i:=int(id.right(1))
 if tier_pick!=i:tier_pick=i
 else:
  game.order({"op":"gift","tier":tier_open,"pick":i})
  tier_open=-1
  tier_pick=-1
 return true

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
