//! Focused checks for step boundaries, including frame recycling in the live worker.
use super::*;
use crate::worker::{Launch, Stream};
use picture::{Picture, angle};
use std::time::{Duration, Instant};

#[test]
fn a_new_mark_does_not_interrupt_a_raised_bow() {
    let (r, mut g) = setup();
    let mut m = Meter::default();
    trial(&mut g, &r, UnitKind::SCOUT, &mut m, Trial::Stand);
    assert!(m.score.shots > 5);
    assert_eq!(m.score.switches, 0, "{:?}", m.score);
    assert_eq!(m.score.early, 0);
}

#[test]
fn another_blow_fades_even_if_it_starts_halfway_through_the_clip() {
    let mut b = blend::Blend::default();
    b.begin(1, 4);
    b.note(1, false, 38.9, 4, false);
    let note = b.note(1, false, 30.2, 5, true);
    assert!(blend::lands(note));
    assert_ne!((note * 1e7).round() as u32 & 7, 0);
}

#[test]
fn a_held_cast_does_not_repeat_the_approach() {
    let (r, mut g) = setup();
    g.s.units.truncate(1);
    let mut v = View::default();
    let k = g.s.units[0].k;
    g.s.units[0].pos.0 += 0.15;
    v.pack(&g, &r);
    g.s.units[0].condition.casting = 20;
    for step in 1..=7 {
        g.s.step = step;
        v.pack(&g, &r);
        let row = &v.batches[k.index()];
        assert_eq!(&row[13..15], &[0., 0.]);
        if row[12] < 20. {
            assert_eq!((row[15] / 512.).floor(), 0.);
        }
    }
    assert!(v.batches[k.index()][12] >= 60.);
    g.s.step += 1;
    g.s.units[0].pos.0 += 0.1;
    v.pack(&g, &r);
    let row = &v.batches[k.index()];
    assert!((row[13] + 0.1).abs() < 1e-5);
    assert!(row[12] >= 60., "a shove during a cast started a walk");
}

#[test]
fn the_forward_clock_has_room_for_the_fastest_feet() {
    let (r, mut g) = setup();
    let mut checked = 0;
    for i in 0..r.units.len() {
        let k = UnitKind::at(i);
        let d = &r.units[k];
        let pace = 19. * d.speed * DT / d.stride;
        if pace <= 63. / 16. || war::lord(k) || d.stride <= 0. {
            continue;
        }
        g.exhibit(&r, Exhibit { unit: Some(i), ..Default::default() }).unwrap();
        let mut v = View::default();
        let u = &mut g.s.units[0];
        u.prev = u.pos;
        u.pos.0 += d.speed * DT;
        u.phase = 0.07;
        v.pack(&g, &r);
        let at = |back| Picture::read(&g, &r, &g.s.units[0], &v, back).unwrap().key;
        let step = (at(0.) - at(1.)).rem_euclid(19.);
        assert!((step - pace).abs() <= 1. / 32., "{k:?} {step} vs {pace}");
        checked += 1;
    }
    assert!(checked > 0);
    let base = include_str!("../../../../../experiments/godot-siege/game/actor.gdshader");
    assert_eq!(base.matches("if(pace>=64.)").count(), 1);
}

#[test]
fn workshop_special_and_basic_run_on_the_directors_clock() {
    let (r, mut g) = setup();
    g.data = "out/data".into();
    for k in [UnitKind::STITCHED, UnitKind::HOUND] {
        g.expedition(&r, 0, r.maps[0].home, 1., true, 0).unwrap();
        let (me, foe) = (g.s.acting, g.s.raider());
        let q = g.s.base(me).unwrap().p.offset(8., 0.);
        g.s.units.clear();
        g.s.spawn(&r, foe, k, q.offset(-1., 0.), false);
        g.s.spawn(&r, me, UnitKind::GUARD, q, false);
        g.s.seats[me].eyes = Default::default();
        let mut v = View::default();
        let mut meter = Meter::default();
        for base in [80., 20.] {
            let mut u = g.s.units[0];
            u.swing = g.s.step;
            u.victim = g.s.units[1].id;
            assert!(g.legion_start(&r, &mut u, q));
            let mut hit = false;
            while u.windup > 0 {
                g.s.units[0] = u;
                v.pack(&g, &r);
                let p = Picture::read(&g, &r, &u, &v, 0.).unwrap();
                assert!((base..base + 20.).contains(&p.key));
                meter.step(&g, &r, &u, &v, false);
                g.s.step += 1;
                assert!(g.legion_advance(&r, &mut u));
                hit |= g.s.units[1].hit == g.s.step;
            }
            assert!(hit);
        }
        assert!(meter.score.frames > 0);
        println!("WORKSHOP {k:?} {} {:?}", meter.score.frames, meter.score.fields());
    }
}

#[test]
fn a_fallen_runner_never_repeats_the_last_step() {
    let (r, mut g) = setup();
    let k = UnitKind::RUNNER;
    g.exhibit(&r, Exhibit { unit: Some(k.index()), play: Play::Die, once: true, ..Default::default() }).unwrap();
    g.s.units[0].goal = Some(P(0., 10.));
    let mut v = View::default();
    for _ in 0..8 {
        g.step(&r);
        v.pack(&g, &r);
        let u = &g.s.units[0];
        if u.age >= 2 {
            let p = Picture::read(&g, &r, u, &v, 1.).unwrap();
            assert_eq!(p.p, u.pos, "age {}", u.age)
        }
    }
    assert!(g.s.units[0].age >= 2)
}

