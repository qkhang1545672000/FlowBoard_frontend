import { SubTaskEvaluationItem } from "@/services/board.service";
import { SubTaskStatus } from "@/services/sub-task.service";

export enum TaskPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
}

export type BucketKey =
  | "all"
  | "required"
  | "taskLeaderCreated"
  | "reviewRequested"
  | "passed"
  | "failed"
  | "files";

export type EvaluableStatus =
  | SubTaskStatus.PASSED
  | SubTaskStatus.FAILED
  | SubTaskStatus.PENDING;

export interface GroupedTaskSubTasks {
  taskId: string;
  taskTitle: string;
  columnTitle: string;
  items: SubTaskEvaluationItem[];
  passedCount: number;
  fileCount: number;
}
