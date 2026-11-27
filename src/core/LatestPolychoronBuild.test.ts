import {
  LatestPolychoronBuild,
  type PolychoronBuildWorker,
} from "./LatestPolychoronBuild";
import type {
  PolychoronBuildInput,
  PolychoronBuildResult,
} from "./PolychoronBuildMessages";

const large: PolychoronBuildInput = {
  labels: { ab: [5, 1] },
  nodeMarks: { a: "x", b: "x" },
  mode: "face-frame",
};
const small: PolychoronBuildInput = {
  ...large,
  labels: { ab: [3, 1] },
  mode: "cell-frame",
};
const mesh: PolychoronBuildResult = {
  status: "success",
  mesh: {
    positions: new Float32Array(),
    colors: new Float32Array(),
    indices: new Uint32Array(),
  },
  durationMs: 10,
};

function fakeWorker() {
  const worker: PolychoronBuildWorker = {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage: jest.fn(),
    terminate: jest.fn(),
  };
  return worker;
}

function reply(result: PolychoronBuildResult) {
  return new MessageEvent("message", { data: result });
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("starts only the last build when input changes during the debounce", () => {
  const worker = fakeWorker();
  const createWorker = jest.fn(() => worker);
  const builder = new LatestPolychoronBuild(createWorker);

  builder.schedule(large, jest.fn());
  jest.advanceTimersByTime(50);
  builder.schedule(small, jest.fn());
  jest.advanceTimersByTime(50);
  expect(createWorker).not.toHaveBeenCalled();

  jest.advanceTimersByTime(50);
  expect(createWorker).toHaveBeenCalledTimes(1);
  expect(worker.postMessage).toHaveBeenCalledWith(small);
  builder.cancel();
});

test("terminates superseded work and ignores its results and errors", () => {
  const previousWorker = fakeWorker();
  const latestWorker = fakeWorker();
  const createWorker = jest
    .fn(() => latestWorker)
    .mockReturnValueOnce(previousWorker);
  const builder = new LatestPolychoronBuild(createWorker);
  const previousResult = jest.fn();
  const latestResult = jest.fn();

  const cancelPrevious = builder.schedule(large, previousResult);
  jest.advanceTimersByTime(100);
  builder.schedule(small, latestResult);
  expect(previousWorker.terminate).toHaveBeenCalledTimes(1);
  cancelPrevious();
  previousWorker.onmessage?.(reply(mesh));
  previousWorker.onmessage?.(reply({ status: "error", message: "stale" }));
  expect(previousResult).not.toHaveBeenCalled();
  expect(latestResult).not.toHaveBeenCalled();

  jest.advanceTimersByTime(100);
  latestWorker.onmessage?.(reply(mesh));
  expect(latestResult).toHaveBeenCalledWith(mesh);
  expect(latestWorker.terminate).toHaveBeenCalledTimes(1);
});

test("reports a startup failure for the latest request", () => {
  const builder = new LatestPolychoronBuild(() => {
    throw new Error("Worker startup failed");
  });
  const onResult = jest.fn();
  builder.schedule(large, onResult);
  jest.advanceTimersByTime(100);
  expect(onResult).toHaveBeenCalledWith({
    status: "error",
    message: "Worker startup failed",
  });
});
