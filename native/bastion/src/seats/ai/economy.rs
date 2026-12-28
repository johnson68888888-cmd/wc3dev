//! Project several income payments, accounting for paid work. Unfinished capacity is counted once.
use super::*;
pub(super) fn advise(v: &View, p: &mut Proposals) {
    let [gold, wood, g_limit, w_limit] = v.income;
    let stock = v.owner;
    let n = v.count(Building::HOUSE);
    // Heavier batteries and reserve columns need more population in a
    // prolonged siege. The smaller marksman force keeps its faster cadence.
    let capacity = if v.offensives() >= v.r.siege.relief && stock.wood > 300 { [28, 30, 44] } else { [28, 23, 31] };
    let mut limit = capacity[v.doctrine()];
    if v.offensives() >= v.r.siege.relief && stock.wood > w_limit / 2 && stock.gold < gold * 3 {
        // A surplus of wood cannot buy a full relief force on its own. Reinvest it in income.
        limit = limit.max(v.r.siege.income_houses);
    }
    let expand = v.prolonged() && n < limit;
    let building = |k| v.sites.iter().any(|b| b.k == k && !b.ready());
    let mills = v.count(MILL);
    let timber = stock.wood + wood * 5 - v.plan.demand[1] * 2;
    if !building(MILL)
        && mills < 6
        && timber < 550
        && wood < 12 + n as i32 * 2
        && (v.g.s.trip.is_some() || v.g.s.trees.iter().any(|t| v.g.s.visible(t.p) && t.stock > 0))
    {
        p.plot(
            if mills < 2 {
                106
            } else if timber < 120 {
                90
            } else {
                62
            },
            MILL,
        );
    }
    let room = v.pop.1 - v.pop.0;
    if !building(Building::HOUSE)
        && (expand || room < 5 || n < 14 && gold < 68 && stock.gold < 1500 || v.pvp() && n < 18 && room < 14)
    {
        let score = if expand && v.men.len() >= 20 && timber > 100 {
            88
        } else if n == 0 || room <= 2 {
            111
        } else if room <= 4 {
            90
        } else if v.pvp() && n < 15 && (room < 14 || n < 8) && timber > 80 {
            85
        } else if n < 3 {
            81
        } else if v.hurt {
            45
        } else if stock.gold + gold * 4 < v.plan.demand[0] * 2 + 450 && timber > 110 {
            75
        } else {
            53
        };
        p.plot(score, Building::HOUSE)
    }
    if !building(WAREHOUSE)
        && v.count(WAREHOUSE) < 3
        && (stock.gold + gold * 5 >= g_limit || stock.wood + wood * 5 >= w_limit)
    {
        p.plot(61, WAREHOUSE)
    }
}
