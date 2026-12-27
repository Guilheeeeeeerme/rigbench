import { useMemo, type JSX } from 'react';
import type { FieldReference, FieldType } from '../protocol/RolandAddressMap';
import type { FieldHost } from '../devices/gr55/FieldControl';
import { FieldControl } from '../devices/gr55/FieldControl';
import { isField, memberOf, type Page } from '../devices/gr55/pages';
import { SYSTEM_ADDRESS, SYSTEM_SPAN } from '../devices/gr55/systemMap';
import { visibleKeys } from '../devices/gr55/visibleKeys';

function fieldLabel(description: string): string {
  return description.replace(/\s*\(GK mode:\w+\)$/, '');
}

function inSystem(address: number): boolean {
  return address >= SYSTEM_ADDRESS && address < SYSTEM_ADDRESS + SYSTEM_SPAN;
}

export function hostWithSystemConfirm(
  host: FieldHost,
  confirmSystemWrite: (fieldLabel: string) => boolean,
): FieldHost {
  return {
    subscribe(listener) {
      return host.subscribe(listener);
    },
    fieldSnapshot(address) {
      return host.fieldSnapshot(address);
    },
    read(field) {
      return host.read(field);
    },
    write<T>(field: FieldReference<FieldType<T>>, value: T) {
      if (inSystem(field.address)) {
        if (!confirmSystemWrite(fieldLabel(field.definition.description))) return;
      }
      host.write(field, value);
    },
  };
}

export function GroupStack({
  pages,
  host,
  locked,
  confirmSystemWrite,
}: {
  pages: readonly Page[];
  host: FieldHost;
  locked: boolean;
  confirmSystemWrite?: (fieldLabel: string) => boolean;
}): JSX.Element {
  const editor = useMemo(
    () => (confirmSystemWrite ? hostWithSystemConfirm(host, confirmSystemWrite) : host),
    [host, confirmSystemWrite],
  );

  return (
    <div className="group-stack">
      {pages.map((page) => (
        <details key={page.id}>
          <summary>{page.title}</summary>
          {page.sections.map((section) => {
            const keys = visibleKeys(editor, section, true);
            if (keys.length === 0) return null;
            const readOnly = new Set(section.readOnlyKeys ?? []);
            return (
              <div key={section.slug} className="advanced-section">
                <h3>{section.title}</h3>
                <div className="fields">
                  {keys.map((key) => {
                    const atom = memberOf(section.struct, key);
                    if (!isField(atom)) return null;
                    return (
                      <FieldControl
                        key={key}
                        editor={editor}
                        field={atom}
                        readOnly={locked || readOnly.has(key)}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </details>
      ))}
    </div>
  );
}