// Solana on-chain checks: read the token's mint account straight from a Solana RPC node.
// This cross-checks CoinGecko's mint/freeze flags and surfaces Token-2022 extensions
// (permanent delegate, transfer fees, transfer hooks, pausing...) that market data does not show.

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isSolanaAddress = (s) => typeof s === 'string' && BASE58.test(s.trim());

/**
 * What each Token-2022 extension means for someone researching the token.
 * level: 'flag' = a holder's tokens can be taken, frozen, blocked or taxed by an authority;
 *        'watch' = changes transfer behaviour or can be changed later; 'info' = cosmetic/neutral.
 */
export const EXTENSION_NOTES = {
  permanentDelegate: { level: 'flag', text: 'A permanent delegate can transfer or burn tokens from any holder account.' },
  nonTransferable: { level: 'flag', text: 'Tokens cannot be transferred between holders (soulbound).' },
  pausableConfig: { level: 'flag', text: 'An authority can pause all transfers of this token.' },
  defaultAccountState: { level: 'watch', text: 'New holder accounts may start frozen until an authority thaws them.' },
  transferFeeConfig: { level: 'watch', text: 'Transfers pay a fee to the fee authority; the rate can be changed.' },
  transferHook: { level: 'watch', text: 'Every transfer calls an external program, which can block or alter transfers.' },
  mintCloseAuthority: { level: 'watch', text: 'An authority can close the mint account once supply is zero.' },
  scaledUiAmountConfig: { level: 'watch', text: 'Displayed balances are scaled by a multiplier an authority can change.' },
  interestBearingConfig: { level: 'info', text: 'Displayed balances accrue interest at a configurable rate.' },
  confidentialTransferMint: { level: 'info', text: 'Confidential (encrypted-amount) transfers are enabled.' },
  confidentialTransferFeeConfig: { level: 'info', text: 'Transfer fees also apply to confidential transfers.' },
  confidentialMintBurn: { level: 'info', text: 'Confidential minting and burning are enabled.' },
  metadataPointer: { level: 'info', text: 'Points to where token metadata is stored.' },
  tokenMetadata: { level: 'info', text: 'Name, symbol and URI are stored on the mint.' },
  groupPointer: { level: 'info', text: 'Token group pointer (collections).' },
  groupMemberPointer: { level: 'info', text: 'Token group member pointer.' },
  tokenGroup: { level: 'info', text: 'Token group configuration.' },
  tokenGroupMember: { level: 'info', text: 'Token group membership.' },
};

/** Parse a getAccountInfo(jsonParsed) response for a mint. Returns null if not a mint. */
export function parseMint(rpcJson) {
  const v = rpcJson?.result?.value;
  if (!v || v.data?.parsed?.type !== 'mint') return null;
  const info = v.data.parsed.info;
  const program = v.owner === TOKEN_2022_PROGRAM ? 'spl-token-2022' : v.owner === TOKEN_PROGRAM ? 'spl-token' : v.data.program;
  const extensions = (info.extensions || []).map((e, i) => {
    const note = EXTENSION_NOTES[e.extension] || { level: 'watch', text: 'Extension not recognised by this tool; review it manually.' };
    let level = note.level;
    // Some extensions are only a concern while an authority still exists.
    if (e.extension === 'transferFeeConfig') {
      const bps = Number(e.state?.newerTransferFee?.transferFeeBasisPoints ?? e.state?.olderTransferFee?.transferFeeBasisPoints ?? 0);
      if (bps === 0 && !e.state?.transferFeeConfigAuthority) level = 'info';
    }
    if (e.extension === 'permanentDelegate' && !e.state?.delegate) level = 'info';
    if (e.extension === 'transferHook' && !e.state?.programId && !e.state?.authority) level = 'info';
    if (e.extension === 'defaultAccountState' && e.state?.accountState !== 'frozen') level = 'info';
    return { index: i, name: e.extension, level, text: note.text, state: e.state };
  });
  return {
    program,
    owner: v.owner,
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    supply: info.supply,
    decimals: info.decimals,
    extensions,
  };
}
