//! Grids of vertices for the effects. The scripts would take a tenth of a second for each of the larger ones.
use godot::classes::mesh::ArrayType;
use godot::obj::EngineEnum;
use godot::prelude::*;

#[derive(GodotClass)]
#[class(no_init)]
struct BastionWeave;

/// What a surface of triangles is made from, in the order the engine wants.
fn surface(at: Vec<Vector3>, uv: Vec<Vector2>, ix: Vec<i32>) -> VarArray {
    let mut out = VarArray::new();
    out.resize(ArrayType::MAX.ord() as usize, &Variant::nil());
    out.set(ArrayType::VERTEX.ord() as usize, &PackedVector3Array::from(at).to_variant());
    out.set(ArrayType::TEX_UV.ord() as usize, &PackedVector2Array::from(uv).to_variant());
    out.set(ArrayType::INDEX.ord() as usize, &PackedInt32Array::from(ix).to_variant());
    out
}
#[godot_api]
impl BastionWeave {
    /// `count` strips of `segments` by `across`. UV follows each strip, z tells which one it is.
    #[func]
    fn bands(count: i32, segments: i32, across: i32) -> VarArray {
        let (mut at, mut uv, mut ix) = (Vec::new(), Vec::new(), Vec::new());
        for n in 0..count {
            for j in 0..=segments {
                for i in 0..=across {
                    let first = at.len() as i32;
                    let point = Vector2::new(j as f32 / segments as f32, i as f32 / across as f32);
                    at.push(Vector3::new(point.x, point.y, n as f32));
                    uv.push(point);
                    if i < across && j < segments {
                        ix.extend([0, 1, across + 2, across + 2, across + 1, 0].map(|k| first + k));
                    }
                }
            }
        }
        surface(at, uv, ix)
    }
    /// `n` squares about the middle, z tells which one it is.
    #[func]
    fn parts(n: i32) -> VarArray {
        let corners = [(0., 0.), (1., 0.), (1., 1.), (0., 1.)];
        let all = || (0..n).flat_map(|j| corners.map(|c| (j as f32, c)));
        let at = all().map(|(j, c)| Vector3::new(c.0 - 0.5, c.1 - 0.5, j)).collect();
        let uv = all().map(|(_, c)| Vector2::new(c.0, c.1)).collect();
        surface(at, uv, (0..n).flat_map(|j| [0, 1, 2, 2, 3, 0].map(|k| j * 4 + k)).collect())
    }
}
