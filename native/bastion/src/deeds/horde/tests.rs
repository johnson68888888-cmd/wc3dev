use super::*;
use crate::{lab::*, tests::setup};

fn staged(r: &Rules, k: &Kin, slot: Option<usize>) -> Sim {
    let (_, mut g) = setup();
    let play = if slot.is_some() { "cast" } else { "attack" };
    let text = format!(r#"{{"unit":{},"play":"{play}","slot":{}}}"#, k.unit.index(), slot.unwrap_or(0));
    g.exhibit(r, serde_json::from_str::<Exhibit>(&text).unwrap()).unwrap();
    g
}
fn kin<'a>(r: &'a Rules, id: &str) -> &'a Kin {
    r.legion.kin.iter().find(|k| k.id == id).unwrap()
}
/// One of the horde and a guardsman of the player `d` metres before it, on open ground.
pub(super) fn duel(r: &Rules, id: &str, d: f32) -> (Sim, u32, u32) {
    let mut g = staged(r, kin(r, id), None);
    let (me, foe) = (g.s.acting, g.s.raider());
    g.lab = None;
    g.s.units.clear();
    g.s.band = Band::default();
    g.s.difficulty = 1.;
    g.s.spawn(r, foe, kin(r, id).unit, P(0., 0.), false);
    g.s.spawn(r, me, UnitKind::GUARD, P(0., d), false);
    let ids = (g.s.units[0].id, g.s.units[1].id);
    g.s.units[1].max = 1e5;
    g.s.units[1].hp = 1e5;
    g.near.rebuild(&g.s.units);
    g.assemble(r);
    (g, ids.0, ids.1)
}
pub(super) fn body(g: &Sim, id: u32) -> Body {
    *g.s.units.iter().find(|u| u.id == id).unwrap()
}
/// Steps until its move `n` has ended, and returns what it saw of the victim's place at every step.
pub(super) fn play(g: &mut Sim, r: &Rules, id: u32, n: usize) {
    let mut began = false;
    for _ in 0..HZ * 12 {
        g.step(r);
        let act = g.s.band.raiders.iter().find(|m| m.id == id).and_then(|m| m.act);
        began |= act == Some(n);
        if began && act != Some(n) {
            return;
        }
    }
    panic!("move {n} was never finished")
}
#[test]
fn everyone_makes_every_move_and_hits() {
    let (r, _) = setup();
    for k in &r.legion.kin {
        for slot in (1..k.moves.len()).map(|n| Some(n - 1)).chain([None]) {
            let mut g = staged(&r, k, slot);
            let asked = slot.map_or(0, |s| s + 1);
            let (mut seen, mut hurt) = (0, false);
            for _ in 0..HZ * 9 {
                g.step(&r);
                let u = *g.s.units.iter().find(|u| u.k == k.unit).unwrap();
                let act = g.s.band.raiders[0].act;
                seen += u32::from(act == Some(asked) && g.s.band.raiders[0].t == 0.);
                hurt |= g.s.units.iter().any(|q| q.id != u.id && q.hit == g.s.step);
                if let Some((pose, _)) = g.s.deed_pose(&r, &u) {
                    assert!(
                        (80. ..=80. + k.frames.iter().sum::<u32>() as f32).contains(&pose),
                        "{} leaves its clips",
                        k.id
                    )
                }
                assert!(u.pos.0.is_finite() && u.windup == 0 && u.swing == 0)
            }
            assert!(seen > 1, "{} makes {asked} only {seen} times", k.id);
            assert!(
                hurt || matches!(k.moves[asked].look, Look::Howl | Look::Bellow | Look::Muster) || k.moves[asked].chore,
                "{} {asked} strikes nobody",
                k.id
            )
        }
    }
}
#[test]
fn a_plain_blow_hurts_as_much_as_the_row_says() {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "U01", 2.);
    g.s.band.raiders[0].ready = vec![0, u32::MAX];
    let was = body(&g, foe).hp;
    play(&mut g, &r, me, 0);
    let d = &r.units[UnitKind::GUARD];
    let full = r.damage(57. * 0.42, r.units[kin(&r, "U01").unit].attack, d, 0.);
    let lost = was - body(&g, foe).hp;
    assert!(lost > full * 0.4 && lost < full * 1.3, "{lost} of {full}")
}
#[test]
fn fists_in_the_ground_throw_back() {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "U01", 2.);
    g.s.units[1].stun = u32::MAX;
    play(&mut g, &r, me, 1);
    assert!(body(&g, foe).pos.1 > 4., "{:?}", body(&g, foe).pos)
}
#[test]
fn bile_lies_and_burns_for_three_seconds() {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, "U02", 6.);
    let mut most = 0;
    for _ in 0..HZ * 3 {
        g.step(&r);
        most = most.max(g.s.band.after.len())
    }
    assert_eq!(most, 6);
    play(&mut g, &r, me, 0);
    for _ in 0..HZ * 2 {
        g.step(&r)
    }
    assert!(g.s.band.after.is_empty())
}
#[test]
fn the_wing_and_the_worm_cross_to_their_prey() {
    let (r, _) = setup();
    for id in ["U03", "U04"] {
        let (mut g, me, foe) = duel(&r, id, 6.5);
        g.s.units[1].stun = u32::MAX;
        let mut lift: (f32, f32) = (0., 0.);
        while g.s.band.raiders[0].act.is_none() {
            g.step(&r)
        }
        while g.s.band.raiders[0].act.is_some() {
            let y = g.s.raid_lift(&r, &body(&g, me)).unwrap_or_default().0;
            lift = (lift.0.min(y), lift.1.max(y));
            g.step(&r)
        }
        let gap = math::sqrt(body(&g, me).pos.dist2(body(&g, foe).pos));
        assert!(gap < kin(&r, id).range + 0.3, "{id} stops {gap} m short");
        assert!(if id == "U03" { lift.1 > 1.4 } else { lift.0 < -1.9 }, "{id} {lift:?}")
    }
}
#[test]
fn claws_break_armour_and_no_more_than_the_most() {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "S02", 1.5);
    play(&mut g, &r, me, 1);
    let t = g.s.step;
    assert_eq!(g.s.band.broken(foe, t), r.legion.ail.sunder.most);
    assert_eq!(g.s.band.broken(foe, t + ticks(r.legion.ail.sunder.time)), 0.)
}
#[test]
fn a_chain_drags_and_a_song_silences() {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "E02", 8.);
    play(&mut g, &r, me, 2);
    let gap = math::sqrt(body(&g, me).pos.dist2(body(&g, foe).pos));
    assert!(gap < 3.2, "still {gap} m away");
    let (mut g, me, foe) = duel(&r, "E06", 3.);
    play(&mut g, &r, me, 3);
    assert!(g.s.band.hushed(foe, g.s.step))
}
#[test]
fn a_hunter_opens_wounds_and_runs_after_blood() {
    let (r, _) = setup();
    let (mut g, me, foe) = duel(&r, "E04", 2.);
    g.s.band.raiders[0].ready = vec![0, 0, u32::MAX, u32::MAX];
    play(&mut g, &r, me, 1);
    assert!(g.s.band.mark(foe).is_some_and(|m| m.bleed > g.s.step));
    let mut u = body(&g, me);
    u.victim = foe;
    assert_eq!(g.driven(&r, &u), r.legion.passive.scent)
}
#[test]
fn a_howl_drives_the_pack() {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, "E04", 2.);
    g.s.spawn(&r, body(&g, me).seat, kin(&r, "S04").unit, P(-5., -3.), false);
    let hound = g.s.units.last().unwrap().id;
    play(&mut g, &r, me, 3);
    assert_eq!(g.driven(&r, &body(&g, hound)), r.legion.passive.howl.pace)
}
#[test]
fn the_guard_hardens_and_the_siren_cries_as_she_falls() {
    let (r, _) = setup();
    let (mut g, me, _) = duel(&r, "E02", 3.);
    g.s.units[0].hp *= 0.5;
    g.step(&r);
    g.step(&r);
    let mut u = body(&g, me);
    let t = g.s.step;
    let was = u.hp;
    u.damage(t, 100., &mut g.s.events);
    assert!((was - u.hp - 80.).abs() < 1.5, "{}", was - u.hp);
    let (mut g, _, foe) = duel(&r, "E06", 3.);
    let was = body(&g, foe);
    let mut u = g.s.units[0];
    u.damage(1, 1e6, &mut g.s.events);
    g.s.units[0] = u;
    g.step(&r);
    g.step(&r);
    assert_eq!(g.s.band.cries.len(), 1);
    assert!(body(&g, foe).hp < was.hp && body(&g, foe).pos.1 > was.pos.1 + 1.)
}
#[test]
fn a_daze_breaks_a_blow_but_no_skill() {
    let (r, _) = setup();
    for (ready, kept) in [(vec![0, u32::MAX], false), (vec![0, 0], true)] {
        let (mut g, _, _) = duel(&r, "S06", 1.8);
        g.s.band.raiders[0].ready = ready;
        g.step(&r);
        g.step(&r);
        assert!(g.s.band.raiders[0].act.is_some());
        g.s.units[0].stun = g.s.step + 20;
        g.step(&r);
        assert_eq!(g.s.band.raiders[0].act.is_some(), kept)
    }
}
