//! Landmarks and wildlife. The realms of an authored battlefield of the same size settle on the new land as wholes,
//! and its common landmarks are strewn over the rest.
use super::*;
use crate::math::double;
use serde_json::{Value, json};
/// Ground a pack needs, and how far a member may move from its place in the realm.
const DEN: i32 = 5;
const REACH: i32 = 44;
pub struct Plan {
    /// Cells under the buildings, and all ground nobody may build on.
    pub solid: Vec<bool>,
    pub kept: Vec<bool>,
    sites: Vec<Value>,
    camps: Vec<Value>,
}
struct Picker {
    draw: Draw,
    land: Vec<i32>,
    taken: Vec<(f64, f64, f64)>,
    ring: Vec<(i32, i32)>,
}
fn number(v: &Value, key: &str) -> f64 {
    v[key].as_f64().unwrap_or_default()
}
fn rows<'a>(v: &'a Value, key: &str) -> &'a [Value] {
    v[key].as_array().map_or(&[], Vec::as_slice)
}
/// Open ground a landmark wants, from its main building.
fn yard(site: &Value) -> i32 {
    rows(site, "boxes").first().map_or(7, |b| (number(b, "w").max(number(b, "h")) as i32 + 4).max(7))
}
/// Every cell under the landmark's buildings, as steps from its middle.
fn walls(site: &Value) -> impl Iterator<Item = (i32, i32)> + '_ {
    rows(site, "boxes").iter().flat_map(|b| {
        let [x, z, w, h] = ["x", "z", "w", "h"].map(|k| number(b, k) as i32);
        (-h..=h).flat_map(move |v| (-w..=w).map(move |u| (x + u, z + v)))
    })
}
impl Ground<'_> {
    fn soft(&self, c: usize) -> bool {
        matches!(self.block[c], FREE | TREE)
    }
    /// Level open ground `r` metres round the cell and under all of `site`.
    fn suited(&self, c: usize, r: i32, site: &Value) -> bool {
        let (x, z) = self.at(c);
        let firm = |o: Option<usize>| o.is_some_and(|o| self.level[o] == self.level[c] && self.soft(o));
        x.abs().max(z.abs()) + f64::from(r) + 2. < self.half
            && (-r..=r).all(|dz| (-r..=r).all(|dx| dx * dx + dz * dz > r * r || firm(self.step(c, dx, dz))))
            && walls(site).all(|(dx, dz)| firm(self.step(c, dx, dz)))
    }
    fn gap(&self, p: &Picker, (x, z): (f64, f64), pad: f64, home: f64) -> f64 {
        p.taken.iter().fold(self.away(x, z) - home - pad, |gap, &(tx, tz, r)| {
            gap.min(double::sqrt(double::square(tx - x) + double::square(tz - z)) - pad - r)
        })
    }
    fn nearest(&self, p: &mut Picker, (x, z): (f64, f64), pad: i32, site: &Value) -> Option<usize> {
        let base = p.land[self.home()];
        let c = p.ring.iter().find_map(|&(dx, dz)| {
            let c = self.cell(x + f64::from(dx), z + f64::from(dz))?;
            (p.land[c] == base && self.gap(p, self.at(c), pad.into(), 24.) >= 0. && self.suited(c, pad, site))
                .then_some(c)
        });
        let Some(c) = c else { return if pad > 4 { self.nearest(p, (x, z), pad - 2, site) } else { None } };
        let (x, z) = self.at(c);
        p.taken.push((x, z, pad.into()));
        Some(c)
    }
    /// The roomiest of many drawn places, `far` metres from the camp at least.
    fn strew(&self, p: &mut Picker, pad: i32, site: &Value, far: f64, other: Option<usize>) -> Option<usize> {
        let base = p.land[self.home()];
        let mut best = None;
        let mut most = 2.;
        for _ in 0..2200 {
            let c = p.draw.pick(self.block.len());
            let (x, z) = self.at(c);
            if p.land[c] != base || self.away(x, z) < far {
                continue;
            }
            if let Some((ox, oz)) = other.map(|o| self.at(o))
                && double::sqrt(double::square(ox - x) + double::square(oz - z)) < self.half * 0.9
            {
                continue;
            }
            let gap = self.gap(p, (x, z), pad.into(), 0.);
            if gap > most && self.suited(c, pad, site) {
                best = Some(c);
                most = gap;
                if gap > f64::max(12., self.n as f64 * 0.085) {
                    break;
                }
            }
        }
        if let Some(c) = best {
            let (x, z) = self.at(c);
            p.taken.push((x, z, pad.into()))
        }
        best
    }
    /// Where a realm of radius `r` finds the most open ground, away from the camp and its rivals.
    fn realm(&self, p: &mut Picker, r: f64) -> (f64, f64) {
        let base = p.land[self.home()];
        let room = (self.half - r - 6.).max(4.);
        let mut best = (0., 0.);
        let mut most = f64::NEG_INFINITY;
        for _ in 0..240 {
            let (x, z) = ((p.draw.roll() * 2. - 1.) * room, (p.draw.roll() * 2. - 1.) * room);
            let gap = self.gap(p, (x, z), r, 26.).min(24.);
            let mut open = 0.;
            for k in 0..48 {
                let (a, d) = (f64::from(k) * 2.4, r * double::sqrt(f64::from(k) / 48.));
                if let Some(c) = self.cell(x + double::cos(a) * d, z + double::sin(a) * d)
                    && p.land[c] == base
                    && self.soft(c)
                {
                    open += 1.
                }
            }
            let score = open + gap * 1.5;
            if score > most {
                best = (x, z);
                most = score
            }
        }
        best
    }
    fn settle(&self, row: &Value, c: usize) -> Value {
        let (x, z) = self.at(c);
        let mut row = row.clone();
        row["x"] = json!(x);
        row["z"] = json!(z);
        row["at"] = json!([x / self.half, z / self.half]);
        row
    }
    pub(super) fn dress(&mut self, donors: &[Value]) -> Result<Plan, String> {
        let seed = self.spec.seed;
        let fit: Vec<&Value> = donors.iter().filter(|d| d["n"] == json!(self.n)).collect();
        let layer = &fit.get(seed as usize % fit.len().max(1)).ok_or("没有同样大小的地图")?["layer"];
        let (sites, camps) = (rows(layer, "sites"), rows(layer, "camps"));
        let (land, _) = self.patches(|c| if self.soft(c) { 0 } else { -1 });
        let mut ring: Vec<_> = (-REACH..=REACH)
            .flat_map(|z| (-REACH..=REACH).map(move |x| (x, z)))
            .filter(|(x, z)| x * x + z * z <= REACH * REACH)
            .collect();
        ring.sort_by_key(|(x, z)| x * x + z * z);
        let mut p = Picker { draw: Draw::new(seed.wrapping_mul(37).wrapping_add(29)), land, taken: vec![], ring };
        let mut house = vec![None; sites.len()];
        let mut den = vec![None; camps.len()];
        let mut realm = vec![false; sites.len()];
        for d in rows(layer, "domains") {
            let (x, z) = self.realm(&mut p, number(d, "r"));
            let shift = |v: &Value| (x + number(v, "x") - number(d, "x"), z + number(v, "z") - number(d, "z"));
            let mut held = Vec::new();
            for i in rows(d, "sites").iter().filter_map(|v| v.as_u64()).map(|v| v as usize) {
                realm[i] = true;
                house[i] = self.nearest(&mut p, shift(&sites[i]), yard(&sites[i]) - 3, &sites[i]);
                held.extend(house[i].map(|c| (c, i)))
            }
            for i in rows(d, "camps").iter().filter_map(|v| v.as_u64()).map(|v| v as usize) {
                // A guard stands at the door of its hall, wherever that went.
                let hall = held.iter().find(|(_, s)| sites[*s]["watch"].as_u64() == Some(i as u64));
                den[i] = if let Some(&(c, s)) = hall {
                    let (hx, hz) = self.at(c);
                    self.cell(
                        hx + number(&camps[i], "x") - number(&sites[s], "x"),
                        hz + number(&camps[i], "z") - number(&sites[s], "z"),
                    )
                } else if camps[i]["hall"].is_string() {
                    None
                } else {
                    self.nearest(&mut p, shift(&camps[i]), DEN, &camps[i])
                }
            }
        }
        let mut exit = None;
        for (i, s) in sites.iter().enumerate().filter(|(i, _)| !realm[*i]) {
            let gate = s["appearance"] == "gate";
            house[i] = self.strew(&mut p, yard(s), s, 24., exit.filter(|_| gate));
            if gate {
                exit = house[i]
            }
        }
        // One end of a portal alone leads nowhere.
        let gates: Vec<usize> = (0..sites.len()).filter(|&i| sites[i]["appearance"] == "gate").collect();
        if gates.iter().any(|&i| house[i].is_none()) {
            gates.iter().for_each(|&i| house[i] = None)
        }
        for (i, c) in camps.iter().enumerate().filter(|(_, c)| c["hall"].is_null()) {
            let loose = !rows(layer, "domains").iter().any(|d| rows(d, "camps").contains(&json!(i)));
            if loose && c["id"].is_null() {
                den[i] = self.strew(&mut p, 8, c, 32., None)
            }
        }
        self.furnish(sites, &house, camps, &den)
    }
    fn furnish(
        &mut self,
        sites: &[Value],
        house: &[Option<usize>],
        camps: &[Value],
        den: &[Option<usize>],
    ) -> Result<Plan, String> {
        let nn = self.block.len();
        let mut plan = Plan { solid: vec![false; nn], kept: vec![false; nn], sites: vec![], camps: vec![] };
        let mut cut = Vec::new();
        let disc = |c: usize, r: i32| {
            (-r..=r)
                .flat_map(move |z| (-r..=r).map(move |x| (x, z)))
                .filter(move |(x, z)| x * x + z * z <= r * r)
                .map(move |(x, z)| (c, x, z))
        };
        let mut order = vec![-1; camps.len()];
        for (i, c) in den.iter().enumerate().filter_map(|(i, c)| c.map(|c| (i, c))) {
            order[i] = plan.camps.len() as i32;
            plan.camps.push(self.settle(&camps[i], c));
            cut.extend(disc(c, DEN).filter_map(|(c, x, z)| self.step(c, x, z)))
        }
        for (i, c) in house.iter().enumerate().filter_map(|(i, c)| c.map(|c| (i, c))) {
            let mut row = self.settle(&sites[i], c);
            row["watch"] = json!(sites[i]["watch"].as_u64().map_or(-1, |w| order[w as usize]));
            plan.sites.push(row);
            cut.extend(disc(c, yard(&sites[i]) - 1).filter_map(|(c, x, z)| self.step(c, x, z)));
            for o in disc(c, 2).filter_map(|(c, x, z)| self.step(c, x, z)) {
                plan.kept[o] = true
            }
            for o in walls(&sites[i]).filter_map(|(x, z)| self.step(c, x, z)) {
                plan.kept[o] = true;
                plan.solid[o] = true;
                cut.push(o)
            }
        }
        cut.retain(|&c| self.block[c] == TREE);
        self.fell(&cut);
        Ok(plan)
    }
    /// Cells a command centre may be founded on.
    pub(super) fn sites(&self, corner: &[f32], kept: &[bool]) -> Vec<usize> {
        let (n, m) = (self.n, self.n + 1);
        let good = |c: usize, h: f32| {
            let o = c + c / n;
            self.soft(c) && !kept[c] && [o, o + 1, o + m, o + m + 1].iter().all(|&k| corner[k] == h)
        };
        (0..self.block.len())
            .filter(|&c| {
                let (x, z) = (c % n, c / n);
                (10..n - 10).contains(&x)
                    && (10..n - 10).contains(&z)
                    && (z - 2..=z + 2).all(|z| (x - 2..=x + 2).all(|x| good(z * n + x, corner[c + c / n])))
            })
            .collect()
    }
    pub(super) fn describe(&self, board: &Board, plan: Plan) -> Result<Value, String> {
        let (land, _) = self.patches(|c| if self.soft(c) && !plan.solid[c] { 0 } else { -1 });
        let base = land[self.home()];
        let room: Vec<(f64, f64)> = (0..land.len())
            .filter(|&c| land[c] == base && board.tiles[c][2] & FOUND != 0)
            .map(|c| self.at(c))
            .collect();
        let camp = (f64::from(self.camp.0) + 0.5, f64::from(self.camp.1) + 0.5);
        let far = |a: (f64, f64), b: (f64, f64)| double::square(a.0 - b.0) + double::square(a.1 - b.1);
        let near = |q: &(f64, f64)| far(*q, camp);
        let home = *room.iter().min_by(|a, b| near(a).total_cmp(&near(b))).ok_or("这张图没有能建城的平地，换个种子")?;
        // Cities stand as far apart as the land allows, off the border where it can.
        let mut starts = vec![home];
        for rim in [29., 20., 10.] {
            let inner: Vec<_> = room.iter().filter(|p| p.0.abs().max(p.1.abs()) <= self.half - rim).collect();
            while starts.len() < 8 {
                let gap = |p: &(f64, f64)| starts.iter().map(|s| far(*p, *s)).fold(f64::INFINITY, f64::min);
                let next = inner.iter().max_by(|a, b| gap(a).total_cmp(&gap(b)));
                let Some(next) = next.filter(|p| gap(p) >= 56. * 56.) else { break };
                starts.push(**next)
            }
            if starts.len() >= 3 {
                break;
            }
        }
        if starts.len() < 3 {
            return Err("这张图容不下三座城，换个种子".into());
        }
        let size = match self.n {
            144 => "small",
            192 => "medium",
            256 => "large",
            320 => "huge",
            384 => "giant",
            _ => "vast",
        };
        let mut map = json!(self.spec);
        map["size"] = json!(size);
        map["weather"] = json!("clear");
        map["fog"] = json!("on");
        Ok(json!({
            "key": super::super::CUSTOM, "id": "custom", "name": "自定义", "n": self.n, "map": map,
            "home": home, "starts": starts, "trunks": self.trees.len(),
            "layer": {"sites": plan.sites, "camps": plan.camps, "zones": []},
        }))
    }
}
