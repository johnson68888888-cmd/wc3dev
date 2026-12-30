# Check the actual mesh positions submitted to the renderer, including the six-argument character API.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Arts=preload("res://skills/arts.gd")
const LAYERS=["faultlight","well","vault","sepals","sunhead","binding",
 "squall","dusting","funnel","lintel","mulch","mirror","remiges","redmoon",
 "copy//blademaster","wheel","foe_sword","soulthorn","vitriol","powder","staff","dial","pyre_cinders"]
# The casts that heroes and lords borrow, see CASTS in hero/effects.gd, stand ready from the start.
const LENT=["well","squall","dusting","funnel","lintel","mulch"]

static func check(qa,view,key:String)->void:
 match key:
  "quake":
   detail(qa,view)
   minimum_call(qa,view)
   hero_call(qa,view)
   fists(qa,view)
  "gravity":orbit(qa,view)
  "aegis":shield(qa,view)
  "bloom":mend(qa,view)
  "sunshot":flight(qa,view)
  "chains":hook(qa,view)

# Exercise the same distance and frustum checks as a cast. A new frame or a seek must clear the reservation.
static func detail(qa,view)->void:
 var bank=view.bank
 var eye:Camera3D=view.world.cam
 var forward:Vector3=-eye.basis.z
 var near:=eye.position+forward*4.
 var middle:=eye.position+forward*32.
 var far:=eye.position+forward*64.
 var away:=eye.position-forward*32.
 var height:=eye.get_viewport().get_visible_rect().size.y
 var limit:=height*.03/(4.*tan(deg_to_rad(eye.fov)*.5))
 var off_axis:=eye.position+(forward*.985+eye.basis.x*.38)*minf(limit,33.)
 for pass_id in 2:
  bank.begin()
  qa.verify(bank.use_lod(far,1.),"distant cast detail")
  for j in 3:bank.use_lod(away,1.)
  qa.verify(not bank.use_lod(middle,1.),"isolated cast detail "+str(pass_id))
  qa.verify(bank.use_lod(middle,1.)==(limit<32.),"projected spray density")
  qa.verify(not bank.use_lod(off_axis,1.),"near the edge of the frame")
  qa.verify(not bank.use_lod(near,1.),"foreground cast under load")
  bank.finish()

static func minimum_call(qa,view)->void:
 var bank=view.bank
 bank.begin()
 var keys:=Book.ROWS.keys()
 for i in keys.size():
  var key:String=keys[i]
  var row:Dictionary=Book.ROWS[key]
  bank.cast(key,view.goal,view.origin,row.radius*.76,row.hit+.077,981+i)
 bank.finish()
 for id in LAYERS:qa.verify(bank.live[id]>0,"missing character effect "+id)
 qa.verify(bank.live.ripples==0,"unprompted shield hit")
 qa.verify(not bank.overflow,"simultaneous character casts")
 bank.begin()
 bank.cast("quake",view.goal,view.origin,2.43,1.61,118,Color(.7,.5,1.),1.61)
 bank.finish()
 var mark:MultiMesh=bank.lists.faultlight
 var xf:=mark.get_instance_transform(0)
 qa.verify(mark.visible_instance_count==1 and xf.origin.distance_to(view.origin)<.001,"retimed strike")
 qa.verify(absf(xf.basis.x.length()-2.43)<.001 and absf(mark.get_instance_custom_data(0).g)<.001,"cast size")
 bank.begin()
 bank.finish()
 for id in LAYERS:qa.verify(bank.lists[id].visible_instance_count==0,"stale "+id)
 qa.verify(bank.active==0,"lingering light")

