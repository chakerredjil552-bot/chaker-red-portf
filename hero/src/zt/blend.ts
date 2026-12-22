/* How the things made of light are drawn: they add to what is behind them. */

import * as THREE from "three";

/** Blending for lights: they add their colour and leave the pixel's focus (its alpha) alone. */
export const ADD_LIGHT = {
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
} as const;

/** The same for the dust, which is also marked as sharp: a speck stays a speck over the soft wall. */
export const ADD_SHARP = { ...ADD_LIGHT, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor } as const;
