//! The campaign owns timing, prices and lair layouts. The existing war
//! table supplies all combat figures, including the seven forms.
use super::*;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Chapter {
    pub hell: Hell,
    pub endless: Endless,
    pub seal: Seal,
    pub breed: Breed,
    pub rewind: Rewind,
    pub host: Host,
    pub likes: Likes,
    pub way: Way,
    pub hunt: Hunt,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Hell {
    pub waves: u32,
    pub king_wave: u32,
    pub breach_per_step: usize,
    pub father: UnitKind,
    pub emperor: UnitKind,
    pub delay: u32,
    pub hp: f32,
    pub power: f32,
    pub fury_at: f32,
    pub fury: f32,
    pub drain_cap: f32,
    pub accent: Vec<[f32; 2]>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Endless {
    pub cooldown: u32,
    pub period: u32,
    pub crowd: u32,
    pub extra_spread: f32,
    pub backlog: u32,
    pub rites: [Ritual; 2],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Ritual {
    pub price: [i32; 3],
    pub seconds: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Seal {
    pub shell: crate::war::defs::Window,
    pub deep: f32,
    pub rises: f32,
    pub sinks: f32,
    pub apart: f32,
    pub city: f32,
    pub walls: f32,
    pub camp: f32,
    pub spots: usize,
    pub sites: [Lair; 5],
    pub edge: usize,
    pub rounds: [f32; 4],
    pub city_floor: f32,
    pub apart_floor: f32,
    pub led: u16,
    pub tries: usize,
    pub home: f32,
    pub span: i32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Lair {
    pub kind: String,
    pub site: Building,
    pub scale: f32,
    pub front: f32,
    pub apron: i32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Breed {
    pub slots: [usize; 5],
    pub first: [u32; 5],
    pub each: [u32; 5],
    pub all: [u32; 5],
    pub price: [u32; 3],
    pub per_nest: f64,
    pub hoard: f64,
    pub rebuild: f64,
    pub again: u32,
    pub patience: f32,
    pub batter: f32,
    pub blow: f32,
    pub push: f32,
    pub forced: [bool; 5],
    pub forced_at: f32,
    pub told: [u32; 3],
    pub shown: u32,
    pub cooldown: u32,
    pub rebirth: f64,
    pub max_tax: f64,
    pub grows: f32,
    pub collect: u32,
    pub settle: u32,
    pub look: u32,
    pub mouth: [f32; 4],
    pub ranks: [UnitKind; 5],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rewind {
    pub kneel: f32,
    pub opens: u32,
    pub dust: u32,
    pub first: u32,
    pub each: u32,
    pub all: u32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Host {
    pub enough: usize,
    pub waits: u32,
    pub stage: f32,
    pub near: f32,
    pub late: u32,
    pub lead: f32,
    pub wits: usize,
    pub per_side: usize,
    pub weak: f32,
    pub alone: f32,
    pub watch: f32,
    pub post: f32,
    pub raid: u32,
    pub orders: u32,
    pub nearby: f32,
    pub pressed: f32,
    pub active: f32,
    pub tax: [f32; 2],
    pub length: f32,
    pub late_near: f32,
    pub return_near: f32,
    pub escort: [f32; 6],
    pub care: [f32; 3],
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Likes {
    pub wall: f32,
    pub gun: f32,
    pub range: f32,
    pub distant: f32,
    pub shrine: f32,
    pub house: f32,
    pub work: f32,
    pub machine: f32,
    pub gate: f32,
    pub army: f32,
    pub quiet: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Way {
    pub plan: f32,
    pub near: f32,
    pub hurry: f32,
    pub out: f32,
    pub stuck: f32,
    pub lost: f32,
    pub shut: f32,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Hunt {
    pub look: f32,
    pub gives: f32,
    pub spurns: f32,
    pub healer: f32,
    pub weak: f32,
    pub weak_at: f32,
    pub bare: f32,
    pub bare_r: f32,
    pub heart: f32,
    pub half: f32,
    pub better: f32,
    pub giant: [f32; 5],
    pub home: f32,
    pub past: f32,
    pub caught: f32,
    pub slide: f32,
    pub trample: f32,
    pub growth: f32,
}
impl Seal {
    pub fn is_lair(&self, k: Building) -> bool {
        self.sites.iter().any(|d| d.site == k)
    }
}
impl Chapter {
    pub fn valid(&self, r: &Rules) -> bool {
        let h = &self.hell;
        let e = &self.endless;
        let z = &self.seal;
        let b = &self.breed;
        let w = &self.rewind;
        let a = &self.host;
        let l = &self.likes;
        let v = &self.way;
        let m = &self.hunt;
        let time = |n: u32| (1..=86400).contains(&n);
        let ratio = |f: f32| (0.0..=1.).contains(&f);
        let positive = |f: f32| (0.0001..=1000000.).contains(&f);
        let spoils = &r.war.spoils;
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
            && (1..=100).contains(&z.spots)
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
            && (0..5).all(|i| {
                (1..=5).contains(&b.slots[i])
                    && time(b.first[i])
                    && time(b.each[i])
                    && time(b.all[i])
                    && b.all[i] > b.each[i]
                    && r.war.hard.guards[i] <= 128
            })
            && b.price.iter().all(|n| time(*n))
            && (0.0..0.2).contains(&b.per_nest)
            && (1.0..=50.).contains(&b.hoard)
            && (1.0..=b.hoard).contains(&b.max_tax)
            && (0.0..=b.hoard).contains(&b.rebirth)
            && (0.0..=b.hoard).contains(&b.rebuild)
            && b.ranks.iter().all(|k| matches!(*k, UnitKind::FATTY | UnitKind::WALKER | UnitKind::RUNNER))
            && b.mouth.into_iter().all(positive)
            && ratio(b.forced_at)
            && b.told.windows(2).all(|p| p[0] > p[1])
            && [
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
            && [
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
                m.look,
                m.gives,
                m.spurns,
                m.healer,
                m.weak,
                m.weak_at,
                m.bare,
                m.bare_r,
                m.heart,
                m.half,
                m.better,
                m.home,
                m.past,
                m.caught,
                m.slide,
                m.trample,
                m.growth,
                v.plan,
                v.near,
                v.hurry,
                v.out,
                v.stuck,
                v.lost,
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
