# Draw damage, selection and placement hints on a separate layer to keep panels cached.
extends Control
const Prefs=preload("res://ui/prefs.gd")
const Ids=preload("res://identity.gd")
const MOST=48
const RISE=1.4
# Camera distance up to which numbers keep their full size.
const NEAR=50.
# Ordinary, critical, dodged, upgraded.
const LIFE=[.8,1.2,.8,2.]
const POP=[0.,.25,0.,.35]
const TYPE=Color("#cfc4ae")
@onready var evasion:=tr("闪避")
var world
var ui
var numbers:=[]
# Placement: what the note said last and what it says.
var note:=[]
var shadow:=Color(0,0,0,.85)

func prepare(host)->void:
 world=host
 mouse_filter=Control.MOUSE_FILTER_IGNORE
 set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func clear()->void:
 numbers.clear()
 queue_redraw()

# One label adds up what the same blow does to the same body for a while. Close labels spread sideways, then upwards.
func label(key:int,kind:int,p:Vector3,value:float,share:float,words:String,ink:Color)->void:
 if kind<2:
  for l in numbers:
   if l.key==key and l.kind==kind and l.age<.6:
    l.value+=value
    l.share+=share
    l.life=maxf(l.life,l.age+LIFE[kind])
    return
 var used:=0
 for l in numbers:
  if l.slot<30 and Vector2(l.p.x-p.x,l.p.z-p.z).length_squared()<2.25:used|=1<<l.slot
 var slot:=0
 while slot<30 and used>>slot&1:slot+=1
 if numbers.size()>=MOST:numbers.pop_front()
 numbers.append({"key":key,"kind":kind,"p":p,"value":value,"share":share,"words":words,"ink":ink,"slot":slot,"age":0.,
  "life":LIFE[kind]})

func strike(wounds:Array)->void:
 for w in wounds:
  if not Prefs.of("critText" if w[5] and w[6]>=0 else "dmgText"):continue
  var at:=Vector2(w[1],w[2])
  if w[6]<0:
   label(0,2,Vector3(at.x,world.elevation(at)+1.9,at.y),0.,0.,evasion,ui.DIM)
   continue
  var d:Dictionary=world.rules.units[int(w[6])]
  var ink:Color=ui.INK
  if d.get("wild","core:none")!="core:none" or d.hp>=2000.:ink=Color("#b54dff")
  elif d.body>.6:ink=ui.GOLD
  elif d.speed>=4.:ink=ui.WARM
  if w[5]:ink=ui.EMBER
  label(int(w[0]),1 if w[5] else 0,Vector3(at.x,world.elevation(at)+minf(d.height,4.)*.75+.4,at.y),w[3],w[4],"",ink)

# A forge upgrade over the hero.
func cheer(p:Vector2,words:String)->void:
 label(0,3,Vector3(p.x,world.elevation(p)+2.4,p.y),0.,0.,words,Color("#f0c674"))

func _process(delta:float)->void:
 if ui==null:ui=world.get_parent().hud
 var shown:bool=not numbers.is_empty() or ui.drag or ui.placing>=0 or ui.follow_on() or about()
 for l in numbers:l.age+=delta
 numbers=numbers.filter(func(l):return l.age<l.life)
 if shown or had:queue_redraw()
 had=shown
var had:=false

func _draw()->void:
 if ui==null or world.get_parent().mode!="battle":return
 if not ui.clear_view:
  for l in numbers:number(l)
 if ui.drag and ui.boxing():
  var box:=Rect2(ui.origin,ui.pointer-ui.origin).abs()
  draw_rect(box,Color("#9fd36b14"))
  draw_rect(box,Color("#9fd36b"),false,.8333)
 if ui.placing>=0 and ui.on_field(ui.pointer) and not world.get_parent().dialog:tip()
 elif about():about_site(world.get_parent().controls.under)
 if ui.follow_on() and not ui.clear_view:
  # Below the wave clock and its call button, which would cover it at the web's height.
  var w:float=ui.width_of(tr("跟随"),10)+20.
  var pill:=Rect2((size.x-w)*.5,184.,w,19.)
  var round_box:=StyleBoxFlat.new()
  round_box.bg_color=Color(14/255.,12/255.,10/255.,.88)
  round_box.border_color=Color(ui.GOLD,.55)
  round_box.set_border_width_all(1)
  round_box.set_corner_radius_all(10)
  draw_style_box(round_box,pill)
  words_at(tr("跟随"),Vector2(size.x*.5,pill.get_center().y),10,Color("#f0c674"),ui.body)

