/** 0 이상 n 미만의 고른 난수 (브라우저의 암호용 난수) */
export type Rng = (n: number) => number;
export const cryptoRng: Rng = (n) => {
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % n;
};