static func hero_call(qa,view)->void:
 var bank=view.world.visual.rites
 var initial:Dictionary=bank.lists.duplicate()
 var count:int=initial.size()
 for id in LAYERS:qa.verify(bank.lists.has(id)==(id in LENT),"hero layer loaded only if lent "+id)
 first_casts(qa,view,bank)
 bank.begin()
 var keys:=Book.ROWS.keys()
 for i in keys.size():
  var key:String=keys[i]
  var row:Dictionary=Book.ROWS[key]
  var data:={"id":i+63,"key":"skill/"+key,"radius":row.radius}
  qa.verify(bank.draw(data,view.origin,view.goal,row.hit+.077,row.life,view.origin),"unrouted "+key)
 bank.finish()
 for id in LAYERS:qa.verify(bank.live[id]>0,"missing hero layer "+id)
 for id in initial:qa.verify(initial[id]==bank.lists[id],"displaced hero layer "+id)
 var ready:int=bank.lists.size()
 bank.begin()
 for key in keys:bank.equip(key)
 bank.finish()
 for id in LAYERS:qa.verify(bank.lists[id].visible_instance_count==0,"stale hero layer "+id)
 qa.verify(count<ready and ready==bank.lists.size(),"repeated allocation")
 print("HERO library layers=",ready-count," dormant layers=",count)

# Start from a fresh hero, in reverse order, before other families can provide a missing layer.
static func first_casts(qa,view,bank)->void:
 for i in range(-1,-Arts.EXTRA.size()-1,-1):
  var key:String=Arts.EXTRA[i]
  var row:Dictionary=Book.ROWS[key]
  bank.equip(key)
  var ready:int=bank.lists.size()
  for age in [row.hit*.68,row.hit+.077,row.hit+row.after[-1]+.035,row.life+.01]:
   bank.begin()
   bank.cast(key,view.origin,view.goal,row.radius,age,788-i)
   bank.finish()
   if age==row.hit+.077:qa.verify(bank.live[LAYERS[i]]>0,"first character cast "+key)
   if age>row.life:qa.verify(not bank.active and not bank.live[LAYERS[i]],"expired cast "+key)
   qa.verify(not bank.overflow and bank.lists.size()==ready,"late layer "+key)

static func fists(qa,view)->void:
 var hit:float=view.row.hit
 view.draw_at(hit-.018)
 qa.verify(view.bank.live.faultlight==0,"premature fissure")
 view.draw_at(hit)
 var atlas:Image=view.special.get_image()
 var rows:=int(view.world.meshes.blademaster.rows)
 var frame:float=view.roles.frame(view,0.)
 var actor:Transform3D=view.actor[0][0].transform
 var impact:Vector3=view.bank.lists.faultlight.get_instance_transform(0).origin
 var centre:=Vector3.ZERO
 var error:=0.
 for vertex in [16584,4124]:
  var p:Vector3=qa.marker(atlas,vertex,rows,int(frame))
  var q:Vector3=qa.marker(atlas,vertex,rows,int(frame)+1)
  var at:=actor*p.lerp(q,fposmod(frame,1.))
  error=maxf(error,absf(at.y-view.bank.floor_at(at)))
  centre+=at*.5
 qa.verify(error<.031 and impact.distance_to(centre)<.065,"ground strike contact")
 qa.verify(view.bank.live.pressure==1 and view.bank.live.faultlight==1,"strike onset")
 print("QUAKE fist ground error=",error," centre error=",impact.distance_to(centre))

static func orbit(qa,view)->void:
 var end:float=view.row.hit+view.row.after[0]
 var largest:=0.
 view.draw_at(end-.025)
 qa.verify(view.bank.live.well==1,"missing gravity core")
 for mesh in view.targets:
  var delta:Vector3=mesh.position-view.goal
  largest=maxf(largest,Vector2(delta.x,delta.z).length())
  qa.verify(delta.y>1.,"missing lift")
 qa.verify(largest<.05*view.row.radius,"gravity centre miss")
 view.draw_at(end+.001)
 qa.verify(view.bank.live.well==0 and view.bank.live.orbiters==0,"gravity collapse")
 view.draw_at(end+.92)
 for mesh in view.targets:
  qa.verify(absf(mesh.position.y-view.bank.floor_at(mesh.position))<.012,"gravity landing")
 print("GRAVITY final horizontal radius=",largest)

