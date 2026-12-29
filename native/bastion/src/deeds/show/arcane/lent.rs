//! Great moves that the client's skill library paints (client/deeds/lent.gd): which, where, how wide, and at which
//! second of its clip each of them stands. The rules alone decide when it strikes.
use super::super::super::arcane::sun;
use super::*;

/// `[cast, seed, x, z, to x, to z, metres, second, share left, bodies]`, then three bodies: x, height, z.
pub type Row = [f32; 19];
const TEMPEST: f32 = 0.;
const FIRESTORM: f32 = 1.;
const GRAVITY: f32 = 2.;
/// How far from its middle the arbiter draws his seals together, metres.
const DRAWN: f32 = 12.;

struct Lender<'a> {
    stage: &'a Stage,
    rules: &'a Court,
    step: u32,
    lag: f32,
}
pub fn lent(stage: &Stage, step: u32, rules: &Court, lag: f32) -> Vec<Row> {
    let l = Lender { stage, rules, step, lag };
    stage.stances.iter().filter_map(|b| l.wound_up(b)).chain(stage.notes.iter().filter_map(|n| l.struck(n))).collect()
}
/// The same for a move from its first gesture to its last ember.
fn seed_of(p: P) -> f32 {
    ((p.0 * 8.) as i32 * 31 + (p.1 * 8.) as i32 * 17).rem_euclid(997) as f32
}
fn row(cast: f32, seat: P, [p, q]: [P; 2], [r, t, left]: [f32; 3], bodies: &[[f32; 3]]) -> Row {
    let mut out = [0.; 19];
    out[..10].copy_from_slice(&[cast, seed_of(seat), p.0, p.1, q.0, q.1, r, t, left, bodies.len() as f32]);
    out[10..].as_chunks_mut::<3>().0.iter_mut().zip(bodies).for_each(|(o, b)| *o = *b);
    out
}
/// The three nearest to `p`.
fn nearest(p: P, bodies: impl Iterator<Item = [f32; 3]>) -> Vec<[f32; 3]> {
    let mut all: Vec<_> = bodies.collect();
    all.sort_by(|a, b| p.dist2(P(a[0], a[2])).total_cmp(&p.dist2(P(b[0], b[2]))));
    all.truncate(3);
    all
}
impl Lender<'_> {
    fn since(&self, at: u32) -> f32 {
        (self.step as f32 - at as f32) * DT - self.lag
    }
    fn beats(&self, id: Id, act: Verse) -> &[f32] {
        &self.rules.of(id).clip(act).hits
    }
    /// A caster who still gathers it.
    fn wound_up(&self, b: &Stance) -> Option<Row> {
        let id = self.rules.mage(b.k)?.id;
        let act = b.act.filter(|act| matches!((id, act), (Id::Thunder, Verse::Ultimate) | (Id::Pyre, Verse::Wind)))?;
        let t = b.t - self.lag;
        if b.fell >= 0. || t <= 0. || t >= self.beats(id, act)[0] {
            return None;
        }
        if id == Id::Pyre {
            return Some(row(FIRESTORM, b.p, [b.p, b.p.along(b.yaw, 11.)], [11., t, 1.], &[]));
        }
        let sealed = self.stage.seals.iter().filter(|s| s.0.dist2(b.aim) < DRAWN * DRAWN).map(|s| [s.0.0, s.1, s.0.1]);
        Some(row(TEMPEST, b.aim, [b.p, b.aim], [5.5, t, 1.], &nearest(b.aim, sealed)))
    }
    fn struck(&self, n: &Note) -> Option<Row> {
        let a = self.since(n.at);
        if a < 0. {
            return None;
        }
        let heart = |t: f32| [n.p.0, dusk::height(t), n.p.1];
        match n.kind {
            Sign::Firewind => {
                let t = self.beats(Id::Pyre, Verse::Wind)[0] + a;
                Some(row(FIRESTORM, n.p, [n.p, n.p.along(n.yaw, n.size)], [n.size, t, 1.], &[]))
            }
            Sign::Converge => self.tempest(n, a),
            Sign::Dusk if a < sun::LAND => {
                let cut = Mark::of_flat(n, self.stage, self.lag).cut();
                let left = if cut < 0. { 1. } else { 1. - sat(cut / 0.5) };
                (left > 0.).then(|| row(GRAVITY, n.p, [n.p; 2], [n.size, a, left], &[heart(a)]))
            }
            Sign::Sunfall => Some(row(GRAVITY, n.p, [n.p; 2], [n.size, sun::LAND + a, 1.], &[heart(sun::LAND)])),
            _ => None,
        }
    }
    /// From the first seal drawn up to the last smoke. A caster who falls before the bolt takes the cloud with him.
    fn tempest(&self, n: &Note, a: f32) -> Option<Row> {
        let beats = self.beats(Id::Thunder, Verse::Ultimate);
        let t = beats[0] + a;
        let fell = self.stage.notes.iter().any(|d| matches!(d.kind, Sign::Downfall) && d.p == n.p && d.at > n.at);
        let caster = self.stage.stances.iter().find(|b| b.aim == n.p && b.act == Some(Verse::Ultimate));
        let left = match caster {
            _ if fell => 1.,
            Some(b) if b.fell < 0. && t < beats[1] + DT => 1.,
            Some(b) if b.fell >= 0. => 1. - sat((b.fell - self.lag) / 0.4),
            _ => 0.,
        };
        let from = caster.map_or(n.p.along(n.yaw, -8.), |b| b.p);
        let sealed = n.path.as_chunks::<3>().0.iter().copied();
        (left > 0.).then(|| {
            row(
                TEMPEST,
                n.p,
                [from, n.p],
                [n.size, t.min(if fell { 99. } else { beats[1] }), left],
                &nearest(n.p, sealed),
            )
        })
    }
}
