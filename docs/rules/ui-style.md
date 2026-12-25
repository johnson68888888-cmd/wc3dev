# UI style: 金雕王城 · 克制版 (restrained carved gold)

Read before changing any HUD, panel, launcher, loading screen or tooltip. The final mock-ups are the reference:
`docs/ui-style/*.webp` (launcher, loading, ops, hero, items, building, buffs; 1600×900). When this file and a mock-up
disagree, this file wins; when code disagrees with either, the code changes.

## Look

- Heavy, carved, worn metal like a big-budget 3D RTS, but restrained: decoration only on outer frames, the central
  wave dial and the console orb. No scrollwork, rivets or gems inside panels; no glossy or flat "plastic" fills.
- Antique gold, not bright gold. Gold is for frames, titles and the one value that matters, never for large fills.
- Dark, slightly warm wells (near-black) hold content; text sits on wells, not on textured metal.
- Original style: no copied layouts, art or logos from existing games.

## Palette (CSS variables in the game's `:root`; one variable per colour, no repeated literals)

| Role | Value |
|---|---|
| Body text (ink) | `#ece3d0` |
| Secondary text / labels (dim) | `#9d9384` |
| Faint text (growth, units) | `#7f7668` |
| Frame and divider line | `#b8955a` (dividers at 20–25 % alpha) |
| Accent (warm highlight) | `#e8a85a`; light accent `#f0cf92`; glow rgb `232,170,90` |
| Title text (solid) | `#e3cfa3`; logo `#dcc596`; epic item title `#c69cf0`; shadow `0 2px 0 #000, 0 3px 8px #000c` |
| Main-attribute mark | `#9c8258` (diamond and label); main value `#e9d3a4` |
| HP / mana / XP bars | `#2b7d36→#6cc25a` / `#1f4a98→#5b97ea` / `#6a48a8→#b894f0` |
| Positive delta | `#8fd47a` |
| Buff / debuff / aura frame | `#5f9c4a` / `#b0473a` / `#b8955a` (+ soft gold glow) |
| Attribute colour bars | strength `#b9573f`, agility `#69a64c`, intellect `#4f7fc4` |
| Selected state | edge `#b8955a` full strength + 2 px bar, text `#f0cf92`, sunk ground: warm glow 17 %→4 % over `#070605`; unselected text `#8c8475` |
| Wave warning | title solid `#a3150b`, cut shadow `#120100`; elite names `#d4c4a6`; separator `#8e1a0c`; filler `#8f7f76` |

## Type

- No metal-effect type anywhere: no gradient fill, sheen, bevel or glow on letters. Text is one solid colour with a
  hard dark drop shadow; the metal look lives in frames, never in letters.
