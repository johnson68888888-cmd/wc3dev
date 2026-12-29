//! Check chapter configuration before starting a match.
use super::*;
fn time(n: u32) -> bool {
    (1..=86400).contains(&n)
}
fn ratio(f: f32) -> bool {
    (0.0..=1.).contains(&f)
}
fn positive(f: f32) -> bool {
    (0.0001..=1000000.).contains(&f)
}
impl Chapter {
    pub fn valid(&self, r: &Rules) -> bool {
        self.waves_valid(r)
            && self.sites_valid(r)
            && self.breeding_valid(r)
            && self.timing_valid(r)
            && self.scales_valid()
            && self.hunt_valid()
    }
    fn waves_valid(&self, r: &Rules) -> bool {
        let h = &self.hell;
        let e = &self.endless;
        (1..=100).contains(&h.waves)
            && h.accent.len() == h.waves as usize
            && (1..h.waves).contains(&h.king_wave)
            && h.accent.iter().all(|v| v.iter().copied().all(ratio))
            && (1..=4096).contains(&h.breach_per_step)
            && time(h.delay)
            && ratio(h.fury_at)
            && r.legion.kin.iter().any(|k| k.id == "father" && k.unit == h.father)
            && h.emperor != h.father
            && !crate::model::is_hero(h.emperor)
            && time(e.period)
            && time(e.cooldown)
            && time(e.backlog)
            && time(e.crowd)
            && e.rites.iter().all(|a| time(a.seconds) && a.price.iter().all(|p| (1..=100000).contains(p)))
    }
    fn sites_valid(&self, r: &Rules) -> bool {
        let z = &self.seal;
        (1..=100).contains(&z.spots)
            && (1..=100).contains(&z.tries)
            && (1..=32).contains(&z.edge)
            && z.rounds.iter().copied().all(ratio)
            && ratio(z.shell.share)
            && ratio(z.city_floor)
            && z.led > 0
            && (1..=16).contains(&z.span)
            && z.sites.iter().enumerate().all(|(i, q)| {
                let d = &r.buildings[q.site];
                !r.colony.plots.iter().any(|p| p.site == q.site)
                    && d.hp > 0.
                    && d.gold == 0
                    && d.wood == 0
                    && q.kind.len() == 3
                    && q.kind.is_ascii()
                    && (1..=50).contains(&q.apron)
                    && positive(q.scale)
                    && positive(q.front)
                    && z.sites[..i].iter().all(|p| p.site != q.site && p.kind != q.kind)
            })
    }
    fn breeding_valid(&self, r: &Rules) -> bool {
        let b = &self.breed;
        (0..5).all(|i| {
            (1..=5).contains(&b.slots[i])
                && time(b.first[i])
                && time(b.each[i])
                && time(b.all[i])
                && b.all[i] > b.each[i]
                && r.war.hard.guards[i] <= 128
        }) && b.price.iter().all(|n| time(*n))
            && (0.0..0.2).contains(&b.per_nest)
            && (1.0..=50.).contains(&b.hoard)
            && (1.0..=b.hoard).contains(&b.max_tax)
            && (0.0..=b.hoard).contains(&b.rebirth)
            && (0.0..=b.hoard).contains(&b.rebuild)
            && b.ranks.iter().all(|k| matches!(*k, UnitKind::FATTY | UnitKind::WALKER | UnitKind::RUNNER))
            && b.mouth.into_iter().all(positive)
            && ratio(b.forced_at)
            && b.told.windows(2).all(|p| p[0] > p[1])
    }
    fn timing_valid(&self, r: &Rules) -> bool {
        let b = &self.breed;
        let w = &self.rewind;
        let a = &self.host;
        let spoils = &r.war.spoils;
        [
            b.again, b.look, b.settle, b.collect, b.cooldown, b.shown, w.opens, w.dust, w.first, w.each, w.all,
            a.waits, a.late, a.raid, a.orders,
        ]
        .into_iter()
        .all(time)
            && ratio(w.kneel)
            && w.opens < w.dust
            && w.each < w.all
            && ratio(a.weak)
            && (1..=5).contains(&a.enough)
            && a.wits < 5
            && (1..=5).contains(&a.per_side)
            && spoils.gold >= 0
            && spoils.nest >= 0
            && spoils.rolls <= 32
    }
    fn scales_valid(&self) -> bool {
        let h = &self.hell;
        let e = &self.endless;
        let z = &self.seal;
        let b = &self.breed;
        [
            h.hp,
            h.power,
            h.fury,
            h.drain_cap,
            e.extra_spread,
            z.deep,
            z.rises,
            z.sinks,
            z.shell.within,
            z.city,
            z.walls,
            z.camp,
            z.apart,
            z.apart_floor,
            z.home,
            b.grows,
            b.patience,
            b.batter,
            b.blow,
            b.push,
        ]
        .into_iter()
        .all(positive)
            && self.host_valid()
    }
    fn host_valid(&self) -> bool {
        let a = &self.host;
        let l = &self.likes;
        [
            a.stage,
            a.near,
            a.lead,
            a.alone,
            a.watch,
            a.post,
            a.nearby,
            a.pressed,
            a.active,
            a.length,
            a.late_near,
            a.return_near,
            l.wall,
            l.gun,
            l.range,
            l.distant,
            l.shrine,
            l.house,
            l.work,
            l.machine,
            l.gate,
            l.army,
            l.quiet,
        ]
        .into_iter()
        .all(positive)
    }
    fn hunt_valid(&self) -> bool {
        let a = &self.host;
        let v = &self.way;
        let m = &self.hunt;
        [
            m.look, m.gives, m.spurns, m.healer, m.weak, m.weak_at, m.bare, m.bare_r, m.heart, m.half, m.better,
            m.home, m.past, m.caught, m.slide, m.trample, m.growth, v.plan, v.near, v.hurry, v.out, v.stuck, v.lost,
            v.shut,
        ]
        .into_iter()
        .chain(a.escort)
        .chain(a.tax)
        .chain(a.care)
        .chain(m.giant)
        .all(positive)
    }
}
