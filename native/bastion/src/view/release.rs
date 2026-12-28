//! Where a shot leaves the hand. The rule measures its flight from the shooter's middle. The picture starts it at the
//! string, the muzzle or the pot, and both meet in the target. Points are right, up and ahead of an unscaled body at
//! the contact frame of its attack clip (web data/release.ts).
use crate::kinds::Projectile;
use crate::{math, model::*};
/// A target nearer than this draws the point back into the body, so that no shot begins behind it.
const CLOSE: f32 = 2.2;
fn point(k: UnitKind) -> Option<[f32; 3]> {
    Some(match k {
        UnitKind::RANGER => [-0.16, 1.513, 0.63],
        UnitKind::SNIPER => [-0.145, 1.545, 1.255],
        UnitKind::FIREBEARER => [-0.153, 1.123, 1.067],
        UnitKind::MORTAR => [-0.022, 1.359, 0.943],
        UnitKind::PRIEST => [-0.69, 1.906, 1.084],
        UnitKind::SCOUT => [-0.07, 1.426, 0.864],
        _ => match *UnitKind::BASE.get(k.index())? {
            "core:hire-net-hunter" => [-0.077, 0.777, 0.582],
            "core:hire-ivory-priestess" => [0.044, 0.711, 0.421],
            "core:hire-dwarf-gunner" => [-0.0272, 0.7909, 0.7557],
            "core:hire-dwarf-mortar" => [0.0175, 0.8977, 0.6319],
            _ => return None,
        },
    })
}
/// Place and height above the shooter's ground at which the shot is first seen.
pub fn from(r: &Rules, m: &Missile) -> (P, f32) {
    let k = match m.kind {
        Projectile::Unit(k) => k,
        Projectile::Bolt => UnitKind::RANGER,
        Projectile::Flame => UnitKind::FIREBEARER,
        Projectile::Mortar => UnitKind::MORTAR,
        Projectile::Snipe => UnitKind::SNIPER,
        _ => return (m.src, m.high),
    };
    let Some([x, y, z]) = point(k) else { return (m.src, m.high) };
    let d = &r.units[k];
    let perch = m.high - d.high;
    let size = d.scale[0] * if perch > 0.01 { 0.9 } else { 1. };
    let near = size * (math::sqrt(m.src.dist2(m.dst)) / CLOSE).min(1.);
    let (s, c) = math::sin_cos(m.src.aim(m.dst));
    (m.src.offset(near * (c * x + s * z), near * (c * z - s * x)), perch + size * y)
}
