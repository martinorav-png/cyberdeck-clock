// Millimetres. Y is up. Each screen lies in the XZ plane and faces +Y.
// +Z is the front (the near edge in the starting view).

export const CONFIG = {
  screen: {
    width: 165,
    depth: 100,
    thickness: 7,
    bezel: 5.5,
    pixels: { width: 1024, height: 600 },
    lip: { width: 34, depth: 8, thickness: 2 },
  },
  stack: {
    baseY: 68,
    spacing: 152,
    levels: [
      { id: "bottom", title: "Display 03", place: "Bottom" },
      { id: "middle", title: "Display 02", place: "Middle" },
      { id: "top", title: "Display 01", place: "Top" },
    ],
  },
  pivot: {
    pitch: { min: -15, max: 15, rest: 15 }, // rest: how each screen starts and resets
    roll: { min: -5, max: 5 },
  },
  frame: {
    mainDiameter: 10,
    braceDiameter: 7,
    linkDiameter: 4, // the short stub from the hinge bracket into the side rail
    pinDiameter: 3,
    pinLength: 8,
    clearanceX: 10, // screen edge to post centre: the screens sit right at the side rails
    clearanceZ: 26,
    footY: 10,
    // dx/dz nudge the post at the lower screen. leanX/leanZ move the top
    // end further out (sign included). footScale lengthens that foot.
    posts: {
      fl: { dx: -2, dz: 2, leanX: -3, leanZ: 14, top: 442, footScale: 1 },
      fr: { dx: 3, dz: 5, leanX: 4, leanZ: 12, top: 456, footScale: 1.12 },
      bl: { dx: -5, dz: -2, leanX: -2, leanZ: -18, top: 434, footScale: 0.92 },
      br: { dx: 1, dz: -6, leanX: 3, leanZ: -16, top: 448, footScale: 1.05 },
    },
    feet: { dropFrom: 36, outX: 48, outZ: 34 },
    braceOutset: 3,
    braceStagger: { front: 10, back: -6, left: 12, right: -10 },
  },
  grid: { size: 1000, divisions: 10 },
};

export function stackLevels(config = CONFIG) {
  const { baseY, spacing, levels } = config.stack;
  return levels.map((_, index) => baseY + index * spacing);
}
