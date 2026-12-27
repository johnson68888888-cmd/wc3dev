//! One reusable instance list for shoulder ribbons and building pennants. No tint on the source models.
use super::*;

fn pigment(s: &State, id: SeatId) -> f32 {
    let [r, g, b] = s.mode.slot(id).color;
    u32::from_be_bytes([0, r, g, b]) as f32
}
impl View {
    pub(super) fn ribbon(&mut self, s: &State, u: &Body, y: f32, h: f32) {
        let (sin, cos) = math::sin_cos(u.yaw);
        let scale = (h * 0.21).clamp(0.32, 0.64);
        self.flags.extend_from_slice(&[
            cos * scale,
            0.,
            sin * scale,
            u.pos.0,
            0.,
            scale,
            0.,
            y + h * 0.79,
            -sin * scale,
            0.,
            cos * scale,
            u.pos.1,
            pigment(s, u.seat),
            u.prev.0 - u.pos.0,
            u.prev.1 - u.pos.1,
            0.,
        ]);
    }
    pub(super) fn standards(&mut self, g: &Sim, r: &Rules) {
        let s = &g.s;
        for b in &s.sites {
            if b.hp <= 0. || !s.sees_site(r, b) {
                continue;
            }
            let d = b.spec(r, &s.seats[b.seat].tech);
            let height = d.height * (1. - 0.81 * b.left as f32 / b.time(d, r) as f32);
            let base = g.height(b.p) + height;
            let scale = if b.k == CC {
                1.44
            } else if b.wall() {
                0.34
            } else {
                0.87
            };
            self.flags.extend_from_slice(&[
                scale,
                0.,
                0.,
                b.p.0,
                0.,
                scale,
                0.,
                base,
                0.,
                0.,
                scale,
                b.p.1,
                pigment(s, b.seat),
                0.,
                0.,
                1.,
            ]);
        }
    }
}
