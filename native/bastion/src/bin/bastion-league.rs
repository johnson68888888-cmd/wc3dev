//! Run one independent headless campaign. The runner controls the number of concurrent processes.
use bastion_core::league::Fixture;
use std::{env, path::Path, process::ExitCode};
const USAGE: &str = "bastion-league <data> <group> <seed> <rotation> <map-index> <out> [moves.json]";
fn run() -> Result<(), String> {
    let args = env::args().skip(1).collect::<Vec<_>>();
    let [root, group, seed, rotation, map, out, extra @ ..] = args.as_slice() else { return Err(USAGE.into()) };
    if extra.len() > 1 {
        return Err(USAGE.into());
    }
    let fixture = Fixture {
        group,
        seed: seed.parse().map_err(|_| USAGE)?,
        rotation: rotation.parse().map_err(|_| USAGE)?,
        key: map.parse().map_err(|_| USAGE)?,
    };
    fixture.play(Path::new(root), Path::new(out), extra.first().map(Path::new))?;
    Ok(())
}
fn main() -> ExitCode {
    if let Err(why) = run() {
        eprintln!("{why}");
        return ExitCode::FAILURE;
    }
    ExitCode::SUCCESS
}
