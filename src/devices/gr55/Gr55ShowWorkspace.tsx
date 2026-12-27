import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLocale, useT } from '../../copy';
import { InstrumentScreen } from '../../experience/InstrumentScreen';
import { EnsaioScreen } from '../../experience/EnsaioScreen';
import { ShowScreen } from '../../experience/ShowScreen';
import type { SetupInstrument } from '../../experience/SetupScreen';
import { firstEmptyUserSlot, namedUserSlots, type UserSlotName } from '../../show/userCatalog';
import type { Gr55Editor } from './editor';
import type { createGr55Session } from './intentions/session';
import { INSTRUMENT_PROFILES, PIEZO_BRAND_OPTIONS, calibrationOf } from './instrumentProfiles';
import { ensaioRoute, instrumentoRoute } from './routes';
import { useSystem } from './SystemParts';
import { verifiedFieldHost } from './verifiedFieldHost';

export function Gr55ShowWorkspace({
  editor,
  session,
  catalogNonce,
  onError,
  onScanBusy,
}: {
  editor: Gr55Editor;
  session: ReturnType<typeof createGr55Session>;
  catalogNonce: number;
  onError: (error: unknown) => void;
  onScanBusy?: (busy: boolean) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const navigate = useNavigate();
  const location = useLocation();
  const system = useSystem();
  const path = location.pathname;
  const room =
    path === `/${ensaioRoute}` ? 'som' : path === `/${instrumentoRoute}` ? 'instrumento' : 'show';
  const [fullCatalog, setFullCatalog] = useState<UserSlotName[]>([]);
  const [catalog, setCatalog] = useState<UserSlotName[]>([]);
  const [scanning, setScanning] = useState(true);
  const [ready, setReady] = useState(false);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const scanGen = useRef(0);
  const scanAbort = useRef<AbortController | null>(null);
  const host = useMemo(
    () => verifiedFieldHost(session, editor, system, onError),
    [session, editor, system, onError],
  );
  const instruments = useMemo<SetupInstrument[]>(
    () =>
      INSTRUMENT_PROFILES.map((profile) => {
        const cal = calibrationOf(profile);
        return {
          id: profile.id,
          label: locale === 'pt-BR' ? profile.labelPt : profile.labelEn,
          note: locale === 'pt-BR' ? profile.notesPt : profile.notesEn,
          confirmPickup: Boolean(profile.confirmPiezoBrand),
          bassMode: profile.bassMode,
          playFeel: cal?.playFeel ?? 3,
          lowVelocityCut: cal?.lowVelocityCut ?? (profile.puType.startsWith('PIEZO') ? 4 : 2),
          velocityDynamics: cal?.velocityDynamics ?? 5,
          sensSeed: profile.sensSeed,
          scaleMm: profile.scaleMm,
          defaultCalibrationId: profile.defaultCalibrationId,
          pickups: PIEZO_BRAND_OPTIONS.map((item) => ({
            id: item.id,
            label: locale === 'pt-BR' ? item.labelPt : item.labelEn,
          })),
          calibrations: (profile.calibrations ?? []).map((item) => ({
            id: item.id,
            label: locale === 'pt-BR' ? item.labelPt : item.labelEn,
            note: locale === 'pt-BR' ? item.notesPt : item.notesEn,
            playFeel: item.playFeel,
            lowVelocityCut: item.lowVelocityCut,
            velocityDynamics: item.velocityDynamics,
          })),
        };
      }),
    [locale],
  );

  const refreshCatalog = useCallback(async () => {
    scanAbort.current?.abort();
    const abort = new AbortController();
    scanAbort.current = abort;
    const gen = ++scanGen.current;
    setScanning(true);
    onScanBusy?.(true);
    try {
      const entries = await session.scanUserCatalog(abort.signal);
      if (gen !== scanGen.current) return;
      setFullCatalog(entries);
      setCatalog(namedUserSlots(entries));
      setCatalogFailed(false);
      setReady(true);
    } catch (error) {
      if (gen !== scanGen.current) return;
      onError(error);
      setCatalogFailed(true);
      setReady(true);
    } finally {
      if (gen === scanGen.current) {
        setScanning(false);
        onScanBusy?.(false);
      }
    }
  }, [session, onError, onScanBusy]);

  useEffect(() => {
    void refreshCatalog();
    return () => {
      scanAbort.current?.abort();
      scanGen.current += 1;
      onScanBusy?.(false);
    };
  }, [refreshCatalog, onScanBusy, catalogNonce]);

  if (!ready) {
    return (
      <p className="show-scanning" role="status">
        {t('intention.phases.checking')}
      </p>
    );
  }

  const mix = {
    onGuitarOn: (on: boolean) => {
      void session.setGuitarOn(on);
    },
    onEffectsOn: (on: boolean) => {
      void session.setEffectsOn(on);
    },
    onGuitarLevel: (level: number) => {
      void session.setGuitarLevel(level);
    },
    onEffectsFader: (fader: number) => {
      void session.setEffectsFader(fader);
    },
    onSave: (prefixedName: string) => {
      const slot = session.getState().confirmed?.userSlot;
      if (slot == null) return;
      void session.writePatchName(prefixedName).then((named) => {
        if (!named.ok) return;
        void session.save(slot).then((result) => {
          if (result.ok) void refreshCatalog();
        });
      });
    },
  };

  const catalogProps = {
    catalog,
    catalogFailed,
    onRetryScan: () => {
      void refreshCatalog();
    },
    onSelectSlot: (slot: number) => {
      void session.selectSlot(slot);
    },
  };

  return (
    <fieldset className="show-room-host" disabled={scanning}>
      {room === 'som' ? (
        <EnsaioScreen
          session={session}
          editor={editor}
          host={host}
          firstEmptyUserSlot={firstEmptyUserSlot(fullCatalog)}
          onNewSound={async (slot, name) => {
            const selected = await session.selectSlot(slot);
            if (!selected.ok) return selected;
            return session.writePatchName(name);
          }}
          onCatalogRefresh={() => {
            void refreshCatalog();
          }}
          {...catalogProps}
          {...mix}
        />
      ) : room === 'instrumento' ? (
        <InstrumentScreen session={session} editor={editor} host={host} instruments={instruments} />
      ) : (
        <ShowScreen
          session={session}
          onOpenEnsaio={() => {
            void navigate(`/${ensaioRoute}`);
          }}
          {...catalogProps}
          onGuitarOn={mix.onGuitarOn}
          onEffectsOn={mix.onEffectsOn}
          onGuitarLevel={mix.onGuitarLevel}
          onEffectsFader={mix.onEffectsFader}
        />
      )}
    </fieldset>
  );
}
