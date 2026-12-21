export type CharacterArchetype = 'sorcerer' | 'curse' | 'heavenly_restriction';

export interface HeavenlyRestrictionProfile {
  archetype: 'heavenly_restriction';
  maxCe: 0;
  currentCe: 0;
  allowsSpells: false;
  allowsKokusen: false;
  martialArtsOnly: true;
  speedBonus: number;
  highDamageMitigationThreshold: number;
  highDamageMitigationRatio: number;
  weaponSlotEnabled: true;
}

export const HEAVENLY_RESTRICTION_BASE: HeavenlyRestrictionProfile = {
  archetype: 'heavenly_restriction',
  maxCe: 0,
  currentCe: 0,
  allowsSpells: false,
  allowsKokusen: false,
  martialArtsOnly: true,
  speedBonus: 6,
  highDamageMitigationThreshold: 30,
  highDamageMitigationRatio: 0.25,
  weaponSlotEnabled: true,
};

export function isHeavenlyRestriction(card: {
  id?: string;
  name?: string;
  maxCe?: number;
  archetype?: string;
}): boolean {
  if (card.archetype === 'heavenly_restriction') return true;
  if ((card.maxCe ?? 0) <= 0) return true;
  return /^(maki|toji)\b/i.test((card.id ?? card.name ?? '').trim());
}

export function applyHeavenlyRestrictionMitigation(
  incomingDamage: number,
  profile: HeavenlyRestrictionProfile = HEAVENLY_RESTRICTION_BASE
): number {
  if (incomingDamage < profile.highDamageMitigationThreshold) {
    return incomingDamage;
  }
  return Math.max(1, Math.round(incomingDamage * (1 - profile.highDamageMitigationRatio)));
}