- Titles and panel names: Noto Serif SC 900, solid title colour; unit name 22 px.
- Display moments (logo, wave warning) use the brush face Ma Shan Zheng (the game's `--f-display`), solid colour.
- Body and labels: Noto Sans SC 400/500; labels 11–12 px dim, body 13–14 px ink.
- Numbers: Cinzel 700, lining figures. Big stat 20–28 px; table value 13 px; badge 9–11 px.
- Fonts ship inside the build (offline client): no font CDN.

## Frames and decoration budget

- One carved frame per surface (console, top bar, dialog, tooltip). Inner groups are split by 1 px dividers, never
  by nested frames.
- Sockets (portrait, slots, command buttons) use the same inset gold socket; selected = slightly brighter rim, not
  a new colour.
- At most one ornament per surface (the console orb, the wave dial, the launcher crest). Tooltips: one small
  diamond on the rule under the title.

## Selected state

- Nothing is filled with bright gold, the primary action included.
- The one primary action on a screen (开始战役) is a heavy dark iron plate (`#2b1712`→`#0e0605`) with a matte
  blood-dark core rising from the bottom (`#96180a` at about 50 %), a double thin old-gold edge and a faint dark red
  halo. Label in Ma Shan Zheng, about 42 px, solid bone `#e6d3ab` with a hard black shadow. Hover deepens the red
  core and widens the halo; no shine, bevel or gold fill.
- Every chooser (segmented options, chips, difficulty cards, speed buttons, sub-tabs, side nav) marks the chosen
  item the same way, readable at a glance: a sunk ground darker than an unchosen button with a faint warm glow, a
  1 px old-gold edge at full strength plus a 2 px old-gold bar along the bottom, light warm-gold text at weight 600.
  Unchosen items: dim text (`--unchosen`, a step brighter in the launcher and menus). No gold fill.
- Hover lifts an unchosen item's rim (old gold at 45 %) and its text to ink, always below the chosen edge, so a
  hovered option never reads as the chosen one; a chosen item keeps its look under the mouse.
- Side nav puts the bar on the left (3 px) instead of the bottom and shifts the chosen item 4 px right.
- Settings pages use only the rows of `hud/settings-widgets.tsx`: name left, control in the shared right column, the
  explanation in the name's tooltip. Text nav and headings, no icons, no frame per row. On / off is a `switch`.
- Launcher options (map, rules) use only `OptionRow` (`hud/option-row.tsx`): name left, all choices visible right.
- A setting, map option or rule that differs from its default carries the mark before its name and the default in its
  tooltip; each such page has one reset, disabled with a reason while nothing is changed.
- Leaving or losing a match asks first and offers to save (`ConfirmSheet`).
- On / off toggles standing alone (声音, 全屏, 消息) use the chosen look when on and keep ink text when off.
- One shared selected-state rule (`style/chooser.css`: `.bev` with `aria-pressed` / `aria-selected` inside a
  fieldset, nav, tab list or group, `.chosen` for a lone one); screens never restyle it.

## Wave warning (the one red moment)

- Red is for danger only and appears in full only for the wave warning; the rest of the HUD stays dark gold.
- Layers: a screen-edge dark red vignette that breathes slowly (about 2.4 s, opacity 1→0.72), centre untouched; a
  soft-edged dark blood haze behind the text (no hard band, no frame).
- Text: small dim-red kicker (夜幕降临), title in Ma Shan Zheng at about 104 px, solid near-black blood red with a
  hard black cut shadow and a dim red bloom behind. Under it the elites, in the same brush face at about 32 px, solid
  bone white `#d4c4a6` with a hard black shadow, split by a small dark red diamond; no tags, boxes or frames. The
  filler words (混在尸群中) are small dim serif `#8f7f76`.
- No particles, shake or flashing by default; keep it to these layers.

## Selection panel (one component for heroes, units and buildings)

Columns, left to right, inside the console's selection well:

1. **Portrait** with level badge (the badge is the only place the level appears).
2. **Main column**: name (+ short type for buildings), HP bar, mana bar and XP bar when the unit has them, the three
   attributes for heroes, then the status row pinned to the bottom.
3. **Combat column**: two big rows, 攻击 and 护甲 (type icon + label + number + green delta), then a two-column
   table of secondary stats (射程, 攻速, 移速, 视野, 暴击, 闪避, 击杀, …). Buildings use the same rows and
   table.
4. **Slots column**: inventory for heroes, garrison for buildings.

Heroes and buildings differ only in data. Empty space in a building's main column is kept for build / upgrade
progress; do not fill it with text.

## Information once

- Each fact appears in one place. Before adding text, check the panel, the command card and the icon it describes.
- Level: portrait badge only. Main attribute: the attribute mark only. Repairable: the 修理 command only.
  Garrisoned: the garrison column only. Flammable / burning: the burn status icon only. Damage and armour type: the
  icon of 攻击 / 护甲 and its hover note, never a table row.
- No explanatory or hint text on panels ("每次射击间隔", "Tab 切换", "拖到地面丢弃", "已选：…", slogans).
  Hotkeys show as key caps on buttons; explanations live in tooltips.
- A summary shows only what the screen does not show elsewhere. The launch bar is the exception: it stays under every
  launcher page and names the map, difficulty, waves and rules that 开始战役 will start.
- Growth per level sits next to the number (`27 +2.2/级`), not on its own line.

## Main attribute

- A 4 px gold diamond and dim gold 10 px 「主属性」 after the attribute name; the value is a slightly warmer ink.
- No filled badge, no glow, no bright gold block.

## Status row (buffs, debuffs, auras)

- Bottom of the main column, one row, left to right: auras, buffs, a thin separator, debuffs.
- 28 px icon in a 2 px frame: green buff, red debuff, gold aura with a soft glow.
- Remaining time: a dark conic sweep over the icon plus seconds in a small strip at the icon's bottom.
- Stacks: a small red badge at the top-right; omitted at 1 stack. Permanent effects (auras) show no time.
- Hover: tooltip with name, kind · remaining time · stacks (kind coloured), effect in numbers, source and how to
  remove it.

## Command buttons (2026-12-17)

- Use a square 4 × 4 grid. Painted skills, buildings and unit portraits fill each socket to the inner rim.
- Use the approved model reference art for static portraits. If missing, use the same model as the live portrait.
- No visible scrollbars in the game. Wrap descriptions within the panel. Long lists keep wheel and keyboard access.
- A button shows its icon, the hotkey cap (top-left) and small state marks only; names, costs and seconds-as-words
  live in the tooltip. Nothing on a button may squeeze the icon or spill over its edge.
- One state at a time over the icon: cooling down keeps the icon's colour under the sweep; short of mana adds a
  `--mana` wash; short of gold or wood half-desaturates; any other refusal is the full grey.
- Cooldown: a 60 % black sweep that recedes clockwise from 12 o'clock, whole seconds centred on the icon (none under
  1 s); a single 350 ms inner-rim flash when it ends. Training and research use the sweep without seconds.
