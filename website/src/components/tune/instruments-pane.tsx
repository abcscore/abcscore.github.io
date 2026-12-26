/**
 * The instruments of the voices below the sheet, which can be folded up.
 *
 * @module
 */
"use client";

import type { ComponentProps, ReactElement } from "react";
import { useState, useSyncExternalStore } from "react";
import { VoiceSettings } from "@/components/voice-settings";
import {
  readStorage,
  subscribeToNothing,
  writeStorage,
} from "@/lib/browser-storage";
import { useTranslation } from "@/lib/i18n/use-translation";

/** What is remembered under whether the instruments are folded open. */
const VOICES_KEY = "abcscore.voices-open";

/** The instruments, folded open or up as the user left them. */
export function InstrumentsPane(
  props: ComponentProps<typeof VoiceSettings>,
): ReactElement {
  const t = useTranslation();
  /** Whether the instruments are folded open, as chosen in this view. */
  const [voicesToggled, setVoicesToggled] = useState<boolean | null>(null);
  const voicesStored = useSyncExternalStore(
    subscribeToNothing,
    readVoicesOpen,
    () => true,
  );
  const voicesOpen = voicesToggled ?? voicesStored;

  /** Folds the instruments open or shut and remembers that. */
  function toggleVoices(): void {
    setVoicesToggled(!voicesOpen);
    writeStorage(VOICES_KEY, String(!voicesOpen));
  }

  return voicesOpen ? (
    <section
      data-sheet-bottom
      aria-label={t("editor.view.instruments")}
      className="bg-desk sticky -bottom-3 z-10 -mb-3 pb-3"
    >
      <button
        type="button"
        aria-expanded="true"
        title={t("editor.view.hideInstruments")}
        onClick={toggleVoices}
        className="border-line bg-paper hover:bg-desk flex w-full items-center gap-2 rounded-t-xl border px-3 py-1.5 text-left text-sm font-medium"
      >
        <span aria-hidden="true">«</span>
        {t("editor.view.instruments")}
      </button>
      <div className="border-line bg-paper max-h-[40dvh] overflow-y-auto rounded-b-xl border border-t-0">
        <VoiceSettings {...props} />
      </div>
    </section>
  ) : (
    // Folded up it takes no room: a small button over the sheet.
    <div data-sheet-bottom className="sticky bottom-0 z-10 -mt-4 h-0">
      <button
        type="button"
        aria-expanded="false"
        title={t("editor.view.showInstruments")}
        onClick={toggleVoices}
        className="border-line bg-paper hover:border-accent hover:text-accent absolute left-2 flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium shadow-md bottom-2"
      >
        {t("editor.view.instruments")}
        <span aria-hidden="true">»</span>
      </button>
    </div>
  );
}

/** Whether the instruments were left folded open - yes to start with. */
function readVoicesOpen(): boolean {
  return readStorage(VOICES_KEY) !== "false";
}
