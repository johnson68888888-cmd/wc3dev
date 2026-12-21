// Stone breaker rules for the fixed waves and its contact/death burst.
import { t } from '../i18n/t.ts';

export const BREAKER = {
  name: t`裂石爆尸`,
  from: 6,
  share: 0.15,
  max: 12,
  per: 100,
  health: 1.5,
  speed: 0.9,
  radius: 2.5,
  building: 400,
  soldier: 60,
  essence: 60,
  walls: 12,
} as const;
