//! Build one actor transform and pass it to its faction and selection markers.
use super::*;
struct Pose {
    yaw: f32,
    nimble: f32,
    lands: bool,
    blows: bool,
    ash: f32,
    pose: f32,
    pace: f32,
    mourned: bool,
}
struct Instance {
    sc: f32,
    s: f32,
    c: f32,
    turned: f32,
    note: f32,
    base: f32,
    perch: f32,
    origin: P,
    grade: f32,
}
impl View {
    pub(super) fn actor(&mut self, g: &Sim, r: &Rules, u: &Body, perch: f32) {
        let pos = u.pos;
        let visible = g.s.player_visible(u);
        let pick = u.alive() && perch == 0.;
        if !visible && !pick {
            return;
        }
        let ground = g.height(pos);
        let base = ground + self.floor.height(&g.s, u);
        if pick {
            self.survey.actors.push(g.capsule(r, u, ground, base, visible))
        }
        if !visible {
            return;
        }
        let d = &r.units[u.k];
        // A coffin is drawn with its lid by the shows (deeds/show/doom/widow.rs).
        if crate::war::lord(u.k) || u.k == UnitKind::COFFIN {
            if u.alive() {
                self.dots.extend_from_slice(&[pos.0, pos.1, u.seat.0 as f32])
            }
            return;
        }
        let mut sc = u.scale * if d.factor > 0. { d.factor } else { 1. };
        if u.hero() {
            sc *= g.avatar_scale(r, u.seat);
        }
        let tick = g.s.step;
        let origin = self.blend.origin(u, tick, d.speed * DT);
        let grade = if pos == origin { 0. } else { g.height(origin) - ground };
        let pose = self.pose(g, r, u, origin);
        let Pose { yaw, nimble, mut lands, blows, pose: frame, .. } = pose;
        let (yaw, turned) = self.blend.turn(u.id, yaw, nimble, tick);
        let (s, c) = math::sin_cos(yaw + d.yaw);
        // Whoever has moves of his own begins them at the head of the clip.
        lands |= !blows && (20. ..22.).contains(&frame);
        let note = self.blend.note(u.id, u.hero(), frame, tick, lands);
        let data = Instance { sc, s, c, turned, note, base, perch, origin, grade };
        let y = self.write_actor(g, r, u, data, pose);
        self.stance(r, u);
        if !u.alive() {
            return;
        }
        if g.s.combined() && u.seat.in_set(g.s.teams.bases) {
            self.ribbon(&g.s, u, y, d.height * sc);
        }
        if !u.asleep {
            self.dots.extend_from_slice(&[pos.0, pos.1, u.seat.0 as f32]);
        }
    }
    fn pose(&mut self, g: &Sim, r: &Rules, u: &Body, origin: P) -> Pose {
        let tick = g.s.step;
        let d = &r.units[u.k];
        let mut yaw = u.yaw;
        // A shove can move the body without advancing its feet. A held cast can keep an old march origin.
        let held = origin == u.pos || u.condition.casting > tick;
        let gone = if held { 0. } else { math::sqrt(u.prev.dist2(u.pos)) };
        let strides = self.blend.strides(u.id, yaw, gone, tick);
        // A move of his own fixes his bearing at once.
        let mut nimble = 1.;
        let mut lands = false;
        let mut blows = false;
        // The father kneels and crumbles; everybody else falls.
        let mourned = r.legion.kin(u.k).filter(|k| !u.alive() && k.id == "father");
        let mut ash = 0.;
        // The frame of this step, and the frames since the last one: the client draws the moments between.
        let (pose, pace) = if !u.alive() {
            self.fall(g, r, u, mourned.is_some(), &mut ash)
        } else if u.hero()
            && let Some(slot) = g.hero_pose(r, u.seat)
        {
            slot
        } else if d.wild.active()
            && let Some(slot) = g.s.ancient_pose(r, u.id)
        {
            slot
        } else if r.workshop_troop(u.k)
            && let Some(slot) = g.s.legion_pose(r, u)
        {
            slot
        } else if let Some(pose) = g.s.deed_pose(r, u) {
            pose
        } else if let Some(blow) = g.strike_pose(r, u) {
            (yaw, lands, blows, nimble) = (blow.yaw, blow.lands, true, 0.7);
            (blow.at, blow.pace)
        } else if strides {
            nimble = 0.45;
            (19. * u.phase, 19. * gone / d.stride)
        } else if let Some(raised) = self.blend.raised(r, u, tick) {
            blows = true;
            raised
        } else {
            nimble = 0.45;
            let round = d.idle * HZ as f32;
            (60. + 19. * math::fract(tick as f32 / round + u.phase), 19. / round)
        };
        Pose { yaw, nimble, lands, blows, ash, pose, pace, mourned: mourned.is_some() }
    }
    fn fall(&self, g: &Sim, r: &Rules, u: &Body, mourned: bool, ash: &mut f32) -> (f32, f32) {
        let tick = g.s.step;
        if mourned {
            let kneels = g.s.seal.kneels != 0 && g.s.seal.kneels == u.id;
            let age = if kneels { tick - g.s.seal.knelt } else { u.age } as f32 * DT;
            let pose = |a: f32| 40. + 19. * passing::kneeling(a, !kneels).0;
            *ash = passing::kneeling(age, !kneels).1;
            (pose(age), pose(age + DT) - pose(age))
        } else {
            let own = r.legion.kin(u.k).map(|k| k.clips[4]);
            let over = own.unwrap_or_else(|| r.doom.servitor(u.k).map_or(1.1, |(_, s)| s.fall));
            let t = u.age as f32 * DT / over;
            (40. + t.min(1.) * 19., if t < 1. { 19. * DT / over } else { 0. })
        }
    }
    fn write_actor(&mut self, g: &Sim, r: &Rules, u: &Body, data: Instance, pose: Pose) -> f32 {
        let Instance { sc, s, c, turned, note, base, perch, origin, grade } = data;
        let Pose { pose, pace, ash, mourned, .. } = pose;
        let tick = g.s.step;
        let pos = u.pos;
        let row = &mut self.batches[u.k.index()];
        self.slots[u.k.index()].push(self.blend.slot());
        let rise = if u.rise > tick { (u.rise - tick) as f32 * DT * 1.85 } else { 0. };
        let (lift, before) = g.s.raid_lift(r, u).or_else(|| g.s.servant_lift(r, u)).unwrap_or_default();
        // It sinks into the ground once it lies there.
        let lies = r.legion.kin(u.k).map_or(2., |k| (k.clips[4] + 0.2).max(2.));
        let sinks = if mourned { 0. } else { (u.age as f32 * DT - lies).max(0.) * 0.8 };
        let y = base + perch + lift - rise - sinks;
        let hit = if u.hit > 0 { (1. - (tick - u.hit) as f32 / 4.).max(0.) } else { 0. };
        let (hit, status) = if ash > 0. { (ash.min(0.99), ASH) } else { (hit, u.status(&g.s) as u8) };
        // Only the army shader reads long forward steps. Mantles and horde rigs read the signed clock too.
        let fast = pose < 20. && pace > 63. / 16. && !u.hero() && r.legion.kin(u.k).is_none();
        let clock = math::round(pace.abs() * 16.).min(if fast { 19. * 16. } else { 63. });
        row.extend_from_slice(&[
            c * sc,
            // Its turn since the last step, too small to bend it. The shader takes this back too.
            turned * 1e-3,
            s * sc,
            pos.0,
            // How far it climbed since the last step. The shader of the bodies takes it back out.
            before - lift + grade,
            sc,
            note,
            y,
            -s * sc,
            0.,
            c * sc,
            pos.1,
            pose,
            origin.0 - pos.0,
            origin.1 - pos.1,
            hit + 2. * status as f32 + 512. * (clock + if pace < 0. { 64. } else { 0. }),
        ]);
        y
    }
    fn stance(&mut self, r: &Rules, u: &Body) {
        let row = &mut self.batches[u.k.index()];
        // The shows of the houses draw with matrices of their own and know no fades.
        let mut plain: [f32; 16] = row[row.len() - 16..].try_into().unwrap();
        (plain[1], plain[6]) = (0., 0.);
        if r.sky.machine(u.k).is_some()
            && let Some(i) = place(&self.scene.stage.stances, u.id, |b| b.id)
        {
            self.scene.stage.stances[i].row = plain
        }
        if r.arcane.mage(u.k).is_some()
            && let Some(i) = place(&self.scene.court.stances, u.id, |b| b.id)
        {
            let b = &mut self.scene.court.stances[i];
            b.row = plain;
            if b.apart() {
                row.truncate(row.len() - 16);
                self.slots[u.k.index()].pop();
            }
        }
        if r.legion.kin(u.k).is_some()
            && let Some(i) = place(&self.scene.camp.stances, u.id, |b| b.id)
        {
            self.scene.camp.stances[i].row = plain
        }
    }
}
