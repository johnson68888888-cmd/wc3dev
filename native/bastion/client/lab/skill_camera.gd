# All camera tracks are functions of the cast clock. Dragging offsets the track even while paused.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Motion=preload("res://skills/motion.gd")
const Shots=preload("res://lab/skill_shots.gd")
const Scenes=preload("res://lab/skill_scenes.gd")
const Prefs=preload("res://ui/prefs.gd")
const UP=Vector3.UP
var orbit:=Vector2.ZERO
var pan:=Vector2.ZERO
var scale_by:=1.
var aim:Vector3
var far:float
var yaw:float
var pitch:float
var pulse:float
var flash:float
var reduced:=false
var menu
var inset:=Vector2.ZERO

func reset()->void:
 orbit=Vector2.ZERO
 pan=Vector2.ZERO
 scale_by=1.

func hit(time:float,weight:float)->void:
 if time<0. or time>.43:return
 pulse=maxf(pulse,exp(-time*10.)*weight)

func place(target:Vector3,dist:float,degrees:float,bearing:float)->void:
 aim=target
 far=dist
 pitch=deg_to_rad(degrees)
 yaw=deg_to_rad(bearing)

func track(key:String,p:Vector3,q:Vector3,t:float,stage,still:=false)->void:
 pulse=0.
 flash=0.
 match key:
  "pillar":solar(q,t)
  "tide":breaker(p,q,t)
  "rain":swords(q,t)
  "storm":thunder(p,q,t)
  "quake":strike(p,q,t)
  "gravity":gravity(p,q,t)
  "aegis":shield(p,q,t)
  "bloom":garden(p,q,t)
  "sunshot":archery(p,q,t)
  "chains":drag(p,q,t)
  "current":
   var a:=smoothstep(-.19,.56,t)
   var b:=smoothstep(.41,2.89,t)
   place(p.lerp(q,.391+.104*a+.037*b)+Vector3(0.,.746,1.338+.17*b),
    9.281+.614*a+.19*b,36.4-2.3*a+.7*b,-3.16+5.9*a+2.1*b)
   for j in 4:hit(t-Book.stops(j),.177)
  "dash","ink":
   var a:=smoothstep(-.21,.571,t)
   var b:=smoothstep(Book.RUN-.12,Book.RUN+.73,t)
   var actor:=p.lerp(q,Book.sprint(t))
   place(actor+Vector3(-.123-1.023*a+.996*b,1.+.544*Book.leap(t),0.),
    4.18+.521*a+.51*b,6.9-a*4.1+b*5.,-9.+a*15.9+b*17.)
   hit(t-Book.AIR-Book.DASH_JUMP,.069)
  _:
   if still:place(UP*.78,5.84,25.,19.)
   elif key in Book.AURAS:preload("res://lab/aura_preview.gd").frame(self,t+Book.aura_data.preview.hit)
   elif key in Scenes.Arts.EXTRA:Scenes.frame(self,key,p,q,t)
   elif Book.ROWS[key].has("section"):preload("res://lab/retinue/lens.gd").direct(self,key,p,q,t)
   else:Shots.frame(self,key,p,q,t)
 inset=Vector2.ZERO
 var offset:=key in Motion.SET or key in Shots.Score.KEYS or key in Book.AURAS or key in Scenes.Arts.EXTRA
 if key in Book.ROWS and Book.ROWS[key].has("section"):offset=true
 if offset and menu and not menu.bare and menu.tall>0.:
  var left:=clampf((menu.LEFT+16.)/maxf(1.,menu.wide),.0,.29)
  inset=Vector2(-left*.5*menu.wide/menu.tall,-.057)
  far*=1.+left*.74
 apply_lens(Scenes.Rewind.motion(t) if key=="rewind" else t,q,stage)

func strike(p:Vector3,q:Vector3,t:float)->void:
 var leap:=smoothstep(-.83,-.16,t)
 var land:=smoothstep(-.13,.13,t)
 var out:=smoothstep(-.025,.54,t)
 var cool:=smoothstep(.57,2.91,t)
 var centre:=Motion.leap(p,q,t)+UP*(1.04-.39*land)
 centre=centre.lerp(q+UP*1.18,smoothstep(-.32,.11,t))+UP*.62*out
 place(centre,5.47+3.21*leap+5.16*out+1.83*cool,10.-6.*leap+17.*out+12.*cool,24.-38.*leap-27.*out-16.*cool)
 hit(t,1.)
 hit(t-Book.ROWS.quake.after[0],.57)

func gravity(p:Vector3,q:Vector3,t:float)->void:
 var end:float=t-Book.ROWS.gravity.after[0]
 var gather:=smoothstep(-.493,.37,t)
 var close:=smoothstep(-.72,-.061,end)
 var release:=smoothstep(-.046,.337,end)
 var ebb:=smoothstep(.36,1.89,end)
 var aim_at:=p.lerp(q,.45+.55*gather)+UP*(1.27+.66*gather-.96*ebb)
 place(aim_at,11.+2.34*gather-5.64*close+8.19*release+1.08*ebb,
  13.-7.*gather+6.*close+9.*release,13.+36.*smoothstep(-.61,2.54,t)+4.7*release)
 hit(t,.28)
 hit(end,.95)