- Autocast: able but off = four L corner marks in `--trim`; on = a thin rim plus two light segments running
  clockwise round the edge once per 1.6 s. No glow or breathing, so it never reads as the chosen or aimed edge.
  Reduced motion stops the segments where they are.
- Hero card (user-approved, R-070): row 2 = patrol and the ultimate beside it, row 3 = the four other skills, row 4 =
  the four talent tiers. Slots never move. Learning is the + at the skill's top-right; levels are pips along the
  bottom edge.
- A greyed button still shows its tooltip with the reason: use `aria-disabled` and block the click in code, never
  `disabled` with `pointer-events: none`.

## Targets

- A control that must look small still answers at least 24 px each way at 1080p: list it in `style/reach.css`, which
  extends its target into the gap round it. `ui-audit.spec.ts` measures the targets of the match screens.

## Interface size and window shape

- 界面缩放 enlarges the whole HUD. The console and the top bar need `UI_ZOOM.consoleW` / `topW` layout px (data/view.ts);
  with less they shrink to the window's width (`--console-fit`, `--top-fit`), so their parts never run into each other.
  A wider panel in either raises its number. `ui-scale.spec.ts` checks every size, four window shapes, both languages.

## Names and small HUD parts

- A name takes one line; a longer one ends in an ellipsis and shows in full in the tooltip. A name never pushes
  numbers or buttons on its row out of place.
- Top-right bar: the speed steps (0.5× 1× 2× 3×) and 「菜单」 stay text; pause, spectate, sound (slashed when off),
  fullscreen and messages are 28 × 28 line icons in the `hud/icons/` style. Tooltips give the name and hotkey;
  on / off uses the selected style.
- Hero shortcut (top-left): beside the portrait the name (13 px serif), a 6 px health bar and a 4 px mana bar; a
  2 px experience line along the portrait's bottom edge; hero autopilot is a 24 × 24 icon toggle beside it.
- Aiming: one small tag with the skill name and a `右键` key cap (right-click cancels), no sentence.
- Tooltips and hint bubbles never cover the wave plate or the boss bar; they move to the other side instead.

## Tooltips and hover notes

- One frame, title in solid serif, optional key cap at the right, a rule with a small diamond, then body.
- Body: effect in numbers first; comparison rows as a two-column grid (label dim, value ink); positive changes green.
- Footer only for one fact the player acts on (sell price, upgrade time), dim 11–12 px.
- Anchor the tooltip above the hovered element, inside the screen, never covering that element.

## Reuse

- One selection-panel component, one status-row component, one tooltip component, one stat-table component; screens
  pass data, never restyle them.
- Colours, sizes and spacing come from `:root` variables; a new colour is a new variable used everywhere it applies.

## Bastion3d technology

- Put a single F3 button in the centre jewel of the bottom console. Its thin old-gold rim shows the most advanced
  job. Hover lists current work and percentages, with identical idle queues grouped by count.
- F3 toggles the screen over the battle. Esc closes it first. Keep army and city tabs by the title, with dark fill,
  a fine aged-gold outline and warm type on the active tab. Keep the entire tree visible without scrolling.
- Start each group with its building portrait. Connect the square nodes and branch the mutually exclusive choices.
  Put every label under its icon, centred. Show each exclusive pair side by side with 或 between the choices.
  Dim unavailable nodes, lock prerequisites, sweep the tile while working and mark completion. Explain the lock
  on hover and in the right pane. The selected node drives its effect, price, duration and start or cancel action.
- Keep ordinary research, legion forging and shared level upgrades out of the command card. Local wall work and
  the frost tower's active skill stay there. Use distinct Tripo art at both atlas densities.
