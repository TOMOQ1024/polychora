import type {
  PolychoronBuildInput,
  PolychoronBuildResult,
} from "./PolychoronBuildMessages";

export interface PolychoronBuildWorker {
  onmessage: ((event: MessageEvent<PolychoronBuildResult>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  postMessage(input: PolychoronBuildInput): void;
  terminate(): void;
}

/** 入力をまとめ、最新の生成だけを実行する。 */
export class LatestPolychoronBuild {
  private cancelCurrent?: () => void;

  constructor(private readonly createWorker: () => PolychoronBuildWorker) {}

  schedule(
    input: PolychoronBuildInput,
    onResult: (result: PolychoronBuildResult) => void,
  ) {
    this.cancel();
    let active = true;
    let worker: PolychoronBuildWorker | undefined;

    const cancel = () => {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      this.cancelCurrent = undefined;
      worker?.terminate();
      worker = undefined;
    };

    const finish = (result: PolychoronBuildResult) => {
      if (!active) return;
      cancel();
      onResult(result);
    };

    const timer = setTimeout(() => {
      if (!active) return;
      try {
        worker = this.createWorker();
        worker.onmessage = ({ data }) => finish(data);
        worker.onerror = (event) => {
          event.preventDefault();
          finish({
            status: "error",
            message: event.message || "生成処理を開始できませんでした。",
          });
        };
        worker.onmessageerror = () =>
          finish({
            status: "error",
            message: "生成結果を受け取れませんでした。",
          });
        worker.postMessage({
          labels: input.labels,
          nodeMarks: input.nodeMarks,
          mode: input.mode,
        });
      } catch (error) {
        finish({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }, 100);

    this.cancelCurrent = cancel;
    return cancel;
  }

  cancel() {
    this.cancelCurrent?.();
  }
}