func shield(p:Vector3,q:Vector3,t:float)->void:
 var enter:=smoothstep(-.55,.22,t)
 var end:float=t-Book.ROWS.aegis.after[-1]
 var breakage:=smoothstep(-.07,.39,end)
 var spin:=smoothstep(-.63,2.95,t)
 var at:=p.lerp(q,.09+.91*enter)+UP*(1.08+.54*enter)
 place(at,5.91+4.76*enter+1.87*breakage,5.9+7.*spin,23.-47.*spin)
 for beat in Book.ROWS.aegis.after:hit(t-beat,.29)
 hit(end,.64)

func garden(p:Vector3,q:Vector3,t:float)->void:
 var raise:=smoothstep(-.64,.32,t)
 var full:=smoothstep(.29,1.61,t)
 var settle:=smoothstep(2.19,4.14,t)
 var spot:=p.lerp(q,.37+.63*raise)+UP*(.56+.73*raise-.39*settle)
 place(spot,7.71-1.87*raise+4.44*full+2.31*settle,17.-8.1*raise+21.*full+6.*settle,24.-20.*raise-29.*full-16.*settle)

func archery(p:Vector3,q:Vector3,t:float)->void:
 var row:Dictionary=Book.ROWS.sunshot
 var u:=smoothstep(-row.hit,row.launch,t)
 var travel:=smoothstep(row.launch-.14,row.after[-1]+.041,t)
 var loose:=smoothstep(row.launch-.08,row.launch+.132,t)
 var arrival:=smoothstep(.119,row.after[-1]+.23,t)
 var recover:=smoothstep(.37,1.91,t)
 var along:=.036+.018*u+.378*loose+.375*travel+.167*arrival
 var at:=p.lerp(q,along)+UP*(1.046+.26*u+.35*recover)
 place(at,4.55-1.21*u+8.94*loose-5.23*arrival+5.61*recover,
  3.+9.*loose-7.*arrival+15.*recover,40.-43.*u-34.*travel-17.*recover)
 hit(t-row.launch,.27)
 hit(t-row.after[-1],.62)

func drag(p:Vector3,q:Vector3,t:float)->void:
 var row:Dictionary=Book.ROWS.chains
 var reach:=smoothstep(row.launch-.143,.021,t)
 var drag_back:=smoothstep(row.after[0]-.072,row.after[1]+.023,t)
 var release:=smoothstep(row.after[1],row.after[1]+1.13,t)
 var catch:=smoothstep(-.017,.31,t)-smoothstep(row.after[0]-.1,row.after[0]+.34,t)
 var at:=p.lerp(q,.077+.49*reach-.46*drag_back+.332*catch)+UP*1.087
 var distance:=5.36+5.8*reach-4.94*drag_back+2.21*release-5.81*catch
 place(at,distance,8.31+6.*reach+7.*release-6.*catch,26.-52.*reach+48.*drag_back)
 hit(t,.39)
 hit(t-row.after[0],.31)
 hit(t-row.after[1],.63)

func solar(q:Vector3,t:float)->void:
 var end:float=t-Book.ROWS.pillar.after[0]
 var a:=smoothstep(-.29,1.24,t)
 var b:=smoothstep(-.56,-.14,end)
 var c:=smoothstep(-.04,.68,end)
 var d:=smoothstep(1.05,2.16,end)
 var centre:=q+UP*(2.04+.29*a-1.16*b+1.57*c-.67*d)+Vector3.BACK*(.34-.39*b)
 var settle:=smoothstep(.32,.83,end)
 centre+=UP*(.149*(1.-b)-.213*b*(1.-c)-.14*settle)+Vector3.BACK*(.127*a*(1.-b)-.234*c)
 place(centre,12.31+.76*a+1.39*b+2.*c+.79*settle+2.7*d,13.-2.4*a-6.4*b+.6*c,82.+11.*a+4.*b-8.*c)
 hit(t,.72)
 hit(t-.54,.49)
 hit(t-1.14,.37)
 hit(t-1.449,.398)
 hit(end,1.)
 if end>=-.14 and end<-.066:flash=-.99
 if end>=-.066 and end<0.:flash=.937-.061*smoothstep(-.056,-.009,end)

