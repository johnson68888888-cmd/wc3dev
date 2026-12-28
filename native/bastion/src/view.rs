//! Send contiguous instance transforms and bounded contact lists. The HUD reads a small summary at its own rate.
mod blend;
mod console;
mod flags;
pub(crate) mod release;
use crate::deeds::{place, show::horde::passing};
use crate::math;
use crate::{game::Sim, model::*};
use serde_json::{Value, json};
/// How the player wants units marked. Presentation only, never part of a save.
#[derive(Clone, Copy, serde::Deserialize)]
pub struct Style {
    pub friend: [u8; 3],
    pub foe: [u8; 3],
}
impl Default for Style {
    fn default() -> Self {
        Self { friend: [123, 230, 255], foe: [255, 71, 45] }
    }
}
/// For the shader: this body goes to ash, as far as its `hit` says.
const ASH: u8 = 7;
#[derive(Default)]
pub struct View {
    pub style: Style,
    pub batches: Vec<Vec<f32>>,
    pub tracers: Vec<f32>,
    pub flags: Vec<f32>,
    pub dots: Vec<f32>,
    pub fires: Vec<f32>,
    /// The selected fighters in display order, `console::ROLL` floats each.
    pub roll: Vec<f32>,
    pub survey: crate::probe::Survey,
    pub scene: crate::deeds::Scene,
    blend: blend::Blend,
}
pub use blend::lands;
impl View {
    fn actor(&mut self, g: &Sim, r: &Rules, u: &Body, perch: f32) {
        let tick = g.s.step;
        let pos = u.pos;
        let visible = g.s.player_visible(u);
        let ground = g.height(pos);
        let base = ground + g.support(r, u);
        if u.alive() && perch == 0. {
            self.survey.actors.push(g.capsule(r, u, ground, visible))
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
        let mut yaw = u.yaw;
        let gone = math::sqrt(u.prev.dist2(pos));
        let strides = self.blend.strides(u.id, yaw, gone, tick);
        // A move of his own fixes his bearing at once.
        let mut nimble = 1.;
        let mut lands = false;
        let mut blows = false;
        // The father kneels and crumbles; everybody else falls.
        let mourned = r.legion.kin(u.k).filter(|k| !u.alive() && k.id == "father");
        let mut ash = 0.;
        // The frame of this step, and the frames since the last one: the client draws the moments between.
        let (pose, pace) = if mourned.is_some() {
            let kneels = g.s.seal.kneels != 0 && g.s.seal.kneels == u.id;
            let age = if kneels { tick - g.s.seal.knelt } else { u.age } as f32 * DT;
            let pose = |a: f32| 40. + 19. * passing::kneeling(a, !kneels).0;
            ash = passing::kneeling(age, !kneels).1;
            (pose(age), pose(age + DT) - pose(age))
        } else if !u.alive() {
            let own = r.legion.kin(u.k).map(|k| k.clips[4]);
            let over = own.unwrap_or_else(|| r.doom.servitor(u.k).map_or(1.1, |(_, s)| s.fall));
            let t = u.age as f32 * DT / over;
            (40. + t.min(1.) * 19., if t < 1. { 19. * DT / over } else { 0. })
        } else if u.hero()
            && let Some(slot) = g.hero_pose(r, u.seat)
        {
            slot
        } else if d.wild.active()
            && let Some(slot) = g.s.ancient_pose(r, u.id)
        {
            slot
        } else if u.workshop_troop()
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
        } else {
            nimble = 0.45;
            (60. + 19. * math::fract(tick as f32 / 58. + u.phase), 19. / 58.)
        };
        let (yaw, turned) = self.blend.turn(u.id, yaw, nimble, tick);
        let (s, c) =
            math::sin_cos(if u.k == crate::war::HAMMER { yaw - std::f32::consts::FRAC_PI_2 } else { yaw + d.yaw });
        // Whoever has moves of his own begins them at the head of the clip.
        lands |= !blows && (20. ..22.).contains(&pose);
        let note = self.blend.note(u.id, u.hero(), pose, tick, lands);
        let row = &mut self.batches[u.k.index()];
        let rise = if u.rise > tick { (u.rise - tick) as f32 * DT * 1.85 } else { 0. };
        let (lift, before) = g.s.raid_lift(r, u).or_else(|| g.s.servant_lift(r, u)).unwrap_or_default();
        // It sinks into the ground once it lies there.
        let lies = r.legion.kin(u.k).map_or(2., |k| (k.clips[4] + 0.2).max(2.));
        let sinks = if mourned.is_some() { 0. } else { (u.age as f32 * DT - lies).max(0.) * 0.8 };
        let y = base + perch + lift - rise - sinks;
        let hit = if u.hit > 0 { (1. - (tick - u.hit) as f32 / 4.).max(0.) } else { 0. };
        let (hit, status) = if ash > 0. { (ash.min(0.99), ASH) } else { (hit, u.status(&g.s) as u8) };
        row.extend_from_slice(&[
            c * sc,
            // Its turn since the last step, too small to bend it. The shader takes this back too.
            turned * 1e-3,
            s * sc,
            pos.0,
            // How far it climbed since the last step. The shader of the bodies takes it back out.
            before - lift,
            sc,
            note,
            y,
            -s * sc,
            0.,
            c * sc,
            pos.1,
            pose,
            u.prev.0 - pos.0,
            u.prev.1 - pos.1,
            hit + 2. * status as f32
                + 512. * (math::round(pace.abs() * 16.).min(63.) + if pace < 0. { 64. } else { 0. }),
        ]);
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
                row.truncate(row.len() - 16)
            }
        }
        if r.legion.kin(u.k).is_some()
            && let Some(i) = place(&self.scene.camp.stances, u.id, |b| b.id)
        {
            self.scene.camp.stances[i].row = plain
        }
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
    pub fn pack(&mut self, g: &Sim, r: &Rules) {
        self.batches.resize_with(r.units.len(), Vec::new);
        for row in &mut self.batches {
            row.clear()
        }
        self.blend.begin(g.s.units.len(), g.s.step);
        self.fire_marks(g, r);
        g.s.scene(r, &mut self.scene);
        self.dots.clear();
        self.survey.actors.clear();
        self.tracers.clear();
        self.flags.clear();
        if g.s.combined() {
            self.standards(g, r)
        }
        let tick = g.s.step;
        for u in &g.s.units {
            self.actor(g, r, u, 0.)
        }
        g.mark_deputies(&mut self.survey.actors);
        for b in &g.s.sites {
            for j in 0..b.crew.len() {
                let (u, y) = b.sentry(r, &g.s.seats[b.seat].tech, j);
                self.actor(g, r, &u, y);
            }
        }
        self.roll_call(g, r);
        for m in g.s.shots.iter().rev().take(512) {
            let span = (m.due - m.fired) as f32;
            let f = (tick - m.fired) as f32 / span;
            let (src, high) = release::from(r, m);
            let x = src.0 + (m.dst.0 - src.0) * f;
            let z = src.1 + (m.dst.1 - src.1) * f;
            let before = f - (1. / span).min(f);
            // A bullet is drawn by its ray.
            let bullet = m.kind == Projectile::Snipe || m.kind == Projectile::Unit(UnitKind::GUNNER);
            if bullet || !g.s.visible(P(x, z)) {
                continue;
            }
            let lift = m.arc;
            let rise = |f: f32| (r.flight.hit_y - high) * f + 4. * f * (1. - f) * lift;
            let h = g.height(P(x, z)) + high + rise(f);
            // The shader only needs the place, so the first column carries the way back to the last step.
            self.tracers.extend_from_slice(&[
                (m.dst.0 - src.0) * (before - f),
                0.,
                0.,
                x,
                rise(before) - rise(f),
                1.,
                0.,
                h,
                (m.dst.1 - src.1) * (before - f),
                0.,
                1.,
                z,
                src.aim(m.dst),
                m.splash,
                0.,
                if m.kind == Projectile::Arrow { 0. } else { m.kind.visual() as f32 },
            ]);
        }
    }
}
impl Sim {
    /// The way an engine last shot and the step it did. Engines turn towards it.
    fn aimed(&self, b: &Site) -> Option<(f32, f32, u32)> {
        if !matches!(b.k, Building::BALLISTA | Building::CATAPULT | Building::DOCK) {
            return None;
        }
        let shot = self.s.shots.iter().filter(|m| m.src == b.p).max_by_key(|m| m.fired)?;
        Some((shot.dst.0 - b.p.0, shot.dst.1 - b.p.1, shot.fired))
    }
    /// A gate raises its bars for its own people.
    fn ajar(&self, b: &Site) -> bool {
        let mut near = false;
        if b.k == Building::GATE && b.ready() {
            self.near.visit(b.p, 3., |k| {
                near = self.s.units.get(k).is_some_and(|u| u.alive() && self.s.teams.friendly(b.seat, u.seat));
                !near
            });
        }
        near
    }
    pub fn summary(&self, r: &Rules) -> String {
        let mut text = String::new();
        self.summary_into(r, &mut vec![], &mut text, None);
        text
    }
    pub(crate) fn summary_into(&self, r: &Rules, roster: &mut Vec<u32>, text: &mut String, replay: Option<Value>) {
        let s = &self.s;
        let sites: Vec<_> = s
            .sites
            .iter()
            .filter(|b|b.hp>0. && s.sees_site(r,b))
            .map(|b| {
                let d=b.spec(r,&s.seats[b.seat].tech);
                let progress = 1. - b.left as f32 / b.time(d,r) as f32;
                let fire=self.fire_left(r,b);
                let tenths=|steps:u32|steps.saturating_mul(10).div_ceil(HZ) as f32*0.1;
                let following=(b.seat==s.acting).then(||b.follower(&s.units,&self.near)).flatten();
                let crew: Vec<_> = b.crew.iter().map(|u| json!([u.k, u.hp, u.max, u.score])).collect();
                let train = b.queue.first().map_or(0., |k| b.trained as f32 / r.preset.build_ticks(r.units[*k].seconds) as f32);
                json!({"id":b.id,"seat":b.seat,"own":b.seat==s.acting,"marked":self.ui.wards.contains(&b.id),"ally":s.friendly(b.seat),"hostile":s.enemy(b.seat),"k":b.k,"x":b.p.0,"z":b.p.1,"y":self.height(b.p),"hp":b.hp,"progress":progress,
   "tier":s.seats[b.seat].tech.level(b.k)+usize::from(b.deep),"max":b.max_hp(r,&s.seats[b.seat].tech),"seats":s.seats[b.seat].tech.seats(r,b.k),"crew":crew,
   "burning":fire>0,"burnLeft":tenths(fire),"buildLeft":tenths(b.left),"upgradeLeft":tenths(b.winter.saturating_sub(s.step)),
   "heat":(b.heat/r.build.ignite_heat).clamp(0.,1.),"winter":b.winter.saturating_sub(s.step),"vertical":b.vertical,"busy":s.seats[b.seat].tech.busy(b.id),
   "queue":b.queue,"train":train,"repair":b.repair.is_some(),"aim":self.aimed(b),"open":self.ajar(b),"front":s.lair_front(b).or_else(||r.arcane.tower(b.k).map(|_|s.spire_front(b.seat,b.p))),"spire":s.spire_note(r,b.id),"mech":s.plant_note(r,b.id),"cool":b.cool.saturating_sub(s.step),"rally":if b.seat==s.acting {following.map(|u|u.pos).or(b.rally)}else{None},"follow":following.map(|u|u.id),"trees":b.trees.len(),"fresh":b.hit>0&&s.step-b.hit<5*HZ})
            })
            .collect();
        roster.clear();
        roster.resize(r.units.len(), 0);
        let mut hp = 0.;
        let mut max = 0.;
        let mut n = 0;
        let mut first = Value::Null;
        let mut led = false;
        let mut muster = console::Muster::default();
        let mut groups = crate::tactics::Roster::default();
        let mut foes = 0;
        let mut totals = [0; crate::seats::CAPACITY];
        let mut aide = crate::seats::deputy::Marked::default();
        let multi = s.combined();
        for (index, u) in s.units.iter().enumerate() {
            if !u.alive() {
                continue;
            }
            let marked = self.marked(u);
            groups.include(self, r, u, marked);
            totals[u.seat.index()] += 1;
            if s.enemy(u.seat)
                && !u.asleep
                && !crate::war::lord(u.k)
                && (!multi || !u.seat.in_set(s.teams.bases) || s.player_visible(u))
            {
                foes += 1
            }
            if marked {
                roster[u.k.index()] += 1;
                muster.include(u, index);
                aide.include(s, r, u);
                hp += u.hp;
                max += u.max;
                // A mixed company shows the card of the kind the player turned to.
                let lead = !led && self.ui.lead == Some(u.k);
                if n == 0 || lead {
                    led |= lead;
                    first = self.dossier(r, u)
                }
                n += 1;
            }
        }
        let viewer = &s.seats[s.acting];
        let home = s.centre();
        let site = self.site_index(self.ui.site).map_or(0, |i| self.s.sites[i].id);
        let mut panel = json!({"seat":s.acting,"deputy":viewer.ai.deputy,"aide":aide.show(self,r),"home":home,"step":s.step,"war":s.watch(r),"chapter":self.chapter_board(r),"night":s.night(r),"sight":s.sight(r),"dawn":(s.phase().start+ticks(r.climate.night.len)).saturating_sub(s.step),"wave":s.phase().number,"waveLimit":s.wave_limit(r),"endless":s.endless(r),"next":s.phase().next.saturating_sub(s.step),"gold":viewer.gold,"wood":viewer.wood,
   "sites":sites,"roster":roster,"health":[hp,max],"unit":first,"count":n,"selected":site,"clock":self.history.clock,"kills":viewer.kills,"deaths":viewer.deaths,
   "vision":viewer.eyes.revision,"trip":s.trip,"direction":s.phase().direction,"difficulty":s.difficulty,"foes":foes,"allies":s.soldier_count(),"pop":self.population(r),"income":self.revenue(r)});
        let extra = json!({"grid":s.grid(r,s.acting),"company":s.company(r,totals),"orders":groups.show(self,r,n),"contracts":s.recruitment(r,site),"outposts":s.outposts(r),"dens":s.dens(r),"cargo":viewer.kit.revision,"picking":viewer.kit.pending,"shop":s.trading(r),"belt":viewer.kit.belt,"item_cd":viewer.kit.ready,"haste":viewer.kit.haste,"double":viewer.kit.double,
   "tech":viewer.tech,"bonus":viewer.tech.boost,"status":s.end,"heavy":s.heavy,"matchup":s.matchup as u8,"trial":s.trial,"hero":viewer.hero,"xp":viewer.leader.xp,"leader":s.champion_info(r,&viewer.sheet),"risen":s.risen(r),"ancients":s.ancient_info(r),"dragon":viewer.leader.dragon,"console":self.console(r,&muster),"lab":self.lab_note(r)});
        if let Value::Object(m) = extra {
            panel.as_object_mut().unwrap().extend(m)
        }
        if let Some(info) = replay {
            panel["replay"] = info;
        }
        let mut utf8 = std::mem::take(text).into_bytes();
        utf8.clear();
        serde_json::to_writer(&mut utf8, &panel).expect("HUD JSON");
        *text = String::from_utf8(utf8).expect("serialized UTF-8");
    }
}
