import { sha256 } from './mine';

export interface ChainBlock {
  prev: string;
  hash: string;
}

/** A real hash chain: edit one entry and every later block changes. */
export function link(contents: string[]): ChainBlock[] {
  let prev = '0'.repeat(64);
  return contents.map((text) => {
    const block = { prev, hash: sha256(`${prev}|${text}`) };
    prev = block.hash;
    return block;
  });
}
