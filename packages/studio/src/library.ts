import * as cli from "@asset-studio/cli";

/**
 * The CLI library calls the studio makes. The studio reads and changes the
 * work folder and the settings only through these (S7, DEC-839); tests swap
 * in spies.
 */
export type Library = Pick<
  typeof cli,
  | "approve"
  | "reject"
  | "loadJob"
  | "readIndex"
  | "readNotes"
  | "workPaths"
  | "resolveWorkFolder"
  | "savedWorkFolder"
  | "setWorkFolder"
> & {
  readLedger?: typeof cli.readLedger;
  readCameraEdits?: typeof cli.readCameraEdits;
  setCameraEdit?: typeof cli.setCameraEdit;
  setChin?: typeof cli.setChin;
  saveGlowMask?: typeof cli.saveGlowMask;
  pickTake?: typeof cli.pickTake;
  setStage?: typeof cli.setStage;
  readAnnotations?: typeof cli.readAnnotations;
  addAnnotation?: typeof cli.addAnnotation;
  renderJob?: typeof cli.renderJob;
  estimateRenderCost?: typeof cli.estimateRenderCost;
  qaJob?: typeof cli.qaJob;
  exportJob?: typeof cli.exportJob;
};

export const realLibrary: Library = {
  approve: cli.approve,
  reject: cli.reject,
  loadJob: cli.loadJob,
  readIndex: cli.readIndex,
  readNotes: cli.readNotes,
  readLedger: cli.readLedger,
  readCameraEdits: cli.readCameraEdits,
  setCameraEdit: cli.setCameraEdit,
  setChin: cli.setChin,
  saveGlowMask: cli.saveGlowMask,
  pickTake: cli.pickTake,
  setStage: cli.setStage,
  readAnnotations: cli.readAnnotations,
  addAnnotation: cli.addAnnotation,
  renderJob: cli.renderJob,
  estimateRenderCost: cli.estimateRenderCost,
  qaJob: cli.qaJob,
  exportJob: cli.exportJob,
  workPaths: cli.workPaths,
  resolveWorkFolder: cli.resolveWorkFolder,
  savedWorkFolder: cli.savedWorkFolder,
  setWorkFolder: cli.setWorkFolder,
};

export {
  type AssetKey,
  assetKeys,
  CliError,
  profileKey,
} from "@asset-studio/cli";
