# The two strips at the top and the wave's dial between them.
extends "res://console/reports.gd"
const SPEEDS=[.5,1.,2.,3.,5.]
@onready var SKY:=[tr("晴"),tr("雨"),tr("雪"),tr("雾")]
@onready var WINDS:=[tr("微风"),tr("和风"),tr("强风"),tr("烈风")]
const SKY_KEYS=["clear","rain","snow","fog"]

func plus_minus(v:float)->String:
 return "+%d"%v if v>=0 else str(int(v))

func income_note(kind:int)->Dictionary:
 var head:String=[tr("金币"),tr("木材")][kind]
 var stock:float=[state.gold,state.wood][kind]
 var top_up:float=state.income[2+kind]
 var rows:=[]
 var sums:={}
 for b in state.sites:
  if not b.own or b.progress<1.:continue
  var d:=design(b)
  var n:float=d.income[kind]
  if n<=0:continue
  var id:=Vector2i(b.k,b.tier)
  var had:Array=sums.get(id,[0,0.])
  sums[id]=[had[0]+1,had[1]+n,d.name]
 var known:=0.
 for key in sums:
  var label:String=sums[key][2]
  rows.append(["%s ×%d"%[label,sums[key][0]] if sums[key][0]>1 else label,"+%s"%measure(sums[key][1])])
  known+=sums[key][1]
 var rest:float=state.income[kind]-known
 if rest>0.:rows.append([tr("伐木场采伐、据点与加成") if kind else tr("据点与加成"),"+%s"%measure(rest)])
 var full:bool=stock>=top_up
 return {"t":tr("{0} · 每 {1} 秒 {2}").format([head,int(rules.income),plus_minus(state.income[kind])]),
  "sub":tr("库存 {0} / {1}").format([int(stock),int(top_up)]),
  "tone":EMBER if full else DIM,
  "lines":[tr("仓储已满，暂停入库") if full else tr("建造物资仓库可提高上限")],"rows":rows,"foot":tr("点击循环定位产金建筑") if kind==0 \
   else tr("点击循环定位伐木场")}

# [id, icon, value, extra, ink, help]
func stock_rows()->Array:
 var drill:bool=state.heavy or state.matchup>0
 var rows:=[["seek_gold","gold",str(int(state.gold)),plus_minus(state.income[0]),EMBER if state.gold>=state.income[2]
  else INK,null],
  ["seek_wood","wood",str(int(state.wood)),plus_minus(state.income[1]),EMBER if state.wood>=state.income[3] else INK,
   null]]
 if drill:rows.append(["all","pop",str(int(state.allies)),"",INK,{"t":tr("守军"),"lines":[tr("演练部队不受人口限制")],
  "foot":tr("点击全选士兵")}])
 else:
  var tight:bool=state.pop[0]>=state.pop[1]
  rows.append(["seek_pop","pop","%d/%d"%state.pop,"",WARM if tight else INK,{"t":tr("人口 / 上限"),
   "sub":"%d / %d"%state.pop,
   "lines":[tr("人口已满，建造民居提高上限") if tight else tr("训练中的士兵已经计入")],"foot":tr("点击循环定位民居 / 兵营")}])
 rows.append(["seek_foe","zombie",str(int(state.foes)),"",INK,{"t":tr("存活僵尸") if state.company.wave \
  or drill else tr("发现的敌军"),
  "lines":[tr("场上正在活动的敌人")],"foot":tr("点击定位离基地最近的威胁")}])
 rows.append(["block","kills",str(int(state.kills)),"",INK,{"t":tr("击杀"),"lines":[tr("你的军队击杀的敌人总数")],
  "rows":[[tr("阵亡士兵"),int(state.deaths)]]}])
 var g:Dictionary=state.grid
 if g.made>0 or g.asked>0:rows.append(["block","status:overdrive","%d/%d"%[g.asked,g.made],"",
  EMBER if g.cut>0 else INK,null])
 var hurt:int=state.console.bill[3]
 if hurt>0:rows.append(["seek_hurt","repair",str(hurt),"",WARM,{"t":tr("受损建筑"),"lines":[tr("点击循环定位")]}])
 return rows

