# Reach drawn on the ground and the numbers of a fight: what the rules say beside what was measured.
extends "res://lab/view.gd"
const OWN=Color("#8fd8ff")
const HOSTILE=Color("#ff7a5c")
const STRIKE=Color("#f0cf92")
const TURNS=72
var marks:=true
# Rings and lengths go with the camera in every picture. They have a sheet of their own under the panels, which are
# only drawn again when something on them has changed.
var field_sheet:=Control.new()
# Milliseconds between two looks at the numbers of a fight. Nobody reads them faster.
const GLANCE=100
var shown_as:=[]
var shown_state
var shown_at:=0

func _ready()->void:
 field_sheet.show_behind_parent=true
 field_sheet.mouse_filter=Control.MOUSE_FILTER_IGNORE
 add_child(field_sheet)
 field_sheet.set_anchors_preset(Control.PRESET_FULL_RECT)
 field_sheet.draw.connect(measure)

# Clicks, keys and another button under the pointer ask for a new picture of the panels themselves (lab.gd).
func freshen()->void:
 if marks and not bare and not brawl():field_sheet.queue_redraw()
 var state:=[game.mode,busy,curtain,bare,marks,game.paused,game.speed,photos.size(),since]
 var news:=not bare and not is_same(game.s,shown_state) and Time.get_ticks_msec()-shown_at>=GLANCE
 if state==shown_as and not news and not (skills and skills.visible):return
 if state!=shown_as:field_sheet.queue_redraw()
 shown_as=state
 shown_state=game.s
 shown_at=Time.get_ticks_msec()
 queue_redraw()

func lab_state()->Dictionary:
 var s:Dictionary=game.s if game.s is Dictionary else {}
 var n=s.get("lab")
 return n if n is Dictionary else {}

func ringed(p:Vector2,r:float,col:Color,w:=1.6,dashed:=false)->void:
 if r<.05:return
 var pts:=PackedVector2Array()
 var eye:Camera3D=game.world.cam
 for j in TURNS+1:
  var q:=p+Vector2.from_angle(TAU*j/TURNS)*r
  if eye.is_position_behind(Vector3(q.x,game.world.elevation(q),q.y)):return
  pts.append(game.world.pixel(q,.05))
 if dashed:
  for j in range(0,TURNS,2):field_sheet.draw_line(pts[j],pts[j+1],col,w,true)
 else:field_sheet.draw_polyline(pts,col,w,true)

func tag(s:String,p:Vector2,col:Color)->void:
 var w:=width_of(s,13)
 field_sheet.draw_rect(Rect2(p.x-w*.5-6.,p.y-11.,w+12.,22.),Color(0,0,0,.72))
 var at_:=p+Vector2(-w*.5,13.*.35)
 field_sheet.draw_string(body,at_+Vector2(0.,1.),s,HORIZONTAL_ALIGNMENT_LEFT,-1,13,Color(0,0,0,col.a*.93))
 field_sheet.draw_string(body,at_,s,HORIZONTAL_ALIGNMENT_LEFT,-1,13,col)

# Where a body stands in this picture, between two steps.
func spot(d:Dictionary)->Vector2:
 var now:=Vector2(d.p[0],d.p[1])
 var before:=Vector2(d.prev[0],d.prev[1])
 return now.lerp(before,clampf(game.world.rewind,0.,1.)) if now.distance_to(before)<3. else now

