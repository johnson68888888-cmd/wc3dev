//! Catalog, archive and terrain setup for a session.
use super::*;
#[godot_api(secondary)]
impl BastionSim {
    #[func]
    fn legacy(&mut self, request: GString) -> GString {
        self.archive
            .interact(self.content.as_ref(), self.core.as_ref(), self.live.as_ref(), &request.to_string())
            .as_str()
            .into()
    }
    #[func]
    fn catalog(&mut self, folder: GString, mods: GString) -> GString {
        let root = std::path::PathBuf::from(folder.to_string());
        let mods = std::path::PathBuf::from(mods.to_string());
        match Catalog::load(&root, &mods) {
            Err(why) => {
                self.diagnosis = why;
                GString::new()
            }
            Ok(value) => {
                self.diagnosis = value.notices.join("\n");
                let data = value.screen.as_str().into();
                self.content = Some(value);
                data
            }
        }
    }
    /// Starts laying out a new battlefield. False when the options make no sense.
    #[func]
    fn sketch(&mut self, spec: GString) -> bool {
        let (Some(content), Ok(spec)) = (&self.content, serde_json::from_str(&spec.to_string())) else { return false };
        self.desk.start(content, spec);
        true
    }
    /// Empty while the work goes on, then the row of the map, or why there is none.
    #[func]
    fn sketched(&mut self) -> GString {
        let json = match self.desk.poll() {
            None => return GString::new(),
            Some(Ok(land)) => serde_json::json!({"row":land.row}),
            Some(Err(why)) => serde_json::json!({"error":why}),
        };
        json.to_string().as_str().into()
    }
    #[func]
    fn sketch_cells(&self) -> PackedByteArray {
        let Some(l) = &self.desk.land else { return PackedByteArray::new() };
        l.board.thumbnail(l.cold()).as_slice().into()
    }
    #[func]
    fn sketch_chart(&self, size: i32) -> PackedByteArray {
        let Some(l) = &self.desk.land else { return PackedByteArray::new() };
        l.picture(size.clamp(64, 2048) as usize).as_slice().into()
    }
    /// The painted chart of an authored battlefield.
    #[func]
    fn map_chart(&self, k: i32, size: i32) -> PackedByteArray {
        let size = size.clamp(64, 2048) as usize;
        let art = match &self.live {
            Some(l) => l.chart(k as usize, size),
            None => self.core().chart(k as usize, size),
        };
        art.as_slice().into()
    }
    /// How the ground of the match's new battlefield is laid out. Its layers follow with `soil_layer`.
    #[func]
    fn soil_plan(&mut self) -> GString {
        let Some(land) = self.content.as_ref().and_then(Catalog::land) else { return GString::new() };
        self.desk.plan(&land)
    }
    #[func]
    fn soil_layer(&mut self, kind: i32) -> PackedByteArray {
        self.desk.layer(kind)
    }
    /// Rebuilds the tables with a world preset and the player's own values. Empty when they are refused.
    /// The options may carry a `land`: the battlefield to lay out for this match.
    #[func]
    fn reshape(&mut self, folder: GString, mods: GString, preset: GString, options: GString) -> GString {
        let root = std::path::PathBuf::from(folder.to_string());
        let mods = std::path::PathBuf::from(mods.to_string());
        let made = serde_json::from_str::<serde_json::Value>(&options.to_string()).map_err(|e| e.to_string()).and_then(
            |mut options| {
                let spec = options.as_object_mut().and_then(|o| o.remove("land"));
                let options = serde_json::from_value(options).map_err(|e| e.to_string())?;
                let content = Catalog::configure(&root, &mods, &preset.to_string(), options)?;
                let Some(spec) = spec else { return Ok(content) };
                let spec = serde_json::from_value(spec).map_err(|e| e.to_string())?;
                let land = self.desk.fetch(&content, &spec)?;
                content.settle(land)
            },
        );
        match made {
            Err(why) => {
                self.diagnosis = why;
                GString::new()
            }
            Ok(value) => {
                if let Some(l) = &mut self.live {
                    l.adopt(&value)
                } else if let Some(s) = &mut self.core {
                    s.adopt(&value)
                }
                let data = value.screen.as_str().into();
                self.content = Some(value);
                data
            }
        }
    }
}
