export const INPUT_BITS = {
  LEFT: 0,
  RIGHT: 1,
  JUMP: 2,
  BLOCK: 3,
  ATTACK: 4,
  SPECIAL: 5,
  SUPER: 6,
} as const;

export function encodeInput(input: {
  left: boolean;
  right: boolean;
  jump: boolean;
  block: boolean;
  attack: boolean;
  special: boolean;
  super: boolean;
}): number {
  let bits = 0;
  if (input.left) bits |= 1 << INPUT_BITS.LEFT;
  if (input.right) bits |= 1 << INPUT_BITS.RIGHT;
  if (input.jump) bits |= 1 << INPUT_BITS.JUMP;
  if (input.block) bits |= 1 << INPUT_BITS.BLOCK;
  if (input.attack) bits |= 1 << INPUT_BITS.ATTACK;
  if (input.special) bits |= 1 << INPUT_BITS.SPECIAL;
  if (input.super) bits |= 1 << INPUT_BITS.SUPER;
  return bits;
}

export function decodeInput(bits: number) {
  return {
    left: !!(bits & (1 << INPUT_BITS.LEFT)),
    right: !!(bits & (1 << INPUT_BITS.RIGHT)),
    jump: !!(bits & (1 << INPUT_BITS.JUMP)),
    block: !!(bits & (1 << INPUT_BITS.BLOCK)),
    attack: !!(bits & (1 << INPUT_BITS.ATTACK)),
    special: !!(bits & (1 << INPUT_BITS.SPECIAL)),
    super: !!(bits & (1 << INPUT_BITS.SUPER)),
  };
}