func measure()->void:
 var n:=lab_state()
 if bare or game.mode!="battle" or seen().has("effect"):return
 if not marks or not n.has("p") or seen().has("glade") or hatching():return
 var a:=spot(n)
 ringed(a,n.body,OWN,2.)
 ringed(a,n.reach,STRIKE)
 if n.min>0.:ringed(a,n.min,Color(STRIKE,.5),1.2,true)
 tag("射程 %.1f"%n.reach,game.world.pixel(a+Vector2(n.reach,0.).rotated(-game.world.bearing),.05),STRIKE)
 if play=="cast":spell_marks(a)
 if n.mark==null:return
 var m:Dictionary=n.mark
 var b:=spot(m)
 ringed(b,m.body,HOSTILE,2.)
 if dueling():ringed(b,m.reach,Color(HOSTILE,.5),1.2,true)
 var far:=a.distance_to(b)
 var way:=a.direction_to(b)
 var open:=maxf(0.,far-n.body-m.body)
 # Reach counts to the edge of the body that is struck.
 var short:float=far-m.body-n.reach
 var from:Vector2=game.world.pixel(a+way*minf(n.body,far*.5),.08)
 var to:Vector2=game.world.pixel(b-way*minf(m.body,far*.5),.08)
 var ok:=short<=.05
 field_sheet.draw_line(from,to,UP if ok else HOSTILE,2.,true)
 tag("空隙 %.1f 米　%s"%[open,"够得到" if ok else "还差 %.1f 米"%short],(from+to)*.5+Vector2(0,20),UP if ok else HOSTILE)

func spell_marks(a:Vector2)->void:
 var h:int=Ids.hero_index(request().unit)
 if h<0 or slot>4:return
 var sp:Dictionary=catalog.champion.spells[h*5+slot]
 var ranks:Array=sp.get("ranks",[])
 if ranks.is_empty():return
 var v:Dictionary=ranks[-1]
 if v.has("range"):ringed(a,v.range,Color("#b894f0"),1.4,true)
 if v.has("r") and not v.has("range"):ringed(a,v.r,Color("#b894f0"),1.8)

# Seconds between two blows of the shown fighter, and how far off they landed.
func rhythm(n:Dictionary)->Array:
 var at:=[]
 var far:=[0.,0.]
 for b in n.get("blows",[]):
  if not b[3]:continue
  if at.is_empty() or b[0]-at[-1]>.12:at.append(b[0])
  far[0]=b[2] if far[0]==0. else minf(far[0],b[2])
  far[1]=maxf(far[1],b[2])
 return [(at[-1]-at[0])/(at.size()-1) if at.size()>1 else 0.,far[0],far[1]]

# What a big fight costs and whom to look at. A click on an oddity brings the camera there.
const PATIENCE=1000
var longest:=0.
var shown_longest:=0.
var since:=0
var places:=[]
func clock_frame(dt:float)->void:
 longest=maxf(longest,dt*1000.)
 if Time.get_ticks_msec()-since<PATIENCE:return
 since=Time.get_ticks_msec()
 shown_longest=longest
 longest=0.

# Two looks of the same dead are one line.
func named(rows:Array)->Array:
 var out:=[]
 for r in rows:
  var title_:String=catalog.units[int(r[0])].name
  if out.size() and out[-1][0]==title_:
   out[-1][1]+=r[1]
   out[-1][2]+=r[2]
  else:out.append([title_,r[1],r[2]])
 return out

func tide(box:Rect2)->void:
 frame(box)
 var n:=lab_state()
 var x:=box.position.x+14.
 var r:=box.end.x-14.
 var y:=box.position.y+22.
 tx("战况",x,y,16,TITLE,title)
 rtx("%d 帧　最慢 %d 毫秒"%[Engine.get_frames_per_second(),shown_longest],r,y,13,DIM if shown_longest<34. else HOSTILE)
 places.clear()
 if not n.has("kinds"):return
 y+=24.
 for side in 2:
  var col:Color=[OWN,HOSTILE][side]
  tx(["我方","敌方"][side],x,y,14,col,title)
  rtx("%d / %d 人　输出 %d"%[n.sides[side][0],n.sides[side][1],n.dealt[side]],r,y,13,col)
  y+=19.
  for row_ in named(n.kinds[side]):
   var gone:bool=row_[1]==0
   tx(fit(row_[0],150.,12),x+8.,y,12,FAINT if gone else INK)
   rtx("%d / %d"%[row_[1],row_[2]],r,y,12,FAINT if gone else INK)
   y+=16.
  y+=7.
 tx("用时 %.0f 秒"%n.time+("　已分胜负" if n.over else ""),x,y,13,DIM)
 rtx("%d 胜　%d 负"%[n.wins[0],n.wins[1]],r,y,13,DIM)
 y+=10.
 line(x,y,r-x)
 y+=14.
 var odd:Array=n.odd.counts.filter(func(c):return c[1]>0)
 var told_:="没有" if odd.is_empty() else "　".join(odd.map(func(c):return "%s %d"%c))
 tx("异常　"+told_,x,y,13,UP if odd.is_empty() else HOSTILE)
 y+=12.
 for o in n.odd.last:
  if y>box.end.y-26.:break
  var b:=Rect2(x-4.,y,r-x+8.,22.)
  note("odd%d"%places.size(),b,["看看那里","镜头移到出现异常的位置。"])
  places.append(Vector2(o[2][0],o[2][1]))
  plate(b,b.has_point(pointer),false)
  tx("%s　%s"%[o[0],catalog.units[int(o[1])].name],x+2.,b.get_center().y,12,INK)
  rtx("%.0f 秒"%o[3],r-2.,b.get_center().y,12,FAINT)
  y+=25.

