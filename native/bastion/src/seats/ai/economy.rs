//! Project several income payments, accounting for paid work. Unfinished capacity is counted once.
use super::*;
mod upkeep;
pub(super) fn advise(v: &View, p: &mut Proposals) {
    if let Some(d) = &v.owner.ai.control
        && d.graded
    {
        upkeep::advise(v, p);
        if d.level < 3 || d.reviewing {
            return;
        }
    }
    let [gold, wood, g_limit, w_limit] = v.income;
    let stock = v.owner;
    let n = v.count(Building::HOUSE);
    let rule = &v.r.siege.shortage;
    let dry = v.pvp() && !v.wave() && v.pace.level >= 3 && wood <= rule.dry_yield;
    trade(v, p, n, dry);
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
    if !building(Building::HOUSE) {
        housing(v, p, n, dry, timber);
    }
    if !building(WAREHOUSE)
        && v.count(WAREHOUSE) < 3
        && (stock.gold + gold * 5 >= g_limit || stock.wood + wood * 5 >= w_limit)
    {
        p.plot(61, WAREHOUSE)
    }
}

fn trade(v: &View, p: &mut Proposals, n: usize, dry: bool) {
    let [gold, wood, g_limit, w_limit] = v.income;
    let stock = v.owner;
    // A forest may be out of reach or exhausted. Replace the mill's missing income by
    // selling surplus gold. Spend only wood delivered by a *previous* decision.
    let rule = &v.r.siege.shortage;
    let mobilize = v.mobilize();
    let war = &v.r.siege.muster;
    let (_, payment) = Sim::barter_quote(v.r, g_limit);
    if (dry || mobilize)
        && n >= rule.min_houses
        && stock.gold > payment * rule.surplus
        && stock.wood < (w_limit as f32 * rule.reserve) as i32
        && (wood * v.r.storage.barter.rate < gold || v.relief())
    {
        p.offer(rule.trade_priority, Order::Barter { wood: true })
    } else if mobilize
        && n >= rule.min_houses
        && stock.wood > (w_limit as f32 * war.wood_reserve) as i32
        && stock.gold < war.gold
    {
        p.offer(rule.trade_priority, Order::Barter { wood: false })
    }
}
fn housing(v: &View, p: &mut Proposals, n: usize, dry: bool, timber: i32) {
    let [gold, _, _, w_limit] = v.income;
    let stock = v.owner;
    // Heavier batteries and reserve columns need more population in a
    // prolonged siege. The smaller marksman force keeps its faster cadence.
    let capacity = if v.offensives() >= v.r.siege.relief && stock.wood > 300 { [28, 30, 44] } else { [28, 23, 31] };
    let mut limit = capacity[v.doctrine()];
    if v.offensives() >= v.r.siege.relief && stock.wood > w_limit / 2 && stock.gold < gold * 3 {
        // A surplus of wood cannot buy a full relief force on its own. Reinvest it in income.
        limit = limit.max(v.r.siege.income_houses);
    }
    let rule = &v.r.siege.shortage;
    let mobilize = v.mobilize();
    let war = &v.r.siege.muster;
    let grow = dry && stock.wood >= rule.wood && v.men.len() >= rule.min_force;
    let invest = mobilize && n < war.homes[v.doctrine()] && v.men.len() >= war.min_army;
    let expand = invest || v.prolonged() && n < limit || grow && n < rule.limits[v.doctrine()];
    let room = v.pop.1 - v.pop.0;
    if expand || room < 5 || n < 14 && gold < 68 && stock.gold < 1500 || v.pvp() && n < 18 && room < 14 {
        let score = if invest && stock.wood >= war.cost {
            war.priority
        } else if grow && expand && stock.gold > rule.gold {
            rule.house_priority
        } else if expand && v.men.len() >= 20 && timber > 100 {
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
}
