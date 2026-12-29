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
// A validated footprint spans at most 26 tiles. The longest detour is 64 tiles on either side.
const BOUND: usize = 26 + 1 + 2 * 64;

fn joined(origin: P, size: (i32, i32), extra: i32, pad: i32, free: &impl Fn(P) -> bool) -> bool {
    let (w, h) = size;
    let (right, bottom) = (pad + w + extra, pad + h + extra);
    let (nx, nz) = (right + pad, bottom + pad);
    let area = (nx * nz) as usize;
    let mut grid = [false; BOUND * BOUND];
    let mut mouths = 0;
    let mut start = 0;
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
            let i = (x + z * nx) as usize;
            grid[i] = true;
            if (in_x && (z == pad - 1 || z == bottom)) || (in_z && (x == pad - 1 || x == right)) {
                mouths += 1;
                start = i;
            }
        }
    }
    if mouths < 2 {
        return true;
    }
    visit(&mut grid[..area], nx as usize, start);
    let open = |x, z| grid[(x + z * nx) as usize];
    !(pad..right).any(|x| open(x, pad - 1) || open(x, bottom))
        && !(pad..bottom).any(|z| open(pad - 1, z) || open(right, z))
}

fn visit(grid: &mut [bool], width: usize, start: usize) {
    let area = grid.len();
    let mut stack = [0u16; BOUND * BOUND];
    stack[0] = start as u16;
    grid[start] = false;
    let mut n = 1;
    while n > 0 {
        n -= 1;
        let i = usize::from(stack[n]);
        let mut push = |j: usize| {
            if std::mem::take(&mut grid[j]) {
                stack[n] = j as u16;
                n += 1;
            }
        };
        if !i.is_multiple_of(width) {
            push(i - 1);
        }
        if !(i + 1).is_multiple_of(width) {
            push(i + 1);
        }
        if i >= width {
            push(i - width);
        }
        if i + width < area {
            push(i + width);
        }
    }
}