# Who gives current and who takes it, and in which order they go dark.
func grid_note(g:Dictionary)->Dictionary:
 var rows:=[]
 var kinds:={}
 var ours:=0
 for b in state.sites:
  if b.own and b.mech!=null and b.progress>=1.:kinds.get_or_add(int(b.k),[]).append(b.mech)
 for k in kinds:
  var all:Array=kinds[k]
  var on:=all.filter(func(m):return not m.off)
  if all[0].power>0:ours+=int(all[0].power)*all.size()
  var dark:=on.filter(func(m):return not m.run).size()
  rows.append(["%s ×%d%s"%[rules.buildings[k].name,all.size(),tr("（缺电 {0}）").format([int(dark)]) if dark else ""],
   plus_minus(all[0].power*on.size())])
 if g.made>ours:rows.push_front([tr("苍穹能源圣殿"),plus_minus(g.made-ours)])
 return {"t":tr("电力"),"sub":tr("发电 {0} · 耗电 {1}").format([int(g.made),int(g.asked)]),
  "tone":EMBER if g.cut>0 else DIM,"rows":rows,
  "lines":[tr("停机顺序：超载装置、维修站、电网、机械塔、护盾塔")] if g.cut>0 else []}

func stock_strip()->void:
 left_side()
 var rows:=stock_rows()
 var w:=18.
 for r in rows:w+=28.+width_of(r[2],17,numbers)+(5.+width_of(r[3],10,numbers) if r[3]!="" else 0.)+18.
 var sky_w:=weather_width()
 strip(7,w+sky_w)
 var x:=25.
 for r in rows:
  var end:=x+28.+width_of(r[2],17,numbers)
  var box:=Rect2(x-5,4,end-x+10.+(5.+width_of(r[3],10,numbers) if r[3]!="" else 0.),30)
  var hot:bool=box.has_point(pointer) and r[0]!="block"
  if r[5]==null and (game.qa or box.has_point(pointer)):
   r[5]=grid_note(state.grid) if r[0]=="block" else income_note(int(r[0]=="seek_wood"))
  note(r[0],box,[r[5]] if r[5]!=null else [])
  if hot:
   draw_rect(box,Color(GOLD,.14))
   rim(box,Color(GOLD,.45))
  if r[1]=="zombie":
   var art:=portrait_art(false,Ids.unit("walker-a"))
   tile(art[0],int(art[1]),int(art[2]),int(art[3]),Rect2(x,8,21,21))
  elif r[1].begins_with("status:"):mark(r[1],Rect2(x+1,8,20,20),r[4])
  elif r[1]=="repair":mark("repair",Rect2(x+1,8,20,20),WARM)
  else:icon(r[1],Rect2(x-1,7,24,24))
  tx(r[2],x+28,18.5,17,LIGHT if hot else r[4],numbers)
  if r[3]!="":tx(r[3],end+5,20,10,UP,numbers)
  x=end+(5.+width_of(r[3],10,numbers) if r[3]!="" else 0.)+18.
 if sky_w>0.:weather(x)

func wind_band(v:float)->int:
 return 0 if v<.2 else (1 if v<.45 else (2 if v<.7 else 3))

func weather_width()->float:
 if state.trip==null:return 0.
 return 64.+width_of(SKY[int(state.trip.sky)],12)+wind_width()+(8.+width_of(tr("寒冷"),12) if state.trip.cold else 0.)+24.

# The widest word, so the strip keeps its size while the wind turns.
func wind_width()->float:
 return WINDS.map(func(s):return width_of(s,12)).max()

