//! Assemble building details and the HUD from one pass over the army.
use super::*;
#[derive(Default)]
struct Army {
    hp: f32,
    max: f32,
    n: usize,
    first: Value,
    muster: console::Muster,
    groups: crate::tactics::Roster,
    foes: usize,
    totals: [u32; crate::seats::CAPACITY],
    aide: crate::seats::deputy::Marked,
}
impl Sim {
    /// The way an engine last shot and the step it did. Engines turn towards it.
    fn aimed(&self, b: &Site) -> Option<(f32, f32, u32)> {
        if !matches!(b.k, Building::BALLISTA | Building::CATAPULT | Building::DOCK) && !release::own(b.k) {
            return None;
        }
        let shot = self.s.shots.iter().filter(|m| m.src == b.p).max_by_key(|m| m.fired)?;
        Some((shot.dst.0 - b.p.0, shot.dst.1 - b.p.1, shot.fired))
    }
    /// A gate raises its bars for its own people.
    fn ajar(&self, b: &Site) -> bool {
        let mut near = false;
        if matches!(b.k, Building::GATE | Building::MAW) && b.ready() {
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
    fn site_panel(&self, r: &Rules, b: &Site) -> Value {
        let s = &self.s;
        let d = b.spec(r, &s.seats[b.seat].tech);
        let progress = 1. - b.left as f32 / b.time(d, r) as f32;
        let fire = self.fire_left(r, b);
        let tenths = |steps: u32| steps.saturating_mul(10).div_ceil(HZ) as f32 * 0.1;
        let following = (b.seat == s.acting).then(|| b.follower(&s.units, &self.near)).flatten();
        let crew: Vec<_> = b.crew.iter().map(|u| json!([u.k, u.hp, u.max, u.score])).collect();
        let train = b.queue.first().map_or(0., |k| b.trained as f32 / r.preset.build_ticks(r.units[*k].seconds) as f32);
        json!({"id":b.id,
            "seat":b.seat,
            "own":b.seat==s.acting,
            "marked":self.ui.wards.contains(&b.id),
            "ally":s.friendly(b.seat),
            "hostile":s.enemy(b.seat),
            "k":b.k,
            "x":b.p.0,
            "z":b.p.1,
            "y":self.height(b.p),
            "hp":b.hp,
            "progress":progress,
   "tier":s.seats[b.seat].tech.level(b.k)+usize::from(b.deep),
            "max":b.max_hp(r,&s.seats[b.seat].tech),
            "seats":s.seats[b.seat].tech.seats(r,b.k),
            "crew":crew,
   "burning":fire>0,
            "burnLeft":tenths(fire),
            "buildLeft":tenths(b.left),
            "upgradeLeft":tenths(b.winter.saturating_sub(s.step)),
   "heat":(b.heat/r.build.ignite_heat).clamp(0.,1.),
            "winter":b.winter.saturating_sub(s.step),
            "vertical":b.vertical,
            "busy":s.seats[b.seat].tech.busy(b.id),
   "queue":b.queue,
            "train":train,
            "repair":b.repair.is_some(),
            "making":s.seats[b.seat].colony.as_ref().is_some_and(|c|c.busy(b.id)),
            "aim":self.aimed(b),
            "open":self.ajar(b),
            "front":s.lair_front(b).or_else(||r.arcane.tower(b.k).map(|_|s.spire_front(b.seat,b.p))),
            "spire":s.spire_note(r,b.id),
            "mech":s.plant_note(r,b.id),
            "cool":b.cool.saturating_sub(s.step),
            "rally":if b.seat==s.acting {following.map(|u|u.pos).or(b.rally)}else{None},
            "follow":following.map(|u|u.id),
            "trees":b.trees.len(),
            "fresh":b.hit>0&&s.step-b.hit<5*HZ})
    }
    fn army_panel(&self, r: &Rules, roster: &mut Vec<u32>) -> Army {
        let s = &self.s;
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
        Army { hp, max, n, first, muster, groups, foes, totals, aide }
    }
    pub(crate) fn summary_into(&self, r: &Rules, roster: &mut Vec<u32>, text: &mut String, replay: Option<Value>) {
        let s = &self.s;
        let sites: Vec<_> =
            s.sites.iter().filter(|b| b.hp > 0. && s.sees_site(r, b)).map(|b| self.site_panel(r, b)).collect();
        let Army { hp, max, n, first, muster, groups, foes, totals, aide } = self.army_panel(r, roster);
        let viewer = &s.seats[s.acting];
        let home = s.centre();
        let site = self.site_index(self.ui.site).map_or(0, |i| self.s.sites[i].id);
        let mut panel = json!({"seat":s.acting,
            "deputy":viewer.ai.deputy,
            "aide":aide.show(self,r),
            "home":home,
            "step":s.step,
            "war":s.watch(r),
            "chapter":self.chapter_board(r),
            "night":s.night(r),
            "sight":s.sight(r),
            "dawn":(s.phase().start+ticks(r.climate.night.len)).saturating_sub(s.step),
            "wave":s.phase().number,
            "waveLimit":s.wave_limit(r),
            "endless":s.endless(r),
            "next":s.phase().next.saturating_sub(s.step),
            "gold":viewer.gold,
            "wood":viewer.wood,
   "sites":sites,
            "roster":roster,
            "health":[hp,max],
            "unit":first,
            "count":n,
            "selected":site,
            "clock":self.history.clock,
            "kills":viewer.kills,
            "deaths":viewer.deaths,
   "vision":viewer.eyes.revision,
            "trip":s.trip,
            "direction":s.phase().direction,
            "difficulty":s.difficulty,
            "foes":foes,
            "allies":s.soldier_count(),
            "pop":self.population(r),
            "income":self.revenue(r)});
        let extra = self.extra_panel(r, site, groups, n, totals, &muster);
        if let Value::Object(m) = extra {
            panel.as_object_mut().unwrap().extend(m)
        }
        if let Some(info) = replay {
            panel["replay"] = info;
        }
        Self::write_panel(text, &panel)
    }
    fn write_panel(text: &mut String, panel: &Value) {
        let mut utf8 = std::mem::take(text).into_bytes();
        utf8.clear();
        serde_json::to_writer(&mut utf8, panel).expect("HUD JSON");
        *text = String::from_utf8(utf8).expect("serialized UTF-8");
    }
    fn extra_panel(
        &self,
        r: &Rules,
        site: u32,
        groups: crate::tactics::Roster,
        n: usize,
        totals: [u32; crate::seats::CAPACITY],
        muster: &console::Muster,
    ) -> Value {
        let s = &self.s;
        let viewer = &s.seats[s.acting];
        json!({"grid":s.grid(r,s.acting),
            "company":s.company(r,totals),
            "orders":groups.show(self,r,n),
            "contracts":s.recruitment(r,site),
            "outposts":s.outposts(r),
            "dens":s.dens(r),
            "cargo":viewer.kit.revision,
            "picking":viewer.kit.pending,
            "shop":s.trading(r),
            "belt":viewer.kit.belt,
            "item_cd":viewer.kit.ready,
            "haste":viewer.kit.haste,
            "double":viewer.kit.double,
   "tech":viewer.tech,
            "bonus":viewer.tech.boost,
            "status":s.end,
            "heavy":s.heavy,
            "matchup":s.matchup as u8,
            "trial":s.trial,
            "hero":viewer.hero,
            "xp":viewer.leader.xp,
            "leader":s.champion_info(r,&viewer.sheet),
            "risen":s.risen(r),
            "forged":s.forged(r),
            "ancients":s.ancient_info(r),
            "dragon":viewer.leader.dragon,
            "console":self.console(r,muster),
            "lab":self.lab_note(r)})
    }
}
