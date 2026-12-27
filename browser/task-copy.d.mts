export type TaskRow = Readonly<{ line: number; checked: boolean }>;

export type TaskResult =
  | { status: "ready"; copy: Blob; matches(file: Blob): Promise<boolean> }
  | { status: "missing" | "unchanged" }
  | { status: "review"; stage: "open" | "edit" | "reopen" };

export interface TaskPlan {
  readonly tasks: readonly TaskRow[];
  /** A one-based line in the opening file. Each call starts from that same file. */
  setChecked(line: number, checked: boolean): Promise<TaskResult>;
}

/** Open a UTF-8 File or Blob of at most 1 MiB. Never modifies the input. */
export function openTaskPlan(file: Blob): Promise<TaskPlan>;
