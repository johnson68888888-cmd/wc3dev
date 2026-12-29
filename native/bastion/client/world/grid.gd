# Build the ground's vertex tiles on the worker pool. Nothing here touches the scene.
extends RefCounted

# A height change between neighbouring corners above this is a rock face. Ramps and shores stay below it.
const FACE:=1.2
const SIDE=32

class Tile:
 var pos:Vector2i
 var ix:PackedInt32Array
 var a:PackedVector3Array
 var normal:PackedVector3Array
 var steep:bool

var span:int
var h:PackedFloat32Array
var drill:bool
var tiles:Array[Tile]=[]

# Rock faces wander a little, so a plateau has no ruled edge. Rules, paths and unit heights keep the plain grid.
func wander(x:int,z:int)->Vector2:
 var a:=sin(x*.71+z*.37)+sin(z*1.13-x*.29+2.)
 var b:=sin(z*.67-x*.41+1.)+sin(x*1.21+z*.23+4.)
 return Vector2(a,b)*.13+Vector2(sin(x*12.99+z*78.23),sin(x*39.35+z*11.14))*.07

static func indices(w:int,d:int)->PackedInt32Array:
 var ix:=PackedInt32Array()
 ix.resize(6*w*d)
 for j in d:
  for i in w:
   var a:=j*(w+1)+i
   var b:=(j*w+i)*6
   ix[b]=a
   ix[b+1]=a+1
   ix[b+2]=a+w+1
   ix[b+3]=a+1
   ix[b+4]=a+w+2
   ix[b+5]=a+w+1
 return ix

func drill_field(tile:Tile)->void:
 var row:=span+1
 tile.ix=indices(span,span)
 var a:=PackedVector3Array()
 var normal:=PackedVector3Array()
 a.resize(h.size())
 normal.resize(h.size())
 var last:=h.size()-1
 for p in h.size():
  a[p]=Vector3(p%row-span/2,h[p],p/row-span/2)
  normal[p]=Vector3(h[maxi(0,p-1)]-h[mini(p+1,last)],2.,h[maxi(0,p-row)]-h[mini(p+row,last)]).normalized()
 tile.a=a
 tile.normal=normal

func segment(index:int)->void:
 var tile:Tile=tiles[index]
 if drill:
  drill_field(tile)
  return
 var x:=tile.pos.x
 var z:=tile.pos.y
 var w:=mini(SIDE,span-x)
 var d:=mini(SIDE,span-z)
 var a:=PackedVector3Array()
 var normal:=PackedVector3Array()
 a.resize((w+1)*(d+1))
 normal.resize(a.size())
 var row:=span+1
 var steep:=false
 for j in d+1:
  for i in w+1:
   var p:=x+i+(j+z)*row
   var k:=i+j*(w+1)
   a[k]=Vector3(x+i-span*.5,h[p],z+j-span*.5)
   var y:=h[p]
   var l:=h[p-1 if i+x>0 else p]
   var r:=h[p+1 if i+x<span else p]
   var u:=h[p-row if j+z>0 else p]
   var b:=h[p+row if j+z<span else p]
   if maxf(maxf(absf(l-y),absf(r-y)),maxf(absf(u-y),absf(b-y)))>FACE:
    steep=true
    # The flat ground beside a face stays lit as flat ground.
    if absf(l-y)>FACE:l=y
    if absf(r-y)>FACE:r=y
    if absf(u-y)>FACE:u=y
    if absf(b-y)>FACE:b=y
    if i+x>0 and i+x<span and j+z>0 and j+z<span:
     var off:=wander(x+i,z+j)
     a[k]+=Vector3(off.x,0.,off.y)
   normal[k]=Vector3(l-r,2.,u-b).normalized()
 if steep:
  # Cut each cell along its more level diagonal. One fixed direction turns every other slanted edge into stairs.
  var ix:=tile.ix.duplicate()
  for j in d:
   for i in w:
    var k:=j*(w+1)+i
    if absf(a[k].y-a[k+w+2].y)>=absf(a[k+1].y-a[k+w+1].y):continue
    var c:=(j*w+i)*6
    ix[c+2]=k+w+2
    ix[c+3]=k
  tile.ix=ix
 tile.steep=steep
 tile.a=a
 tile.normal=normal