func about()->bool:
 var hands=world.get_parent().controls
 return not hands.under.is_empty() and not ui.drag and not ui.clear_view and Time.get_ticks_msec()>hands.hush

@onready var MATERIALS:={"wood":tr("木"),"stone":tr("石"),"flesh":tr("血肉"),"metal":tr("金属")}
func about_site(b:Dictionary)->void:
 var d:Dictionary=ui.plan_for(b.k,b.tier)
 var lines:=[]
 if b.progress<1.:lines.append(tr("建造中 {0}%（剩余 {1} 秒）").format([floori(b.progress*100.),"%.1f"%b.buildLeft]))
 if b.winter>0:lines.append(tr("凛冬升级中（剩余 {0} 秒）").format(["%.1f"%b.upgradeLeft]))
 if d.uid=="core:gate":lines.append(tr("我方可过，敌人当墙"))
 lines.append(tr("生命 {0} / {1}").format([ceili(b.hp),int(b.max)]))
 if d.has("material"):lines.append(tr("材质 {0}").format([MATERIALS[d.material]]))
 if d.flammable<=0.:lines.append(tr("不可燃"))
 else:
  lines.append(tr("火情 燃烧中（预计剩余 {0} 秒）").format(["%.1f"%b.burnLeft]) if b.burning else tr("火情 受热 {0}%").format([
   roundi(b.heat*100.)]))
  lines.append(tr("易燃度 {0}%").format([roundi(d.flammable*100.)]))
 if b.follow!=null:lines.append(tr("集结点跟随单位"))
 var name_text:String=d.name if b.own else (tr("敌方 · {0}") if b.hostile else tr("盟军 · {0}")).format([d.name])
 panel(name_text,lines.map(func(s):return [s,TYPE]))

func words_at(s:String,middle:Vector2,n:int,ink:Color,font:Font)->void:
 var p:=middle+Vector2(-font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,n).x*.5,n*.35)
 draw_string(font,p,s,HORIZONTAL_ALIGNMENT_LEFT,-1,n,ink)

func number(l:Dictionary)->void:
 var p:Vector3=l.p+Vector3.UP*RISE*l.age
 if world.cam.is_position_behind(p):return
 var fade:float=1.-pow(l.age/l.life,2.)
 var k:int=l.slot%5
 var at:Vector2=world.cam.unproject_position(p)+Vector2((k+1 if k%2==1 else -k)*.5*18.3,
  -floorf(l.slot/5.)*13.3)*clampf(NEAR/world.zoom,.5,1.)
 if at.x<-40. or at.x>size.x+40. or at.y<-20. or at.y>size.y:return
 var tall:=10.8
 var s:String=l.words
 var font:Font=ui.body
 if l.kind<2:
  # Larger the more of its life the blow took.
  var grow:=snappedf(lerpf(.8,1.8,clampf(l.share*2.,0.,1.)),.05)
  tall=20.*grow*.8 if l.kind==1 else 11.7*grow
  s=str(roundi(l.value))+("!" if l.kind==1 else "")
  font=ui.numbers
 elif l.kind==3:tall=18.3
 var pop:float=POP[l.kind]
 var big:=lerpf(1.8,1.,1.-pow(1.-l.age/pop,2.)) if l.age<pop else 1.
 # Seen from high up the numbers shrink with the bodies, or a big battle vanishes behind them.
 if l.kind<3:big*=clampf(NEAR/world.zoom,.5,1.)
 if Prefs.Words.english:tall=maxf(tall,11.)
 var wide:=font.get_string_size(s,HORIZONTAL_ALIGNMENT_LEFT,-1,roundi(tall)).x
 draw_set_transform(at,0.,Vector2.ONE*big)
 var foot:=Vector2(-wide*.5,0.)
 draw_string_outline(font,foot+Vector2(0,.8),s,HORIZONTAL_ALIGNMENT_LEFT,-1,roundi(tall),maxi(2,roundi(tall*.18)),
  Color(shadow,shadow.a*fade))
 draw_string(font,foot,s,HORIZONTAL_ALIGNMENT_LEFT,-1,roundi(tall),Color(l.ink,fade))
 draw_set_transform(Vector2.ZERO)

