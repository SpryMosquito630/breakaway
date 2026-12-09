import type { Drill } from "../domain/model";
import type { ProgramDefinition } from "../domain/trainingProgram";
export type PackageAsset = {
  file: string;
  kind: string;
  bytes: number;
  sha256: string;
  drillIds: string[];
};
export type Credit = {
  credit: string;
  page: string;
  license: string;
  description: string;
  changes?: string;
  limit?: string;
};
export type PackageDrill = Drill & {
  watch?: string;
  mistake?: string;
  photo: { file: string; attribution: Credit };
  video?: { file: string; poster?: string; attribution: Credit };
};
export type PackageContent = {
  program: ProgramDefinition;
  drills: PackageDrill[];
  assets: PackageAsset[];
};
export type PackageProgress = {
  phase: "media" | "archive" | "handoff";
  completed: number;
  total: number;
};
export type PackageManifest = {
  schemaVersion: 1;
  programId: string;
  programName: string;
  createdAt: string;
  missingVideoIds: string[];
  files: { file: string; bytes: number; sha256: string }[];
};
