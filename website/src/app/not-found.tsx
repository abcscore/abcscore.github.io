/**
 * The page for every address that has no page (404).
 *
 * @module
 */
import type { ReactElement } from "react";
import { NotFoundNotice } from "@/components/not-found-notice";

export default function NotFoundPage(): ReactElement {
  return <NotFoundNotice />;
}