# Beside the pointer: what it is, how many of them, what they cost, and why not.
func tip()->void:
 var d:Dictionary=world.rules.buildings[ui.placing]
 var plan:Dictionary=world.signs.plan
 var list:PackedFloat32Array=plan.plots
 var n:=0
 for i in range(0,list.size(),4):n+=int(list[i+2]>0.)
 var row:=list.size()>4
 var title:String=d.name+(" ×%d"%n if row else "")
 var times:=maxi(1,n)
 var cost:=[]
 if d.gold>0:cost.append(tr("{0} 金").format([int((d.gold*times))]))
 if d.wood>0:cost.append(tr("{0} 木").format([int((d.wood*times))]))
 var lines:=[["   ".join(cost),TYPE]] if not cost.is_empty() else []
 if plan.reason!="" and (not row or n==0):lines.append([tr(plan.reason),ui.EMBER])
 if d.uid=="core:saw" and list.size()>0:
  var got:Vector2i=world.sim.grove(Vector2(list[0],list[1]))
  var rate:int=mini(int(d.saw[3]),floori(got.x/float(d.saw[2])))
  lines.append([tr("可用树木 {0} 棵，共 {1} 木 → 每 {2} 秒 +{3} 木").format([int(got.x),int(got.y),int(world.rules.income),
   int(rate)]),TYPE])
 if plan.reason=="" or row and n>0:
  lines.append([tr("左键放置，拖动定向，R 旋转，右键取消") if d.uid=="core:gate" else tr("左键放置，拖动成排建造，右键取消"),TYPE])
 panel(title,lines)

func panel(title:String,lines:Array)->void:
 var w:float=maxf(166.7,ui.width_of(title,13,ui.title)+24.)
 for l in lines:w=maxf(w,ui.width_of(l[0],11)+24.)
 var high:=38.+lines.size()*17.
 var at:Vector2=ui.pointer+Vector2(15.,15.)
 if at.x+w>size.x-6.:at.x=ui.pointer.x-15.-w
 # The console is drawn over this layer.
 if at.y+high>size.y-277.*ui.bar_fit()-6.:at.y=ui.pointer.y-15.-high
 var box:=Rect2(at.round(),Vector2(w,high))
 for i in 4:draw_rect(box.grow(1.+i*2.5),Color(0,0,0,.13))
 draw_polygon(PackedVector2Array([box.position,Vector2(box.end.x,box.position.y),box.end,Vector2(box.position.x,
  box.end.y)]),
  PackedColorArray([Color("#181411f7"),Color("#181411f7"),Color("#0a0908fa"),Color("#0a0908fa")]))
 draw_rect(box.grow(.5),Color.BLACK,false,1.)
 draw_rect(box.grow(-.5),Color(ui.GOLD,.6),false,1.)
 var x:=box.position.x+12.
 var y:=box.position.y+16.
 draw_string(ui.title,Vector2(x,y+4.6),title,HORIZONTAL_ALIGNMENT_LEFT,-1,13,ui.TITLE)
 y+=14.
 draw_line(Vector2(x,y),Vector2(box.end.x-12.,y),Color(ui.GOLD,.4),1.)
 var m:=Vector2(box.get_center().x,y)
 draw_colored_polygon(PackedVector2Array([m+Vector2(-2.5,0),m+Vector2(0,-2.5),m+Vector2(2.5,0),m+Vector2(0,2.5)]),
  ui.GOLD)
 y+=14.
 for l in lines:
  draw_string(ui.body,Vector2(x,y+4.),l[0],HORIZONTAL_ALIGNMENT_LEFT,-1,11,l[1])
  y+=17.
