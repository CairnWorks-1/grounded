// Cache time-to-live per endpoint family, in seconds. Pure module (also used in the browser).
export const TTL = {
  tokenInfo: 15 * 60,
  token: 2 * 60,
  pools: 2 * 60,
  ohlcv: 15 * 60,
  list: 2 * 60,
  rpc: 2 * 60,
};
