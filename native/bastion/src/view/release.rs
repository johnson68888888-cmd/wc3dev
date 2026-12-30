//! Where a shot leaves the hand. The rule measures its flight from the shooter's middle. The picture starts it at the
//! string, the muzzle or the pot, and both meet in the target. Points are right, up and ahead of an unscaled body at
//! the contact frame of its attack clip. The mounted weapons use their native release poses.
use crate::kinds::Projectile;
use crate::{math, model::*};
/// A target nearer than this draws the point back into the body, so that no shot begins behind it.
const CLOSE: f32 = 2.2;
/// For the shader of the shots.
const HOLY: f32 = -2.;
const EMBER: f32 = -3.;
/// Heavy loads: the great bolt of the ballista, a hewn stone, a burning one, an iron shell and a splinter of ice.
const SPEAR: f32 = -4.;
const STONE: f32 = -5.;
const PYRE: f32 = -6.;
const SHELL: f32 = -7.;
const ICE: f32 = -8.;
const BONE: f32 = -9.;
fn point(k: UnitKind) -> Option<[f32; 3]> {
    Some(match k {
        UnitKind::RANGER => [-0.16, 1.513, 0.63],
        UnitKind::SNIPER => [-0.145, 1.545, 1.255],
        UnitKind::FIREBEARER => [-0.202, 1.213, 0.983],
        UnitKind::MORTAR => [-0.022, 1.431, 0.862],
        UnitKind::PRIEST => [-0.69, 1.906, 1.084],
        UnitKind::SCOUT => [-0.07, 1.426, 0.864],
        _ => match *UnitKind::BASE.get(k.index())? {
            "core:hire-net-hunter" => [-0.077, 0.777, 0.582],
            "core:hire-ivory-priestess" => [0.23, 1.23, 0.32],
            "core:hire-dwarf-gunner" => [-0.0287, 0.8025, 0.7488],
            "core:sky-marksman" => [-0.145, 1.712, 1.079],
            "core:arcane-apprentice" => [0.338, 1.736, 1.179],
            "core:hire-dwarf-mortar" => [0.0182, 0.8983, 0.6168],
            _ => return None,
        },
    })
}
/// The guns of the horde camp show their own shot, from the nozzle, the gem or the arm to what it leaves behind
/// (client/colony/house.gd).
pub const fn own(k: Building) -> bool {
    matches!(k, Building::SPEWER | Building::BINDER | Building::HURLER)
}
/// What flies: an arrow is 0, and whoever fights with prayers sends no wood and iron but a light of their own.
pub fn look(r: &Rules, m: &Missile) -> f32 {
    match m.kind {
        Projectile::Arrow => 0.,
        Projectile::Unit(UnitKind::PRIEST) => HOLY,
        Projectile::Unit(k)
            if matches!(
                UnitKind::BASE.get(k.index()),
                Some(&("core:hire-ivory-priestess" | "core:arcane-apprentice"))
            ) =>
        {
            EMBER
        }
        Projectile::Tower if m.splash > 4. => STONE,
        Projectile::Tower if m.splash > 0. => SPEAR,
        // The tower of spikes throws one of its own.
        Projectile::Tower if m.high == r.buildings[Building::SPIKE].high => BONE,
        Projectile::Incendiary | Projectile::Flame | Projectile::Unit(UnitKind::FIREBEARER) => PYRE,
        Projectile::Mortar | Projectile::Unit(UnitKind::MORTAR) => SHELL,
        Projectile::Unit(k) if UnitKind::BASE.get(k.index()) == Some(&"core:hire-dwarf-mortar") => SHELL,
        Projectile::Frost | Projectile::DeepFrost => ICE,
        k => k.visual() as f32,
    }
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
    muzzle(r, k, m.src, m.dst, m.high - r.units[k].high).unwrap_or((m.src, m.high))
}
/// The end of the weapon of a shooter who stands at `src`, `perch` metres up, and aims at `dst`.
pub fn muzzle(r: &Rules, k: UnitKind, src: P, dst: P, perch: f32) -> Option<(P, f32)> {
    let [x, y, z] = point(k)?;
    let d = &r.units[k];
    let size = d.scale[0] * if perch > 0.01 { 0.9 } else { 1. };
    let near = size * (math::sqrt(src.dist2(dst)) / CLOSE).min(1.);
    let (s, c) = math::sin_cos(src.aim(dst));
    Some((src.offset(near * (c * x + s * z), near * (c * z - s * x)), perch + size * y))
}
