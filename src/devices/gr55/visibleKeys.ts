import { isEnumField } from '../../protocol/RolandAddressMap';
import type { FieldReference } from '../../protocol/RolandAddressMap';
import type { FieldHost } from './FieldControl';
import { effectOfFields, isField, memberOf, type Section } from './pages';

function activeEffectOf(host: FieldHost, section: Section): string | undefined {
  if (!section.typeKey) return undefined;
  const atom = memberOf(section.struct, section.typeKey);
  if (!isField(atom) || !isEnumField(atom.definition.type)) return undefined;
  const result = host.read(atom as FieldReference);
  return result.ok ? String(result.value) : undefined;
}

export function visibleKeys(host: FieldHost, section: Section, showAll: boolean): string[] {
  const essential = new Set(section.essentialKeys ?? []);
  const effectMap = section.typeKey ? effectOfFields(section) : undefined;
  const activeEffect = activeEffectOf(host, section);
  const keys = showAll || essential.size === 0 ? [...section.keys] : [...essential];
  if (!effectMap || !activeEffect) return keys;
  return keys.filter((key) => {
    const owner = effectMap.get(key);
    return owner === undefined || owner === activeEffect;
  });
}