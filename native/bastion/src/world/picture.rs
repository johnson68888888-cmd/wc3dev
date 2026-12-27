//! Rasterise the full terrain once for the selector. The minimap adds changing forest, visibility and force marks.
use super::*;
impl Board {
    fn colour(&self, i: usize, cold: bool) -> [u8; 4] {
        let [kind, level, _, _] = self.tiles[i];
        let [r, g, b] = match kind {
            LAKE => [40, 92, 118],
            CLIFF => {
                if cold {
                    [120, 128, 141]
                } else {
                    [92, 73, 55]
                }
            }
            _ => {
                if cold {
                    [177, 196, 200]
                } else {
                    [128, 130, 91]
                }
            }
        };
        let lift = level.min(2) * 18;
        [r + lift, g + lift, b + lift, 255]
    }
    pub fn thumbnail(&self, cold: bool) -> Vec<u8> {
        let mut data = vec![0; self.n * self.n * 4];
        for (i, pixel) in data.as_chunks_mut::<4>().0.iter_mut().enumerate() {
            *pixel = self.colour(i, cold);
            // Light falls from the north. Forest stands above the ground: a bright northern rim, a dark southern side
            // and a shadow on the cells below. A little grain keeps large areas from looking like flat paint.
            let tree = |k: usize| self.tiles[k][0] == 1;
            let above = i.checked_sub(self.n);
            let below = Some(i + self.n).filter(|k| *k < self.tiles.len());
            let grain = (i as u32 ^ (i as u32) << 7).wrapping_mul(0x9e37_79b1) >> 24;
            let mut light = 0.95 + grain as f32 / 255. * 0.1;
            if tree(i) {
                *pixel = if cold { [70, 103, 97, 255] } else { [44, 80, 47, 255] };
                light += (grain & 3) as f32 * 0.05 - 0.08;
                if above.is_some_and(|k| !tree(k)) {
                    light += 0.28
                }
                if below.is_some_and(|k| !tree(k)) {
                    light -= 0.34
                }
            } else {
                if above.is_some_and(tree) {
                    light -= 0.3
                }
                if above.is_some_and(|k| self.tiles[k][1] > self.tiles[i][1]) {
                    light -= 0.28
                }
                if below.is_some_and(|k| self.tiles[k][1] < self.tiles[i][1]) {
                    light += 0.14
                }
            }
            for c in &mut pixel[..3] {
                *c = (*c as f32 * light).min(255.) as u8
            }
            if self.tiles[i][2] & FOUND != 0 {
                pixel[3] = 254
            }
        }
        data
    }
}
/// Marks a domain's border in `Board::zones`.
const RIM: u8 = 128;
/// The ground of each neutral power. Where two meet, the first keeps it.
pub(super) fn zones(list: &[crate::frontier::defs::Domain], n: usize) -> Vec<u8> {
    if list.is_empty() {
        return vec![];
    }
    let mut data = vec![0; n * n];
    for (i, d) in list.iter().enumerate().rev() {
        let core = d.whole.then_some((d.x, d.z, d.r));
        for (x, z, r) in core.into_iter().chain(d.held.iter().map(|c| (c.x, c.z, c.r))) {
            round(n, P(x, z), r, |c| data[c] = i as u8 + 1)
        }
    }
    let plain = data.clone();
    for (c, v) in data.iter_mut().enumerate().filter(|(_, v)| **v > 0) {
        let edge = |other: Option<usize>| other.and_then(|k| plain.get(k)) != Some(&plain[c]);
        if edge(c.checked_sub(2)) || edge(Some(c + 2)) || edge(c.checked_sub(2 * n)) || edge(Some(c + 2 * n)) {
            *v |= RIM
        }
    }
    data
}
fn round(n: usize, p: P, r: f32, mut visit: impl FnMut(usize)) {
    let half = n as f32 * 0.5;
    let span = |v: f32| ((v - r + half).max(0.) as usize, ((v + r + half).max(0.) as usize + 1).min(n));
    let ((x0, x1), (z0, z1)) = (span(p.0), span(p.1));
    for z in z0..z1 {
        for x in x0..x1 {
            if P(x as f32 + 0.5 - half, z as f32 + 0.5 - half).dist2(p) < r * r {
                visit(z * n + x)
            }
        }
    }
}
fn domain_ink(id: &str) -> [u8; 3] {
    match id {
        "canyon" => [255, 116, 52],
        "grove" => [112, 214, 84],
        "court" => [70, 168, 240],
        "sky" => [250, 212, 110],
        _ => [176, 120, 250],
    }
}
fn blend(pixel: &mut [u8; 4], ink: [u8; 3], share: u32) {
    for (c, v) in pixel.iter_mut().zip(ink) {
        *c = ((*c as u32 * (256 - share) + v as u32 * share) >> 8) as u8
    }
}
const DARK: [u8; 3] = [7, 6, 5];
impl Board {
    /// The launcher's legend colours: flat ink per ground, open land lighter on each level.
    fn ink(&self, i: usize, cold: bool) -> [u8; 4] {
        let [kind, level, _, _] = self.tiles[i];
        let [r, g, b] = match (kind, cold) {
            (LAKE, _) => [38, 108, 151],
            (CLIFF, true) => [95, 98, 120],
            (CLIFF, false) => [172, 163, 145],
            _ => {
                let open: [u32; 3] = if cold { [149, 162, 177] } else { [132, 111, 78] };
                open.map(|v| (v * (100 + 18 * level.min(2) as u32) / 100).min(255) as u8)
            }
        };
        [r, g, b, 255]
    }
}
impl Sim {
    #[cfg(test)]
    pub fn map_pixels(&self, r: &Rules, dots: &[f32]) -> Vec<u8> {
        let mut data = Vec::new();
        self.draw_map(r, dots, &Default::default(), &mut data);
        data
    }
    /// Ground, buildings, fire and units, then the fog over them and the neutral domains over the fog. Names, camps
    /// and landmarks are drawn sharp by the client.
    pub fn draw_map(&self, r: &Rules, dots: &[f32], style: &crate::view::Style, data: &mut Vec<u8>) {
        let n = self.s.width();
        data.resize(n * n * 4, 0);
        if self.board.is_none() {
            data.fill(0)
        }
        let cold = self.s.trip.is_some_and(|t| t.cold);
        let pixels = data.as_chunks_mut::<4>().0;
        if let Some(board) = &self.board {
            for (i, pixel) in pixels.iter_mut().enumerate() {
                *pixel = board.ink(i, cold)
            }
        }
        for t in &self.s.trees {
            if t.stock > 0 {
                pixels[t.p.local(n)] = if cold { [47, 83, 79, 255] } else { [28, 76, 52, 255] };
            }
        }
        self.tint_territory(r, n, pixels);
        self.mark_forts(r, n, pixels);
        for c in self.s.land.flame.keys() {
            let p = P::center(*c);
            if self.s.visible(p) {
                pixels[p.local(n)] = [255, 138, 48, 255]
            }
        }
        self.mark_troops(dots, style, n, pixels);
        self.shade_map(n, pixels);
        if let (Some(board), Some(t)) = (&self.board, self.s.trip) {
            let inks: Vec<_> = r.maps[t.key].layer.domains.iter().map(|d| domain_ink(&d.id)).collect();
            for (pixel, v) in pixels.iter_mut().zip(&board.zones) {
                if *v > 0 {
                    blend(pixel, inks[(v & !RIM) as usize - 1], if v & RIM > 0 { 221 } else { 74 })
                }
            }
        }
    }
    fn flag(&self, seat: SeatId) -> [u8; 4] {
        let [red, green, blue] = self.s.mode.slot(seat).color;
        [red, green, blue, 255]
    }
    /// Ground where the player may build.
    fn tint_territory(&self, r: &Rules, n: usize, pixels: &mut [[u8; 4]]) {
        if r.preset.terr_mul == 0. {
            return;
        }
        let mut own = vec![false; n * n];
        for b in self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.ready()) {
            let zone = r.preset.zone(self.s.seats[b.seat].tech.design(r, b.k).zone);
            round(n, b.p, math::sqrt(zone), |c| own[c] = true)
        }
        for (pixel, own) in pixels.iter_mut().zip(own) {
            if own {
                blend(pixel, [255, 170, 80], 26)
            }
        }
    }
    fn mark_forts(&self, r: &Rules, n: usize, pixels: &mut [[u8; 4]]) {
        let multi = self.s.combined();
        for b in self.s.sites.iter().filter(|b| b.hp > 0. && self.s.sees_site(r, b)) {
            let ink = if multi {
                self.flag(b.seat)
            } else if self.s.enemy(b.seat) {
                [168, 38, 44, 255]
            } else {
                match b.k {
                    CC => [255, 179, 71, 255],
                    crate::research::WOOD => [138, 106, 68, 255],
                    crate::research::STONE | crate::research::GATE => [169, 166, 160, 255],
                    _ => [230, 220, 198, 255],
                }
            };
            for i in crate::space::footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                pixels[P::center(i).local(n)] = ink
            }
        }
    }
    fn mark_troops(&self, dots: &[f32], style: &crate::view::Style, n: usize, pixels: &mut [[u8; 4]]) {
        let multi = self.s.combined();
        let wide = if n >= 256 { 2 } else { 1 };
        let row = |v: &[f32; 3]| (P(v[0], v[1]).local(n), SeatId(v[2] as u8));
        let solid = |[r, g, b]: [u8; 3]| [r, g, b, 255];
        let ours = |seat: SeatId| multi || self.s.friendly(seat);
        let list = dots.as_chunks::<3>().0;
        for (i, seat) in list.iter().map(row) {
            if !ours(seat) {
                pixels[i] = solid(style.foe)
            }
        }
        // A dark edge first, so a lone soldier still reads on bright ground.
        for (i, _) in list.iter().map(row).filter(|(_, s)| ours(*s)) {
            for j in [i.checked_sub(1), i.checked_sub(n), Some(i + wide), Some(i + n * wide)].into_iter().flatten() {
                if let Some(p) = pixels.get_mut(j) {
                    blend(p, [0, 0, 0], 120)
                }
            }
        }
        for (i, seat) in list.iter().map(row).filter(|(_, s)| ours(*s)) {
            let ink = if multi { self.flag(seat) } else { solid(style.friend) };
            for j in [i, i + 1, i + n, i + n + 1].into_iter().step_by(if wide > 1 { 1 } else { 4 }) {
                if j < pixels.len() && (j == i || i % n < n - 1) {
                    pixels[j] = ink
                }
            }
        }
    }
    /// Unseen ground is near black and explored ground half dark. The vision grid is coarse, so its edge is blended.
    fn shade_map(&self, n: usize, pixels: &mut [[u8; 4]]) {
        let eyes = &self.s.seats[self.s.acting].eyes;
        let Some(size) = n.checked_div(eyes.n) else { return };
        let veil: Vec<u32> = eyes.mask.iter().map(|v| if *v == 0 { 256 } else { 128 * u32::from(*v != 255) }).collect();
        // Halves of a cell keep the weights whole.
        let steps: Vec<_> = (0..n)
            .map(|i| {
                let at = (2 * i + 1).saturating_sub(size).min(2 * size * (eyes.n - 1));
                (at / (2 * size), ((at % (2 * size)) * 128 / size) as u32)
            })
            .collect();
        for (z, line) in pixels.chunks_exact_mut(n).enumerate() {
            let (row, v) = steps[z];
            let below = (row + 1).min(eyes.n - 1);
            for (x, pixel) in line.iter_mut().enumerate() {
                let (col, u) = steps[x];
                let next = (col + 1).min(eyes.n - 1);
                let mix = |row: usize| veil[row * eyes.n + col] * (256 - u) + veil[row * eyes.n + next] * u;
                let share = (mix(row) * (256 - v) + mix(below) * v) >> 16;
                if share > 0 {
                    blend(pixel, DARK, share)
                }
            }
        }
    }
}