func breaker(p:Vector3,q:Vector3,t:float)->void:
 var a:=smoothstep(-1.12,-.68,t)
 var b:=smoothstep(-.863,-.571,t)
 var c:=smoothstep(Book.RELEASE-.009,-.006,t)
 var d:=smoothstep(-.01,.367,t)
 var e:=smoothstep(.32,.824,t)
 var g:=smoothstep(1.656,3.19,t)
 var centre:=p+Vector3(.265,1.37+1.91*a,0.)
 centre=centre.lerp(p.lerp(q,.507)+UP*1.973,b)
 centre=centre.lerp(q+Vector3(-.869,1.598,0.),c)
 centre=centre.lerp(q+Vector3(-.911,1.769,0.),d)
 centre=centre.lerp(q+Vector3(-.933,3.427,0.),e)-UP*1.94*g
 var span:=6.42+.17*a+4.83*b-3.617*c+4.372*d+3.51*e+2.956*g
 var fly:=smoothstep(-.427,-.303,t)*(1.-smoothstep(-.249,-.016,t))
 span-=.577*fly
 centre+=Vector3(.219,.263,0.)*fly
 var angle:=7.-9.*a+7.*b+5.*c+19.*d-22.*e+6.*g
 place(centre,span,angle,12.-17.*a+9.*b+12.*c+5.*d+14.*e+5.*g)
 hit(t,.41)

func swords(q:Vector3,t:float)->void:
 var end:float=t-Book.ROWS.rain.after[0]
 var zoom:=smoothstep(-.35,-.084,end)
 var strike:=smoothstep(-.047,.39,end)
 var release:=smoothstep(.33,1.57,end)
 var a:=smoothstep(-.25,.63,t)
 var b:=smoothstep(.612,1.51,t)
 var c:=float(t>=1.793)
 var draw:=smoothstep(-.44,-.235,end)
 if t<.62:
  place(q+Vector3(-.548-1.051*a,3.819-3.007*a,0.),19.43-2.27*a,4.-6.1*a,154.+7.*a)
 else:
  var shift:=Vector3(.737-.427*b,.611+.546*b,0.)*(1.-c)
  var y:=4.196*c+.278*draw-1.947*zoom-.526*strike
  var v:=8.021-.64*b+7.209*c-7.69*zoom+2.819*strike+1.36*smoothstep(.209,.368,end)+5.07*release
  place(q+shift+UP*y,v,3.+2.4*b-7.1*c+6.1*zoom+5.1*release,181.46+2.39*b-6.85*c+5.*zoom-7.*release)
 hit(t,.176)
 hit(t-.632,.136)
 hit(end,1.)
 if end>=-.032 and end<0.:flash=.998
 if end>=0. and end<.032:flash=-.97

func thunder(p:Vector3,q:Vector3,t:float)->void:
 var beats:Array=Book.ROWS.storm.after
 var end:float=t-beats[-1]
 var a:=smoothstep(-.008,.724,t)
 var b:=smoothstep(.282,1.114,t)
 var c:=smoothstep(.248,1.052,end)
 var frame:float=t-beats[2]
 if end<-.284:
  var fast:=smoothstep(-.026,.237,t)
  var z:=.18-.83*a+.77*b
  var y:=1.043-.591*fast-.497*a-.117*b+.163*smoothstep(.71,.916,t)
  var aim_at:=p.lerp(q,.241+.293*fast+.231*a-.073*b)+UP*y+Vector3.BACK*z
  place(aim_at,5.39+8.72*a+3.53*b,5.1+5.88*fast+7.54*a+17.11*b,-62.-27.*fast-.91*a+1.63*b)
 else:
  var shock:=.593*smoothstep(-.06,.055,end)+.407*smoothstep(.145,.932,end)
  var centre:=q+UP*(1.589+.543*shock+.169*c)+Vector3.RIGHT*(.809+.37*shock)
  place(centre,7.43+1.23*shock+3.96*c,.73+1.016*shock+3.74*c,-19.7-1.73*shock-4.03*c)
 hit(t,.21)
 hit(t-beats[0],.31)
 hit(t-beats[1],.31)
 hit(frame,.39)
 hit(end,.398)
 if frame>=-.027 and frame<.01:flash=.823
 if frame>=.01 and frame<.046:flash=-.91

func apply_lens(t:float,q:Vector3,stage)->void:
 var lens:Camera3D=stage.lens
 if reduced or not Prefs.of("shake"):
  flash=0.
  pulse=0.
 if stage.host.calm:pulse=0.
 var a:=clampf(pitch+orbit.y,-.14,1.47)
 var b:=yaw+orbit.x
 var span:=far*scale_by
 var shift:=Vector3(-pan.x,pan.y,0.).rotated(UP,b)*span
 var shake:=Vector3(sin(t*193.+.2),sin(t*147.+.8),0.)*pulse*.009*span
 var space:=Vector3(inset.x,cos(a)*inset.y,-sin(a)*inset.y).rotated(UP,b)
 var spot:=aim+shift+shake+space*span*2.*tan(deg_to_rad(lens.fov)*.5)
 var eye:=spot+Vector3(sin(b)*cos(a),sin(a),cos(b)*cos(a))*span
 eye.y=maxf(.19,eye.y)
 lens.look_at_from_position(eye,spot,UP)
 stage.sync(q+UP*.48,pulse,flash,t,span)