func weather(x:float)->void:
 rule(x-4,9,0,20)
 var sky:=int(state.trip.sky)
 var w:Dictionary=state.console.wind
 var c:=Vector2(x+13,18.5)
 sky_glyph(sky,c)
 tx(SKY[sky],x+22,18.5,12,INK)
 var row:Dictionary=rules.climateMap.weather[sky].duplicate()
 row.zSpd=w.speed
 row.sight=w.sight
 var tips:=[]
 for a in [["zSpd",tr("僵尸移速 ×{0}")],["sSpd",tr("士兵移速 ×{0}")],["sight",tr("我方索敌范围 ×{0}")],["zSee",
  tr("僵尸发现士兵范围 ×{0}")],["fireSpread",
  tr("火势蔓延概率 ×{0}")],["fireBurn",tr("树木燃烧时间 ×{0}")],["fireHeat",tr("建筑受热 ×{0}")]]:
  if row[a[0]]!=1.:tips.append(a[1].format([measure(row[a[0]])]))
 note("block",Rect2(x+2,4,21+width_of(SKY[sky],12),30), \
  [{"t":tr("天气：{0}").format([SKY[sky]]),"lines":tips if not tips.is_empty() \
  else [tr("无特殊影响")]}])
 x+=30.+width_of(SKY[sky],12)
 if state.trip.cold:
  tx(tr("寒冷"),x-2,18.5,12,Color("#8fd8ff"))
  note("block",Rect2(x-4,4,6+width_of(tr("寒冷"),12),30),[{"t":tr("寒冷"),"lines":[tr("寒夜：未燃烧的僵尸移速 ×{0}").format([
   measure(rules.climateMap.cold)])]}])
  x+=8.+width_of(tr("寒冷"),12)
 # The wind blows along its bearing, turned with the camera.
 var dir:=Vector2(sin(w.yaw),cos(w.yaw)).rotated(map_view.bearing)
 var side:=dir.orthogonal()
 var tint:=Color(INK,.35+.65*w.force)
 c=Vector2(x+7,18.5)
 draw_colored_polygon(PackedVector2Array([c+dir*6.,c-dir*5.+side*4.5,c-dir*2.,c-dir*5.-side*4.5]),tint)
 var band:=wind_band(w.force)
 tx(WINDS[band],x+18,18.5,12,INK)
 var trend:=0
 if w.peak!=null:trend=int(signf(w.peak[1])) if absf(w.peak[1])>.02 else 0
 if trend!=0:
  var q:=Vector2(x+26.+width_of(WINDS[band],12),18.5)
  draw_colored_polygon(PackedVector2Array([q+Vector2(-4,3.*trend),q+Vector2(4,3.*trend),q-Vector2(0,4.*trend)]),INK)
 var ahead:=tr("未来一分钟风力平稳")
 if w.rise!=null:ahead=tr("{0} 秒后：{1}").format([int(w.rise[0]),WINDS[int(w.rise[1])]])
 elif w.peak!=null:ahead=tr("{0} 秒后阵风达峰（{1}）").format([int(w.peak[0]),[tr("更弱"),tr("相近"),tr("更强")][trend+1]])
 note("block",Rect2(x-3,4,38+wind_width(),30),
  [{"t":tr("风"),"lines":[tr("{0}（强度 {1}%）").format([WINDS[band],roundi(w.force*100.)]),
  tr("箭头指向风吹去的方向：火顺风蔓延更快，逆风更慢"),ahead]}])

func sky_glyph(sky:int,c:Vector2)->void:
 if sky==0:
  sun_mark(c,INK)
  return
 if sky==3:
  for i in 4:draw_line(c+Vector2(-6+i%2*2,-5+i*3.3),c+Vector2(5+i%2*2,-5+i*3.3),INK,1.3,true)
  return
 if sky==2:
  for i in 3:
   var v:=Vector2.from_angle(PI*i/3.+PI*.5)*6.
   draw_line(c-v,c+v,INK,1.2,true)
  return
 for p in [[-3.,-1.,3.2],[1.,-2.5,4.],[4.,-.5,2.8]]:draw_circle(c+Vector2(p[0],p[1]),p[2],INK,true,-1.,true)
 for i in 3:draw_line(c+Vector2(-3.5+i*3.5,4),c+Vector2(-5.+i*3.5,7.5),Color("#8fd8ff"),1.2,true)

# Left edge of the control strip.
func control_strip()->float:
 right_side()
 var w:=24.+SPEEDS.size()*30.+39.+4*27.+44.
 var x:=1593.-w
 strip(x,w)
 x+=10.
 var pause:=Rect2(x,7,29,24)
 note("pause",pause,[{"t":tr("继续") if game.paused else tr("暂停"),"key":key_of("pause")}])
 plate(pause,pause.has_point(pointer),game.paused)
 var ink:=LIGHT if game.paused else INK
 for i in 2:draw_rect(Rect2(x+10+i*6,13,3,12),ink)
 x+=31.
 x=segments(x,range(SPEEDS.size()).map(func(i):return ["speed%d"%i,["0.5×","1×","2×","3×","5×"][i], \
  38. if i==0 else 30.,{"t":tr("{0} 倍速").format([measure(SPEEDS[i])])}]),-1 if game.paused else game.speed)
 x+=1.
 x+=3.
 var tools:=[["roam","control:watch",roving,{"t":tr("观战镜头"),"lines":[tr("自动转向战况激烈处，移动镜头退出")]}],
  ["audio","control:mute" if map_view.muted else "control:sound",map_view.muted,
   {"t":tr("恢复声音") if map_view.muted else tr("静音")}],
  ["full","control:full",false,{"t":tr("全屏"),"key":"F11"}],
  ["messages","control:messages",chronicle_open,{"t":tr("消息记录 · 侦察与敌情"),"key":key_of("messages"),
   "lines":[tr("最近的战报，点击可定位")]}]]
 for a in tools:
  icon_btn(a[0],a[1],Rect2(x,7,24,24),a[2],[a[3]])
  x+=27.
 chip("menu",tr("菜单"),Rect2(x,7,42,24),false,[{"t":tr("战役菜单"),"key":"Esc","rows":[[tr("保存"),key_of("save")],
  [tr("读取"),key_of("load")]]}])
 return 1593.-w

