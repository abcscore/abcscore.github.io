/**
 * The editor page: the ABC player with all tunes of the tunes folder. The
 * Windows program comes without those example tunes.
 *
 * @module
 */
import type { ReactElement } from "react";
import { ScorePlayer } from "@/components/score-player";
import { IS_DESKTOP } from "@/lib/app-info";
import { loadTunes } from "@/lib/tune-files";

export default function HomePage(): ReactElement {
  return <ScorePlayer tunes={IS_DESKTOP ? [] : loadTunes()} />;
}
