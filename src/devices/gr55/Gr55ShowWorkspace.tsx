import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../copy';
import { ShowScreen } from '../../experience/ShowScreen';
import { namedUserSlots, type UserSlotName } from '../../show/userCatalog';
import type { createGr55Session } from './intentions/session';
import { setupRoute } from './routes';

export function Gr55ShowWorkspace({
  session,
  catalogNonce,
  onError,
  onScanBusy,
}: {
  session: ReturnType<typeof createGr55Session>;
  catalogNonce: number;
  onError: (error: unknown) => void;
  onScanBusy?: (busy: boolean) => void;
}) {
  const t = useT();
  const navigate = useNavigate();
  const [catalog, setCatalog] = useState<UserSlotName[]>([]);
  const [scanning, setScanning] = useState(true);
  const [ready, setReady] = useState(false);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const scanGen = useRef(0);

  const refreshCatalog = useCallback(async () => {
    const gen = ++scanGen.current;
    setScanning(true);
    onScanBusy?.(true);
    try {
      const entries = await session.scanUserCatalog();
      if (gen !== scanGen.current) return;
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

  return (
    <fieldset className="show-room-host" disabled={scanning}>
      <ShowScreen
        session={session}
        catalog={catalog}
        onSelectSlot={(slot) => {
          void session.selectSlot(slot);
        }}
        onGuitarOn={(on) => {
          void session.setGuitarOn(on);
        }}
        onEffectsOn={(on) => {
          void session.setEffectsOn(on);
        }}
        onGuitarLevel={(level) => {
          void session.setGuitarLevel(level);
        }}
        onEffectsFader={(fader) => {
          void session.setEffectsFader(fader);
        }}
        onSave={() => {
          const slot = session.getState().confirmed?.userSlot;
          if (slot == null) return;
          void session.save(slot).then((result) => {
            if (result.ok) void refreshCatalog();
          });
        }}
        onOpenSetup={() => {
          void navigate(`/${setupRoute}`);
        }}
        catalogFailed={catalogFailed}
        onRetryScan={() => {
          void refreshCatalog();
        }}
      />
    </fieldset>
  );
}
