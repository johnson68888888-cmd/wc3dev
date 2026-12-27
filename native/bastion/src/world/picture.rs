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
impl Sim {
    #[cfg(test)]
    pub fn map_pixels(&self, r: &Rules, dots: &[f32]) -> Vec<u8> {
        let mut data = Vec::new();
        self.draw_map(r, dots, &Default::default(), &mut data);
        data
    }
    pub fn draw_map(&self, r: &Rules, dots: &[f32], style: &crate::view::Style, data: &mut Vec<u8>) {
        let n = self.s.width();
        data.resize(n * n * 4, 0);
        if self.board.is_none() {
            data.fill(0)
        }
        let pixels = data.as_chunks_mut::<4>().0;
        if let Some(board) = &self.board {
            for (i, pixel) in pixels.iter_mut().enumerate() {
                *pixel = board.colour(i, self.s.trip.unwrap().cold)
            }
        }
        for t in &self.s.trees {
            if t.stock > 0 {
                pixels[t.p.local(n)] = if self.board.is_some() { [53, 85, 59, 255] } else { [83, 103, 68, 255] };
            }
        }
        if let Some(size) = n.checked_div(self.s.seats[self.s.acting].eyes.n) {
            for (i, pixel) in pixels.iter_mut().enumerate() {
                let c = i % n / size + i / n / size * self.s.seats[self.s.acting].eyes.n;
                match self.s.seats[self.s.acting].eyes.mask[c] {
                    0 => *pixel = [11, 13, 16, 255],
                    255 => {}
                    _ => {
                        for a in &mut pixel[..3] {
                            *a /= 2
                        }
                    }
                }
            }
        }
        if let Some(t) = self.s.trip {
            for (d, c) in r.maps[t.key].layer.sites.iter().zip(&self.s.seats[self.s.acting].frontier.claims) {
                if !self.s.known(d) || (d.kind == crate::frontier::defs::Kind::Cache && c.own) {
                    continue;
                }
                let size = (n / 100).max(2) as i32;
                for z in -size..=size {
                    for x in -size + z.abs()..=size - z.abs() {
                        let k = d.p().offset(x as f32, z as f32).local(n);
                        pixels[k] = if c.own { [255, 221, 0, 255] } else { [212, 212, 206, 255] };
                    }
                }
            }
        }
        let multi = self.s.combined();
        let opaque = |[r, g, b]: [u8; 3]| [r, g, b, 255];
        let flag = |seat: SeatId| {
            let [red, green, blue] = self.s.mode.slot(seat).color;
            [red, green, blue, 255]
        };
        for v in dots.as_chunks::<3>().0 {
            let i = P(v[0], v[1]).local(n);
            let id = SeatId(v[2] as u8);
            let c = if multi {
                flag(id)
            } else if self.s.friendly(id) {
                opaque(style.friend)
            } else {
                opaque(style.foe)
            };
            pixels[i] = c;
            if n >= 256 && i + 1 + n < n * n && i % n < n - 1 {
                for j in [i + 1, i + n, i + n + 1] {
                    pixels[j] = c
                }
            }
        }
        for b in &self.s.sites {
            if b.hp <= 0. || !self.s.sees_site(r, b) {
                continue;
            }
            let ink = if multi { flag(b.seat) } else { [248, 207, 125, 255] };
            for i in crate::space::footprint(b.p, r.buildings[b.k].dims(b.vertical)) {
                pixels[P::center(i).local(n)] = ink
            }
        }
    }
}