#[test]
fn a_large_army_does_not_cut_from_rest_to_stride() {
    let (r, mut g) = setup();
    g.s.units.truncate(1);
    let mut v = View::default();
    v.pack(&g, &r);
    let mut u = g.s.units[0];
    g.s.step += 1;
    u.pos.1 += 0.16;
    u.phase = (u.phase + 0.16 / r.units[u.k].stride).fract();
    v.blend.begin(14000, g.s.step);
    v.batches[u.k.index()].clear();
    v.actor(&g, &r, &u, 0.);
    let p = Picture::read(&g, &r, &u, &v, 1.).unwrap();
    assert!(p.clip == 0 && p.blend == 1. && p.from >= 60., "blend {} from {}", p.blend, p.from)
}

#[test]
fn a_shove_before_march_moves_once_and_a_portal_has_no_trail() {
    let (r, mut g) = setup();
    let k = UnitKind::GUARD;
    g.exhibit(&r, Exhibit { unit: Some(k.index()), ..Default::default() }).unwrap();
    let mut v = View::default();
    v.pack(&g, &r);
    let mut u = g.s.units[0];
    let start = u.pos;
    g.shove(&mut u, 0., 0.1);
    g.s.units[0] = u;
    g.step(&r);
    let check = |g: &Sim, v: &mut View, at: P| {
        v.pack(g, &r);
        let p = Picture::read(g, &r, &g.s.units[0], v, 1.).unwrap();
        assert!(p.p.dist2(at) < 1e-8, "{at:?} {:?}", p.p)
    };
    check(&g, &mut v, start);
    check(&g, &mut v, start);
    g.s.step += 1;
    let exit = P(50., 50.);
    g.s.units[0].prev = exit;
    g.s.units[0].pos = exit;
    check(&g, &mut v, exit)
}

#[test]
fn frame_recycling_with_one_history_preserves_turns() {
    let (r, mut g) = setup();
    let mut frames = [View::default(), View::default(), View::default()];
    let mut history = blend::Blend::default();
    let mut last = 0.;
    for step in 0..20 {
        let v = &mut frames[step % 3];
        g.s.step = step as u32;
        g.s.units[0].yaw = if step > 5 { 1.5 } else { 0. };
        std::mem::swap(&mut history, &mut v.blend);
        v.pack(&g, &r);
        std::mem::swap(&mut history, &mut v.blend);
        let at = |back| Picture::read(&g, &r, &g.s.units[0], v, back).unwrap().yaw;
        assert!(angle(at(1.) - last).abs() < 1e-5);
        last = at(0.);
    }
    assert!(last > 1.49)
}

#[test]
fn worker_turn_measurement() {
    let (r, mut g) = setup();
    let k = UnitKind::GUARD;
    g.exhibit(&r, Exhibit { unit: Some(k.index()), ..Default::default() }).unwrap();
    g.s.units[0].goal = Some(P(0., 20.));
    g.command(&r, r#"{"op":"all"}"#).unwrap();
    let session = crate::Session { rules: r.into(), game: g, view: View::default(), stage: Default::default() };
    let mut stream = Stream::start(session).unwrap();
    stream.launch(Launch::Resume);
    let start = Instant::now();
    let mut last = 0.;
    let mut max = 0_f32;
    for step in 0..24 {
        if step == 6 {
            let order = json!({"op":"move","p":[20,1]});
            let ticket = stream.command(order.to_string());
            while !stream.replies.iter().any(|r| r.id == ticket && r.error.is_empty()) {
                assert!(!stream.failed && start.elapsed() < Duration::from_secs(10));
                stream.poll();
                std::thread::yield_now();
            }
        }
        if step > 0 {
            stream.request(1);
        }
        while !stream.poll() || stream.frame.tick < step {
            assert!(!stream.failed && start.elapsed() < Duration::from_secs(10));
            std::thread::yield_now()
        }
        let row = stream.frame.batch(k.index() as i32);
        let end = row[2].atan2(row[0]);
        max = max.max(angle(end - row[1] * 1e3 - last).abs());
        last = end;
    }
    println!("WORKER largest turn seam {:.2} deg, final {:.2}", max.to_degrees(), last.to_degrees());
    assert!(last > 1.)
}

#[test]
fn mass_packets_reuse_storage_while_everybody_starts_walking() {
    let (r, _) = setup();
    let mut g = crate::traces::Scene::Mass.start(&r);
    let mut v = View::default();
    v.pack(&g, &r);
    let reserved = v.batches.iter().map(Vec::capacity).sum::<usize>();

    let mut times = [0; 80];
    for stamp in &mut times {
        g.s.step += 1;
        for u in &mut g.s.units {
            u.prev = u.pos;
            if g.s.step % 16 < 8 {
                let step = r.units[u.k].speed * DT;
                u.pos.1 += step;
                u.phase = (u.phase + step / r.units[u.k].stride).fract();
            }
        }
        let start = Instant::now();
        v.pack(&g, &r);
        *stamp = start.elapsed().as_micros();
    }
    times.sort_unstable();
    println!("PACK {} bodies median {} us p95 {} us", g.s.units.len(), times[40], times[75]);
    assert_eq!(reserved, v.batches.iter().map(Vec::capacity).sum::<usize>())
}
