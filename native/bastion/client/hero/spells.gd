# Skills on the command card, their live numbers, and the talent slots with their picker.
extends "res://hero/skill_tips.gd"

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
  tx(tr("{0} 级领悟").format([int(sp.learnAt[0])]),box.get_center().x,box.end.y-7.5,9,INK,body,true)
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

const SHAPES={"talent-plus":('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40"' +
  ' height="40"><path fill="#b8955a" stroke="#f0cf92" d="M15' +
  ' 3H25V15H37V25H25V37H15V25H3V15H15Z"/><path fill="#f0cf92" d="M15 3H25L22 6H18V18H6L3' +
  ' 15H15ZM25 15H37L34 18H22ZM15 25L18 22V34L15 37Z"/><path fill="#211b14" opacity=".55"' +
  ' d="M25 3V15L22 18V6ZM37 15V25H25V37H15L18 34H22V22H34V18ZM3 25L6 22H18L15' +
  ' 25Z"/></svg>'),
 "talent-lock":('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32"' +
  ' height="32"><path d="M9 15V10A7 7 0 0 1 23 10V15" fill="none" stroke="#5d564b"' +
  ' stroke-width="3"/><path fill="#5d564b" fill-rule="evenodd" d="M5 13H27V29H5ZM15' +
  ' 22V25H17V22A2.5 2.5 0 1 0 15 22Z"/></svg>'),
 "auto-gear":('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"' +
  ' fill="none" stroke="#e8a85a" stroke-width="1.6"><path d="M1 5h5m4 0h9M1 15h9m4' +
  ' 0h5"/><circle cx="8" cy="5" r="2.3"/><circle cx="12" cy="15" r="2.3"/></svg>')}

func talent_tip(j:int)->Dictionary:
 var h:Dictionary=state.leader
 var t:Dictionary=rules.champion.kinds[Ids.hero_index(h.k)].talents[j]
 var p=h.gifts[j]
 if p!=null:return {"title":tr("{0} 级天赋 · {1}").format([int(t.at),t.picks[int(p)].name]),
  "lines":[t.picks[int(p)].tip,tr("已选择")]}
 return {"title":tr("英雄 {0} 级解锁").format([int(t.at)]),"lines":t.picks.map(func(v):return v.name+" · "+v.tip)}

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
  var words:=tr("{0} 级").format([int(tiers[j].at)])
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
 tx(tr("{0} 级天赋").format([int(t.at)]),mid,box.position.y+17,14,Color("#e9d3a4"),title,true)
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
 tx(tr("二选一，选定后不可更改") if tier_pick<0 else tr("再点「{0}」确认，Esc 取消").format([t.picks[tier_pick].name]),
  mid,box.end.y-11,10,Color("#e9d3a4"),
  body,true)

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
 var box:=Rect2(x-163,y-19,326,38)
 var hint:=tr("{0}    左键施放    右键取消") if ok else tr("{0}    超出施法范围")
 draw_rect(box,Color("#090907ed"))
 caption(hint.format([sp.name]),box,16,LIGHT if ok else EMBER)
