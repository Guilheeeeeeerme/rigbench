import { ReservedField } from '../../protocol/RolandAddressMap';
import type { Translate } from '../../copy';
import { isField, memberOf, type Page, type Section, type StructReference } from './pages';
import { GK_SET_COUNT, SYSTEM, gkSet } from './systemMap';

function mappedKeys(struct: StructReference): string[] {
  return Object.keys(struct.definition.$).filter((key) => {
    const member = memberOf(struct, key);
    return isField(member) && !(member.definition.type instanceof ReservedField);
  });
}

function systemSection(struct: StructReference, slug: string): Section {
  return {
    title: struct.definition.description,
    struct,
    slug,
    keys: mappedKeys(struct),
  };
}

export function buildSystemPages(t: Translate): Page[] {
  void t;
  const reference = (struct: unknown) => struct as StructReference;
  const pages: Page[] = [
    {
      id: 'common',
      title: SYSTEM.common.definition.description,
      sections: [systemSection(reference(SYSTEM.common), 'common')],
    },
    {
      id: 'pedals',
      title: SYSTEM.pedals.definition.description,
      sections: [systemSection(reference(SYSTEM.pedals), 'pedals')],
    },
  ];
  for (let index = 1; index <= GK_SET_COUNT; index += 1) {
    const set = reference(gkSet(index));
    pages.push({
      id: `gk-${index}`,
      title: set.definition.description,
      sections: [systemSection(set, `gk-${index}`)],
    });
  }
  return pages;
}