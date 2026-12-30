# Keep both endpoints at the edge of the composition while the strike lands. Store all curves in cast time.
extends "res://skills/retinue/craft.gd"
const Sword=preload("res://skills/retinue/duel.gd")
const TONE={"stillness":"#18435c","flashstep":"#283e67","avatar":"#613831","grapple":"#443636",
 "torrent":"#043549","incarnate":"#163040","rampart":"#574b3c","ordnance":"#56322e",
 "singularity":"#281d43","exchange":"#183044","bastion":"#413a31","hunt":"#1f3246","kitsune":"#52283d",
 "coil":"#253d35","cavalry":"#4b322f","howdah":"#423532","swift":"#173645","sovereign":"#112a27",
 "ark":"#2c5974","beacon":"#324b57"}

static func direct(cam,key:String,p:Vector3,q:Vector3,t:float)->void:
 var row:Dictionary=Book.ROWS[key]
 var travel:=smoothstep(-row.hit,row.life-row.hit,t)
 var push:=smoothstep(-.59,.023,t)
 var pull:=smoothstep(.021,.891,t)
 var aim:=p.lerp(q,.537)+UP*1.36
 var angle:=29.-travel*26.
 var distance:=p.distance_to(q)*.87+3.41
 var high:=11.+6.*travel
 match key:
  "stillness":
   var surge:=smoothstep(-.201,.084,t)
   var after:=smoothstep(.286,.843,t)
   aim=p.lerp(q,.224+.782*surge+.092*after)+UP*(1.104+.107*surge)
   distance=7.421-1.12*surge+2.76*after
   angle=22.+24.*surge-41.*travel
   high=7.31+4.624*after
  "flashstep":
   var pursuit:=smoothstep(-.136,.504,t)
   var flash:=Sword.flash_position(Sword.nodes(p,q,[]),t)
   aim=p.lerp(q,.32+.411*pursuit)+UP*.79
   aim=aim.lerp(flash,.206)
   distance=9.219+1.137*push-1.273*pull
   high=31.1-17.41*pull
   angle=-4.+27.*travel
  "grapple":
   aim=p.lerp(q,.394+.61*smoothstep(-1.192,-.63,t))+UP*(1.16+.591*window(t,-.864,-.371,-.226,.0)-.311*push)
   distance=5.041+1.462*push+1.513*pull
   angle=-6.-21.717*travel
   high=9.-5.49*push+11.97*pull
  "avatar":
   aim=p.lerp(q,.489+.123*push)+UP*(1.573-.233*pull)
   angle=24.-32.*travel
   distance=10.568-.541*push+1.891*pull
   high=3.37+11.*pull
  "incarnate":
   aim=p.lerp(q,.212+.721*smoothstep(-.711,.103,t))+UP*1.066
   distance=6.593+1.614*push-.889*pull
   high=6.+4.*pull
   angle=44.-69.*travel
  _:
   var table:=position(key,p,q,t,travel)
   if not table.is_empty():
    cam.place(table[0],table[1],table[2],table[3])
    shake(cam,key,row,t)
    return
 cam.place(aim,distance,high,angle)
 shake(cam,key,row,t)

static func position(key:String,p:Vector3,q:Vector3,t:float,s:float)->Array:
 var inwards:=smoothstep(-1.2,.11,t)
 var out:=smoothstep(.014,1.32,t)
 var base:=p.lerp(q,.473)
 match key:
  "torrent":
   var fire:=smoothstep(-.647,.043,t)
   return [p.lerp(q,-.018+.499*fire)+UP*1.731,9.579+5.693*fire,8.36+6.74*s,39.-35.3*s]
  "rampart":return [p.lerp(q,.243)+UP*1.161,8.513+.413*s,29.+8.14*s,3.-31.54*s]
  "singularity":
   var collapse:=smoothstep(-.418,.106,t)
   var detonate:=smoothstep(.281,.773,t)
   return [p.lerp(q,.634+.255*inwards)+UP*1.937,12.635-2.411*collapse+4.41*detonate,14.,-16.+49.*s]
  "ordnance":
   var fire:=smoothstep(-.516,.159,t)
   return [p.lerp(q,.179+.469*fire)+UP*1.733,8.513+6.46*fire,7.217+7.134*fire,44.64-46.835*s]
  "exchange":return [base+UP*.991+Vector3.RIGHT*.756,9.413+.711*out,20.063+9.412*inwards-16.*out,26.-48.*s]
 return retinue(key,p,q,t,s,inwards,out)

