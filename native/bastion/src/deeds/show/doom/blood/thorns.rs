//! Crystal thorns and their debris.
use super::*;
use crate::deeds::show::forms::Axis;

impl Storm {
    /// Red crystal flying to pieces at p.
    pub fn chips(&mut self, p: P3, b: f32, n: i32, speed: f32, size: f32, seed: i32) {
        self.splinters(p, b, Wreck { n, speed, size, heat: 0.6, blood: true, ..Wreck::default() }, seed)
    }
    /// Thorns that point outwards and burst.
    pub fn thorns(&mut self, x: f32, z: f32, b: f32, w: Bed, seed: i32) {
        if b <= 0. || b > w.stands + 2.8 {
            return;
        }
        for (_, j, turn) in sectors(w.n, seed, 11) {
            let far = w.r * dice(j, 2).sqrt();
            let long = w.long * (0.45 + 0.55 * dice(j, 3)) * (1. - 0.35 * (far / w.r));
            let (dx, dz) = turned(turn, far);
            let lean = w.lean * (0.3 + far / w.r);
            let own = Crag { kind: Stone::Thorn, turn, lean, long, slim: 0.8, stands: w.stands, pieces: 4, fling: 7. };
            self.crag(x + dx, z + dz, b - 0.1 * dice(j, 4), own, j)
        }
    }
    /// One great spire of blood.
    pub fn spire(&mut self, x: f32, z: f32, a: f32, [turn, lean, long, stands]: [f32; 4], seed: i32) {
        if a <= 0. || a > stands + 2.8 {
            return;
        }
        let long = long * 1.5;
        let (tilt, up) = lean.sin_cos();
        let (dx, dz) = turned(turn, tilt);
        let way = [dx, up, dz];
        let foot = [x, self.floor(x, z), z];
        let b = a - stands;
        if b <= 0. {
            let sunk = -long * (1.08 - jut(a));
            let heat = 0.2 + 1.4 * (-a * 5.).exp() + 1.8 * sat(1. + b / 0.2).powi(2);
            let p = add(foot, mul(way, sunk));
            return self.glass(Stone::Pike, p, Axis(way, dice(seed, 9) * TAU, long, long * 0.85), heat);
        }
        for h in [0.2, 0.5, 0.8] {
            self.chips(add(foot, mul(way, h * long)), b, 6, 9., long * 0.34, seed + (h * 90.) as i32)
        }
    }
}