func readout(box:Rect2)->void:
 frame(box)
 var x:=box.position.x+14.
 var r:=box.end.x-14.
 var y:=box.position.y+22.
 var n:=lab_state()
 tx("对战数据" if dueling() else "动作数据",x,y,16,TITLE,title)
 y+=26.
 var rows:=[]
 if not n.has("p"):
  rows=[["已经倒下，点其他动作重新开始" if play=="die" else "没有单位在场",""]]
 else:
  var beat:=rhythm(n)
  rows.append(["规则射程","%.2f 米"%n.reach])
  if arena:rows.append(["实测出手距离","—" if beat[2]<=0. else "%.2f–%.2f 米"%[beat[1],beat[2]]])
  rows.append(["规则攻速","%.2f 秒一击"%n.rate])
  if arena and friends==1 and not (arena and skills_on and unit().get("name","")!="" and Ids.hero_index(request().unit)>=0):rows.append(["实测间隔","—" if beat[0]<=0. else "%.2f 秒"%beat[0],INK if beat[0]<=0. or absf(beat[0]-n.rate)<.12 else HOSTILE])
  if n.min>0.:rows.append(["最近射程","%.2f 米"%n.min])
  rows.append(["伤害","%d"%n.power])
  rows.append(["体型半径","%.2f 米"%n.body])
  if n.mark!=null:rows.append(["对手体型","%.2f 米"%n.mark.body])
 if arena and n.has("sides"):
  if n.has("dealt"):
   var t:=maxf(n.get("time",0.),.05)
   rows.append(["我方输出","%d（每秒 %d）"%[n.dealt[0],n.dealt[0]/t],OWN])
   rows.append(["敌方输出","%d（每秒 %d）"%[n.dealt[1],n.dealt[1]/t],HOSTILE])
  rows.append(["场上人数","%d / %d　对　%d / %d"%[n.sides[0][0],n.sides[0][1],n.sides[1][0],n.sides[1][1]]])
  rows.append(["胜负","%d 胜　%d 负"%[n.wins[0],n.wins[1]]])
 for row_ in rows:
  if y>box.end.y-12.:break
  tx(row_[0],x,y,13,DIM)
  rtx(row_[1],r,y,14,row_[2] if row_.size()>2 else INK)
  y+=22.
 if n.get("blows",[]).is_empty():return
 y+=4.
 line(x,y-8.,r-x)
 tx("最近的命中",x,y+6.,12,FAINT)
 y+=26.
 var list:Array=n.blows.duplicate()
 list.reverse()
 for b in list:
  if y>box.end.y-10.:break
  tx("%.1f 秒"%b[0],x,y,12,FAINT)
  tx("%d 伤害"%b[1],x+62.,y,12,OWN if b[3] else HOSTILE)
  rtx("%.2f 米"%b[2],r,y,12,DIM)
  y+=18.