static func retinue(key:String,p:Vector3,q:Vector3,t:float,s:float,inwards:float,out:float)->Array:
 match key:
  "bastion":
   var guard:=smoothstep(.912,1.861,t)
   var turn:=window(t,.202,.967,1.764,2.788)
   var focus:=p.lerp(q,.177+.618*inwards-.227*guard)
   return [focus+UP*1.139,9.116+.992*guard+2.283*turn,8.861+5.311*out,46.24-59.*s]
  "hunt":
   var mark:=.398+.461*smoothstep(-.461,.174,t)-.009*out
   return [p.lerp(q,mark)+UP*.933,10.757+1.156*inwards+1.283*out,28.+6.713*out,15.-46.*s]
  "kitsune":
   var reveal:=smoothstep(-.936,.314,t)
   return [p.lerp(q,.31+.216*reveal)+UP*1.308,6.13+4.447*reveal,9.17+6.882*s,31.-1.83*reveal-23.*s]
  "coil":
   var sweep:=smoothstep(.219,1.552,t)
   return [p.lerp(q,.614+.319*inwards-.121*sweep)+UP*1.169,8.983-.395*inwards+.931*sweep,17.+11.*s,42.1-69.*s]
  "cavalry":
   var cross:=smoothstep(-1.27,.293,t)
   var away:=window(t,-.086,1.134,1.48,2.692)
   var turn:=smoothstep(.816,2.041,t)
   var at:=p.lerp(q,.31+.539*cross+.612*away-.551*smoothstep(2.019,3.619,t))
   var back:=window(t,1.529,2.193,2.433,3.273)
   at-=Motion.direction(p,q)*1.118*back
   return [at+UP*1.552,12.16+3.457*away+1.644*back,14.7+19.47*away,28.-46.*turn]
  "howdah":return [p.lerp(q,.197+.22*inwards)+UP*1.863,11.342+3.11*inwards,14.27+8.17*s,41.-48.*s]
  "swift":return [p.lerp(q,.397)+UP*2.284,11.673,16.6+6.4*s,24.-42.*s]
  "sovereign":
   var raise:=window(t,-1.649,-.562,-.218,.156)
   var feast:=smoothstep(.107,.661,t)
   var look:=p.lerp(q,.418+.19*inwards+.083*feast)+UP*(2.761+1.493*raise+.116*out)
   return [look,11.653+3.711*raise+.979*feast,5.+5.1*out,36.-43.*s]
  "beacon":
   var leave:=smoothstep(1.899,3.735,t)
   var at:=p.lerp(q,.332+.476*inwards+.289*leave)
   return [at+UP*(2.236+.775*leave),10.468-.36*inwards,9.732+9.43*s,32.-37.*s]
  "ark":
   var lift:=sin(PI*smoothstep(.0,2.78,t))
   var shift:=smoothstep(.421,2.379,t)
   var over:=p.lerp(q,.761-.565*shift-.117*smoothstep(2.936,4.221,t))
   return [over+UP*(2.157+2.781*lift),18.427-4.437*lift,18.731+5.7*lift,19.-31.7*s]
 return []

static func shake(cam,key:String,row:Dictionary,t:float)->void:
 var hit:=.393
 if key in ["beacon","ark","exchange","kitsune"]:hit=.087
 if key in ["sovereign","grapple","avatar","ordnance","bastion"]:hit=.963
 if key=="singularity":
  cam.hit(t-row.after[-1],1.1)
  if t>.32 and t<.37:cam.flash=.186
  return
 if key=="stillness":
  cam.hit(t-.321,.739)
  if t>-.047 and t<.0:cam.flash=-.663
  return
 if key=="ordnance":cam.hit(t-row.launch,.512)
 cam.hit(t,hit)
 for offset in row.after:cam.hit(t-offset,hit*.618)
 if key in ["grapple","avatar","sovereign","flashstep"] and t>=0. and t<.031:cam.flash=.102
