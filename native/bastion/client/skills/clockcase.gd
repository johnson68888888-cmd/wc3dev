# A stepped case with an open centre, an inset chapter ring and twelve applied serif numerals.
extends "res://skills/lathe.gd"
const NUMBERS=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"]

func make(low:bool)->Mesh:
 far=low
 turn([Vector3(.001,-.091,BLACK),Vector3(.946,-.091,BRASS),Vector3(.993,-.069,GILT),
  Vector3(1.001,-.053,BRASS),Vector3(.996,.047,GILT),Vector3(.989,.078,EDGE),
  Vector3(.981,.089,BLACK),Vector3(.981,.148,BRASS),Vector3(.993,.159,GILT),
  Vector3(.993,.177,EDGE),Vector3(.973,.201,GILT),Vector3(.944,.212,BRASS),
  Vector3(.934,.209,EDGE),Vector3(.921,.209,BLACK),Vector3(.921,.195,BRASS),
  Vector3(.933,.184,BLACK),Vector3(.933,.089,BRASS),Vector3(.928,.05,GILT),
  Vector3(.921,.046,INK),Vector3(.48,.046,BRASS),
  Vector3(.451,.061,GILT),Vector3(.435,.061,EDGE),Vector3(.427,.052,BLACK),
  Vector3(.427,-.076,BLACK),Vector3(.001,-.076,0.)])
 rim(.905,.007,.047,GILT)
 rim(.823,.006,.046,GILT)
 rim(.562,.008,.046,GILT)
 rim(.491,.004,.047,EDGE)
 rim(.433,.006,.056,LUME)
 rim(.992,.014,-.049,GILT)
 rim(.959,.006,.207,EDGE)
 rim(.987,.004,.158,GILT)
 chapter()
 for j in NUMBERS.size():
  angle=-j*PI/6.
  numeral(NUMBERS[j])
 return mesh()

func crystal(low:bool)->Mesh:
 far=low
 var profile:=[]
 for i in 10:
  var q:=i/9.
  profile.append(Vector3(.927*q,.269-.063*q*q,BLACK))
 turn(profile,96)
 return mesh()

func chapter()->void:
 for i in 60:
  angle=-i*PI/30.
  var big:=i%5==0
  if big:spoke(.832,.896,.017,.011,.068,EDGE,.021)
  else:spoke(.857,.887,.004,.005,.051,GILT,.006)
  if far and not big:continue
  spoke(.509,.545,.012 if big else .003,.003,.052,GILT,.007)
  if not big:continue
  offset=Vector2(.0,.865)
  rim(.011,.005,.067,GILT,12)
  turn([Vector3(.0,.079,RUBY),Vector3(.009,.069,.0)],10)
  offset=Vector2.ZERO
 if far:return
 for i in 120:
  angle=i*PI/60.
  if i%2==0:
   spoke(.393,.418,.003,.009,.011,BRASS,.07)
   spoke(.397,.421,.002,.004,.013,GILT,.004)
  spoke(.941,.958,.003,.006,.215,GILT,.013)
  spoke(.994,1.006,.006,.009,.059,BRASS,.122)

func serif(p:Vector2,r:float,z:float)->void:
 var a:=Vector2.RIGHT*r
 stroke(p-a,p+a,.005,.005,z,EDGE,.018)

func numeral(text:String)->void:
 var w:=.0
 for ch in text:w+=.062 if ch=="I" else .122
 var x:=-w*.5
 for ch in text:
  var half:=.031 if ch=="I" else .061
  x+=half
  var cap:=Vector2(x,.789)
  var base:=Vector2(x,.611)
  var d:=Vector2.RIGHT*.044
  if ch=="I":
   stroke(base,cap,.013,.014,.079,EDGE,.033)
   serif(base,.023,.081)
   serif(cap,.023,.081)
  else:
   var foot:=Vector2.ZERO if ch=="V" else d
   stroke(base+foot,cap-d,.013,.015,.079,EDGE,.033)
   stroke(base-foot,cap+d,.007,.006,.072,GILT,.026)
   if ch=="X":serif(base-d,.017,.073)
   serif(base+foot,.021,.081)
   serif(cap-d,.021,.081)
   serif(cap+d,.016,.073)
  x+=half
