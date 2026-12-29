//! Place each domain and keep watched camps aligned with their halls.
use super::*;
impl Ground<'_> {
    pub(super) fn place_domains(
        &self,
        layer: &Value,
        p: &mut Picker,
        house: &mut [Option<usize>],
        den: &mut [Option<usize>],
        realm: &mut [bool],
    ) {
        let (sites, camps) = (rows(layer, "sites"), rows(layer, "camps"));
        for d in rows(layer, "domains") {
            let (x, z) = self.realm(p, number(d, "r"));
            let shift = |v: &Value| (x + number(v, "x") - number(d, "x"), z + number(v, "z") - number(d, "z"));
            let mut held = Vec::new();
            for i in rows(d, "sites").iter().filter_map(|v| v.as_u64()).map(|v| v as usize) {
                realm[i] = true;
                house[i] = self.nearest(p, shift(&sites[i]), yard(&sites[i]) - 3, &sites[i]);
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
                    self.nearest(p, shift(&camps[i]), DEN, &camps[i])
                }
            }
        }
    }
}
