//! Preserve connections around a footprint for both individual soldiers and two-abreast columns.
use super::*;
impl Plot {
    pub(super) fn keeps_routes(self, g: &Sim, r: &Rules) -> bool {
        let s = &g.s;
        let Some(home) = s.base(s.acting) else { return false };
        if self.lane(r, home.p) {
            return false;
        }
        let d = &r.buildings[self.k];
        let (w, h) = self.size(r);
        let near = |p: P, pad: f32| {
            (p.0 - self.p.0).abs() < w as f32 * 0.5 + pad && (p.1 - self.p.1).abs() < h as f32 * 0.5 + pad
        };
        if s.units.iter().any(|u| u.seat == s.acting && u.alive() && near(u.pos, 0.5)) {
            return false;
        }
        for b in s.sites.iter().filter(|b| b.seat == s.acting && b.hp > 0.) {
            let spec = &r.buildings[b.k];
            if !spec.train.is_empty()
                && near(b.p.offset(0., spec.dims(b.vertical).1 as f32 * 0.5 + r.build.door_out), 1.)
            {
                return false;
            }
        }
        let open = |p: P| s.inside(p) && s.shade(p) > 0 && g.field.pass(p, s.acting);
        let base = self.p.offset((1 - w) as f32 * 0.5, (1 - h) as f32 * 0.5);
        if !d.train.is_empty() {
            let p = P(math::floor(self.p.0) + 0.5, base.1 + h as f32);
            if !(0..2).all(|x| (0..2).all(|z| open(p.offset(-(x as f32), z as f32)))) {
                return false;
            }
        }
        let connected = |pad| [0, 1].into_iter().all(|extra| joined(base, (w, h), extra, pad, &open));
        connected(r.deputy.detour)
            || (d.range > 0.
                || matches!(
                    self.k,
                    Building::WOOD | Building::STONE | Building::HOUSE | Building::LODGE | Building::LORD_ALTAR
                ))
                && connected(r.deputy.route_radius)
    }
}
fn joined(origin: P, (w, h): (i32, i32), extra: i32, pad: i32, free: &impl Fn(P) -> bool) -> bool {
    let (right, bottom) = (pad + w + extra, pad + h + extra);
    let (nx, nz) = (right + pad, bottom + pad);
    let mut grid = vec![false; (nx * nz) as usize];
    let mut mouths = Vec::new();
    let slot = |x: i32, z: i32| (x + z * nx) as usize;
    for z in 0..nz {
        for x in 0..nx {
            let in_x = (pad..right).contains(&x);
            let in_z = (pad..bottom).contains(&z);
            if in_x && in_z {
                continue;
            }
            let p = origin.offset((x - pad - extra) as f32, (z - pad - extra) as f32);
            if !(0..=extra).all(|i| (0..=extra).all(|j| free(p.offset(i as f32, j as f32)))) {
                continue;
            }
            grid[slot(x, z)] = true;
            if (in_x && (z == pad - 1 || z == bottom)) || (in_z && (x == pad - 1 || x == right)) {
                mouths.push((x, z))
            }
        }
    }
    if mouths.len() < 2 {
        return true;
    }
    let mut stack = vec![mouths[0]];
    while let Some((x, z)) = stack.pop() {
        if x < 0 || z < 0 || x >= nx || z >= nz || !std::mem::take(&mut grid[slot(x, z)]) {
            continue;
        }
        stack.extend([(x - 1, z), (x + 1, z), (x, z - 1), (x, z + 1)])
    }
    mouths.iter().all(|&(x, z)| !grid[slot(x, z)])
}