func top()->void:
 stock_strip()
 var edge:=control_strip()
 middle()
 mid_low=135.
 wave_info()
 var fight:bool=state.trial or state.war.mode>0
 if fight:
  chip("retry",tr("重置演练"),Rect2(757,72,86,24))
  mid_low=104.
 elif state.company.wave and not state.company.watch:call_wave()
 bosses()
 avoid_plate=window_box(Rect2(575,0,450,mid_low))
 if game.paused and not game.dialog:
  notice(tr("按 {0} 开始演练").format([key_of("pause")]) if fight and not state.step else tr("已暂停"),mid_low+12.,14,LIGHT)
  mid_low+=28.
 deputy_controls(edge-8.)

func call_wave()->void:
 var w:=width_of(tr("提前来袭"),11)+46.
 var box:=Rect2(800.-w*.5,125,w,20)
 if state.heavy:box.position.y=66
 elif state.company.columns.size()>1:box.position.y=80
 var can:bool=state.company.canSkip
 note("skip" if can else "block",box,[{"t":tr("提前来袭"),"key":key_of("skip"),
  "lines":[tr("下一波尸潮立即进攻") if can else tr("上一波还在进场，稍后再叫")]}])
 capsule(box,can and box.has_point(pointer))
 mark("callWave",Rect2(box.position+Vector2(9,3),Vector2(13,13)),INK if can else FAINT)
 tx(tr("提前来袭"),box.position.x+27,box.position.y+10,11,INK if can else FAINT)
 mid_low=box.end.y+8.

func notice(words:String,y:float,n:int,col:Color)->void:
 var w:=width_of(words,n,title)*.5+40.
 across(Rect2(800.-w,y-n,w,n*2.),Color(.03,.025,.02,0.),Color(.03,.025,.02,.72))
 across(Rect2(800.,y-n,w,n*2.),Color(.03,.025,.02,.72),Color(.03,.025,.02,0.))
 tx(words,800,y,n,col,title,true)

# One wide bar per great enemy in sight: the plague king and the lords that woke.
func bosses()->void:
 var list:=[]
 var king=state.console.king
 if king!=null:list.append([king.k,king.hp/king.max,"%d / %d"%[ceili(king.hp),king.max],"",king.p])
 for a in state.ancients:
  if a.ally or not a.active and state.matchup==0:continue
  var moves:Array=rules.wild.fire if a.kind=="core:caldera" else rules.wild.stag
  list.append([a.k,a.hp,"%d%%"%ceili(a.hp*100.),moves[a.slot].name if a.slot>=0 else "",a.p])
 for i in mini(2,list.size()):
  var b:Array=list[i]
  var y:=mid_low+4.
  var name_text:String=rules.units[b[0]].name
  portrait(false,int(b[0]),Rect2(575,y,28,28))
  tx(name_text,611,y+8,21,LIGHT,brush)
  if b[3]!="":tx(b[3],619+width_of(name_text,21,brush),y+9,12,EMBER,title)
  rtx(b[2],1025,y+9,12,INK,numbers)
  gauge(Rect2(610,y+18,415,10),b[1],FOE)
  for t in [.3,.6]:draw_rect(Rect2(610+415*t,y+18,1.4,10),Color(0,0,0,.8))
  note("recall%d_%d"%[roundi(b[4][0]*2),roundi(b[4][1]*2)],Rect2(575,y,450,30),[{"t":name_text,
   "sub":tr("生命 {0}").format([b[2]]),
   "foot":tr("点击定位")}])
  mid_low+=38.
