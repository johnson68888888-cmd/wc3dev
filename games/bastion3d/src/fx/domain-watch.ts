// Tells the player once per match and domain whose ground his troops have set foot on.
import { DOMAIN } from '../data/domains.ts';
import { msg } from '../hud/state.ts';
import { t } from '../i18n/t.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { DOMAINS, type DomainSpot, domainAt } from '../world/domain-ground.ts';

/** The match it was told in, and the domains already named. */
const told = { match: G.scn, domains: new Set<DomainSpot>() };

function greeting(d: DomainSpot): string {
  const { name, master } = DOMAIN[d.id];
  return d.march ? t`进入${name}的外围，当地野怪守着这里` : t`进入${name}，${master}在领地最深处`;
}
export function domainWatch(): void {
  if (told.match !== G.scn) {
    told.match = G.scn;
    told.domains.clear();
  }
  if (told.domains.size === DOMAINS.length) return;
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN) continue;
    const d = domainAt(s.x, s.z);
    if (!d || told.domains.has(d)) continue;
    told.domains.add(d);
    msg(greeting(d), 'warn', { x: d.x, z: d.z });
  }
}
