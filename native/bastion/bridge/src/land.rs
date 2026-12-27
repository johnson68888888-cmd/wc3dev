//! The launcher's drawing board. A new battlefield is laid out on its own thread, so the page never stops.
use bastion_core::{Catalog, Land, Soil, Spec};
use godot::prelude::*;
use std::sync::{
    Arc,
    mpsc::{Receiver, TryRecvError, channel},
};
type Made = Result<Arc<Land>, String>;
#[derive(Default)]
pub struct Desk {
    job: Option<Receiver<Made>>,
    /// The newest finished land.
    pub land: Option<Arc<Land>>,
    soil: Option<Soil>,
}
fn make(content: &Catalog, spec: &Spec) -> Made {
    Catalog::lay_out(&content.donors(), spec).map(Arc::new)
}
impl Desk {
    /// An older job still running is left to finish unheard.
    pub fn start(&mut self, content: &Catalog, spec: Spec) {
        let (tx, rx) = channel();
        let donors = content.donors();
        self.job = Some(rx);
        std::thread::spawn(move || {
            let _ = tx.send(Catalog::lay_out(&donors, &spec).map(Arc::new));
        });
    }
    pub fn poll(&mut self) -> Option<Made> {
        let made = match self.job.as_ref()?.try_recv() {
            Err(TryRecvError::Empty) => return None,
            Err(TryRecvError::Disconnected) => Err("地图生成失败，请换一个种子".into()),
            Ok(made) => made,
        };
        self.job = None;
        if let Ok(land) = &made {
            self.land = Some(land.clone())
        }
        Some(made)
    }
    /// The land of a match. The one on the drawing board is used again when it is the same.
    pub fn fetch(&mut self, content: &Catalog, spec: &Spec) -> Made {
        if let Some(land) = self.land.as_ref().filter(|l| l.spec == *spec) {
            return Ok(land.clone());
        }
        let land = make(content, spec)?;
        self.land = Some(land.clone());
        Ok(land)
    }
    /// 0 edges, 1 paths, 2 meadow. The meadow is asked for last and frees the rest.
    pub fn layer(&mut self, kind: i32) -> PackedByteArray {
        let Some(soil) = &self.soil else { return PackedByteArray::new() };
        match kind {
            0 => soil.edges.as_slice().into(),
            1 => soil.paths.as_slice().into(),
            _ => {
                let bytes: Vec<u8> = soil.meadow.iter().flat_map(|v| v.to_le_bytes()).collect();
                self.soil = None;
                bytes.as_slice().into()
            }
        }
    }
    pub fn plan(&mut self, land: &Land) -> GString {
        let soil = land.soil();
        let [x, z] = soil.square;
        let json = serde_json::json!({"paths":[soil.width, x, z],"meadow":soil.blocks}).to_string();
        self.soil = Some(soil);
        json.as_str().into()
    }
}