static func shield(qa,view)->void:
 var waves:MultiMesh=view.bank.lists.ripples
 var worst:=0.
 for j in 3:
  view.draw_at(view.row.hit+view.row.after[j]+.001)
  var n:=waves.visible_instance_count-1
  qa.verify(n>=0,"missing ripple")
  if n<0:continue
  var at:=waves.get_instance_transform(n)*Vector3.BACK
  worst=maxf(worst,at.distance_to(view.roles.blows[j]))
  qa.verify(absf(waves.get_instance_custom_data(n).g-.001)<.0001,"late block")
 qa.verify(worst<.004,"shield impact position")
 print("AEGIS surface error=",worst)

static func mend(qa,view)->void:
 var streams:MultiMesh=view.bank.lists.filament
 var worst:=0.
 for j in 3:
  view.draw_at(view.row.hit+view.row.after[j]+.001)
  var closest:=INF
  for i in streams.visible_instance_count:
   if absf(streams.get_instance_custom_data(i).r-1.)>.01:continue
   var at:=streams.get_instance_transform(i)*Vector3.BACK
   var expected:Vector3=view.roles.allies[j].position+Vector3.UP*1.04
   closest=minf(closest,at.distance_to(expected))
  worst=maxf(worst,closest)
 qa.verify(worst<.004,"healing receiver")
 print("BLOOM stream error=",worst)

static func flight(qa,view)->void:
 var shot:MultiMesh=view.bank.lists.sunhead
 var bow:MeshInstance3D=view.roles.archer[1]
 var atlas:Image=bow.material_override.get_shader_parameter("poses").get_image()
 var rows:=int(view.world.meshes["ranger-bow"].rows)
 var width:=atlas.get_width()
 var knot:int=view.roles.knot
 var frame_id:=20+int(view.roles.release_frame)
 var p:=atlas.get_pixel(knot%width,frame_id*rows+floori(float(knot)/width))
 var centre:=Vector3(p.r,p.g,p.b)
 view.draw_at(view.row.hit+view.row.launch)
 var xf:=shot.get_instance_transform(0)
 var finger:=xf.origin.distance_to(bow.transform*centre)
 qa.verify(finger<.035,"detached bowstring")
 var worst:=.0
 for i in 3:
  var t:float=.0 if i==0 else view.row.after[i-1]
  view.draw_at(view.row.hit+t)
  var head:=shot.get_instance_transform(0)*Vector3.BACK
  var delta:Vector3=head-view.targets[i].position
  qa.verify(delta.y>1. and delta.y<1.57,"arrow height")
  worst=maxf(worst,Vector2(delta.x,delta.z).length())
 qa.verify(worst<.01,"piercing arrow timing")
 print("SUNSHOT bowstring error=",finger," arrow error=",worst)

static func hook(qa,view)->void:
 var cord:MultiMesh=view.bank.lists.binding
 var worst:=.0
 for j in 39:
  var t:float=view.row.after[-1]*j/38.
  view.draw_at(view.row.hit+t)
  qa.verify(cord.visible_instance_count==1,"detached tether")
  var line:=cord.get_instance_transform(0)
  var tip:=line*Vector3.BACK
  var local:Vector3=view.targets[0].transform.affine_inverse()*tip
  var hand:Vector3=view.roles.at(view.hands,view.roles.frame(view,t))
  var origin:Vector3=view.actor[0][0].transform*hand
  worst=maxf(worst,maxf(local.distance_to(Vector3(0.,1.142,.081)),origin.distance_to(line.origin)))
 qa.verify(worst<.003,"sliding chain attachment")
 var snap:=cord.get_instance_transform(0)
 view.draw_at(view.row.hit+view.row.after[-1]+.17)
 qa.verify(snap.is_equal_approx(cord.get_instance_transform(0)),"released links followed the actors")
 view.draw_at(view.row.hit+view.row.after[-1]+.59)
 qa.verify(cord.visible_instance_count==0 and view.bank.live.fetter>0,"chain release")
 print("CHAINS end error=",worst)
