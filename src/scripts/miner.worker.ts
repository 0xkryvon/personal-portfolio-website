import { GENESIS, Miner } from '../lib/mine';

/** Mines off the main thread, paced so the block lands after `ms` on any device. */
export interface MineRequest {
  work: number;
  ms: number;
}
export interface MineReport {
  nonce: number;
  hash: string;
  done: boolean;
}

const post = postMessage as (message: MineReport) => void;

onmessage = ({ data }: MessageEvent<MineRequest>) => {
  const miner = new Miner(GENESIS);
  const start = performance.now();
  let reported = -Infinity;
  const tick = () => {
    const now = performance.now();
    miner.step(Math.min(600, Math.max(1, Math.ceil(Math.min(1, (now - start) / data.ms) * data.work - miner.nonce))));
    // 8 patterns a second, in low-contrast tones, is easy on the eyes.
    if (miner.done || now - reported > 125) {
      reported = now;
      post({ nonce: miner.nonce, hash: miner.hash, done: miner.done });
    }
    if (!miner.done) setTimeout(tick, 4);
  };
  tick();
};
