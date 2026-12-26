/**
 * The shown file, in the tuning the user reads it in.
 *
 * @module
 */
"use client";

import type { ReactElement, Ref } from "react";
import { useMemo } from "react";
import type { TuneViewHandle } from "@/components/tune-view";
import { TuneView } from "@/components/tune-view";
import { baseName } from "@/lib/file-names";
import { useTranslation } from "@/lib/i18n/use-translation";
import { movedHistory, movedText, tuningNotice } from "@/lib/moved-text";
import { TUNING_LABELS } from "@/lib/notation-labels";
import type { Tab } from "@/lib/open-tabs";
import { isDirty } from "@/lib/open-tabs";
import { updatePreferences } from "@/lib/preferences";
import { isRtttlFileName } from "@/lib/rtttl/format";
import type { Tuning } from "@/lib/transposition";
import { soundShift, TUNINGS } from "@/lib/transposition";

type OpenFileProps = {
  file: Tab;
  /** The tuning of the instrument the notes are shown for. */
  tuning: Tuning;
  /** Tells what the user changed. */
  onChange: (change: Partial<Tab>) => void;
  onSave: () => void;
  onSelection: (selected: boolean) => void;
  transportSlot: HTMLElement | null;
  toolbarHidden: boolean;
  onToolbarHidden: (hidden: boolean) => void;
  ref: Ref<TuneViewHandle>;
};

/**
 * The editor of the shown file.
 *
 * @remarks
 * The file holds the notes as they sound; the editor shows them the way an
 * instrument of the chosen tuning reads them.
 */
export function OpenFile({
  file,
  tuning,
  onChange,
  onSave,
  onSelection,
  transportSlot,
  toolbarHidden,
  onToolbarHidden,
  ref,
}: OpenFileProps): ReactElement {
  const t = useTranslation();
  const history = useMemo(
    () => movedHistory(file.history, tuning, true),
    [file.history, tuning],
  );

  return (
    <TuneView
      key={`${file.id}@${file.revision}@${tuning}`}
      ref={ref}
      text={movedText(file.draft, tuning, true)}
      ringtoneTitle={
        isRtttlFileName(file.fileName) ? baseName(file.fileName) : null
      }
      soundShift={soundShift(tuning)}
      viewNote={tuningNotice(tuning, t)}
      viewResetLabel={t("shell.menu.view.tuning", {
        tuning: t(TUNING_LABELS[TUNINGS[0]]),
      })}
      onViewReset={() => updatePreferences({ viewTuning: TUNINGS[0] })}
      storageKey={file.storageKey}
      dirty={isDirty(file)}
      history={history}
      onChange={(draft) =>
        onChange({ draft: movedText(draft, tuning, false), preview: false })
      }
      onHistory={(next) =>
        onChange({ history: movedHistory(next, tuning, false) })
      }
      onSave={onSave}
      transportSlot={transportSlot}
      onSelection={onSelection}
      toolbarHidden={toolbarHidden}
      onToolbarHidden={onToolbarHidden}
    />
  );
}
