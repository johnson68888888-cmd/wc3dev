//! Command replay verifier. No game window or engine is involved.
use bastion_core::{Catalog, Session};
use std::{env, fs, path::PathBuf, process::ExitCode};
const USAGE: &str = "bastion-replay <data> <record.json> <out.csv> [--save path] [--mods path] [--window \
        first last] [--compare reference.csv]";
fn print_report(report: &bastion_core::Report) {
    println!(
        "pid={} step={} orders={} checks={} wave={} result={} winner={:?} rows={}",
        std::process::id(),
        report.step,
        report.orders,
        report.checks,
        report.wave,
        report.end,
        report.winner,
        report.csv.lines().count() - 1
    );
}
fn run() -> Result<(), String> {
    let mut args = env::args().skip(1);
    let root = PathBuf::from(args.next().ok_or(USAGE)?);
    let file = args.next().ok_or(USAGE)?;
    let output = PathBuf::from(args.next().ok_or(USAGE)?);
    let mut mods = root.join("../../mods");
    let mut reference = None;
    let mut save = None;
    let mut range = None;
    while let Some(flag) = args.next() {
        let arg = args.next().ok_or(USAGE)?;
        match flag.as_str() {
            "--compare" => reference = Some(fs::read_to_string(&arg).map_err(|e| format!("{arg} {e}"))?),
            "--save" => save = Some(fs::read_to_string(&arg).map_err(|e| format!("{arg} {e}"))?),
            "--mods" => mods = arg.into(),
            "--window" => {
                let start = arg.parse::<u32>().map_err(|_| USAGE)?;
                let end = args.next().ok_or(USAGE)?.parse::<u32>().map_err(|_| USAGE)?;
                if start > end {
                    return Err(USAGE.into());
                }
                range = Some(start..=end);
            }
            _ => return Err(USAGE.into()),
        }
    }
    let text = fs::read_to_string(&file).map_err(|e| format!("{file} {e}"))?;
    let content = Catalog::for_recording(&root, &mods, &text)?;
    for notice in &content.notices {
        eprintln!("{notice}")
    }
    let session = Session::from_bake(&content, &root)?;
    let report = if let Some(slot) = save {
        let (_, state) = slot.split_once('\n').ok_or("Missing the local save header")?;
        session.audit_save(&text, state, range)?
    } else {
        session.audit(&text, range)?
    };
    fs::write(&output, &report.csv).map_err(|e| format!("{} {e}", output.display()))?;
    print_report(&report);
    if let Some(csv) = reference {
        report.compare(&csv)?;
    }
    if let Some(error) = report.mismatch {
        return Err(error);
    }
    Ok(())
}
fn main() -> ExitCode {
    if let Err(msg) = run() {
        eprintln!("{msg}");
        ExitCode::FAILURE
    } else {
        ExitCode::SUCCESS
    }
}
