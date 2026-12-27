import { ReservedField } from '../../protocol/RolandAddressMap';
import type { FieldReference, FieldType } from '../../protocol/RolandAddressMap';
import type { GkMode } from './editor';
import { buildPages, isField, memberOf, type StructReference } from './pages';
import { GK_SET_COUNT, SYSTEM, gkSet } from './systemMap';

export type RoomScope = 'patch' | 'system';

export interface CatalogField {
  fieldId: string;
  area: RoomScope;
  field: FieldReference<FieldType<unknown>>;
}

function systemStructKeys(struct: StructReference): string[] {
  return Object.keys(struct.definition.$).filter((key) => {
    const member = memberOf(struct, key);
    return isField(member) && !(member.definition.type instanceof ReservedField);
  });
}

function systemBlockCatalog(block: 'common' | 'pedals', struct: unknown): CatalogField[] {
  const reference = struct as StructReference;
  return systemStructKeys(reference).map((key) => ({
    fieldId: `system.${block}.${key}`,
    area: 'system' as const,
    field: memberOf(reference, key) as FieldReference<FieldType<unknown>>,
  }));
}

export function patchCatalog(mode: GkMode): CatalogField[] {
  const fields: CatalogField[] = [];
  for (const page of buildPages(mode)) {
    for (const section of page.sections) {
      for (const key of section.keys) {
        fields.push({
          fieldId: `patch.${page.id}.${section.slug}.${key}`,
          area: 'patch',
          field: memberOf(section.struct, key) as FieldReference<FieldType<unknown>>,
        });
      }
    }
  }
  return fields;
}

export function systemCatalog(): CatalogField[] {
  const fields: CatalogField[] = [
    ...systemBlockCatalog('common', SYSTEM.common),
    ...systemBlockCatalog('pedals', SYSTEM.pedals),
  ];
  for (let index = 1; index <= GK_SET_COUNT; index += 1) {
    const set = gkSet(index) as unknown as StructReference;
    for (const key of systemStructKeys(set)) {
      fields.push({
        fieldId: `system.gkSet${index}.${key}`,
        area: 'system',
        field: memberOf(set, key) as FieldReference<FieldType<unknown>>,
      });
    }
  }
  return fields;
}

export function fieldById(fieldId: string, mode: GkMode): CatalogField | undefined {
  return [...patchCatalog(mode), ...systemCatalog()].find((entry) => entry.fieldId === fieldId);
}