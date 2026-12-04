export {
  dialogFileText,
  spokenSegments,
  ttsRequests,
} from "@asset-studio/formats";

// Library functions the studio calls (S7). The studio never writes the work
// folder itself; it goes through these.
export { CliError } from "./config/errors.js";
export {
  type Env,
  resolveWorkFolder,
  savedWorkFolder,
  settingsPath,
  setWorkFolder,
} from "./config/settings.js";
export {
  type ExportEntry,
  type ExportIndex,
  type ExportResult,
  exportJob,
} from "./export/export.js";
export {
  type AssetKey,
  approve,
  assetKeys,
  loadJob,
  profileKey,
  reject,
} from "./needs/needs.js";
export {
  type QaIssue,
  type QaOptions,
  type QaReport,
  qaJob,
} from "./qa/qa.js";
export {
  estimateRenderCost,
  type RenderJobOptions,
  renderJob,
} from "./render/command.js";
export { readLedger } from "./render/fake-ledger.js";
export type { RenderKind, RenderOutcome } from "./render/registry.js";
export {
  addAnnotation,
  annotationsPath,
  cameraEditsPath,
  formatAnnotationNote,
  pickTake,
  readAnnotations,
  readCameraEdits,
  readIndex,
  readNotes,
  saveGlowMask,
  setCameraEdit,
  setChin,
  setStage,
  type WorkPaths,
  workPaths,
} from "./store/store.js";
