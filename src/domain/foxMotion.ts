/** Approved 2.8s captain celebration, sampled once into native-driver interpolation plans.
 * Presentation only: uses its owner's clock; never starts a timer or awards credit. */
export const FOX_CELEBRATION_DURATION = 2800;
type FoxChannel = "translateY" | "scaleX" | "scaleY" | "scale" | "rotate" | "opacity";
type FoxTrack = {
  origin: number[];
  channels: FoxChannel[];
  frames: { time: number; values: number[]; easing?: string }[];
};
export const FOX_TRACKS: Record<string, FoxTrack> = {
  body: {
    origin: [300, 546],
    channels: ["translateY", "scaleX", "scaleY"],
    frames: [
      {
        time: 0,
        values: [0, 1, 1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 336,
        values: [10, 1.035, 0.965],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 868,
        values: [-47, 0.985, 1.02],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1120,
        values: [-50, 1, 1],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 1595.9999999999998,
        values: [7, 1.035, 0.975],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 1959.9999999999998,
        values: [-2, 0.995, 1.005],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 2296,
        values: [0, 1, 1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0, 1, 1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  torso: {
    origin: [295, 432],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 364,
        values: [-3],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 924,
        values: [3],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1624,
        values: [-2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2156,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  head: {
    origin: [290, 320],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [-2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 364,
        values: [1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 896,
        values: [-7],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1316,
        values: [-5],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1792,
        values: [2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2268,
        values: [-2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [-2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  armLeft: {
    origin: [236, 354],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 336,
        values: [-9],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 840,
        values: [117],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 1316,
        values: [121],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1876,
        values: [12],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 2324,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  armRight: {
    origin: [341, 346],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 336,
        values: [8],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 840,
        values: [-24],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 1260,
        values: [-30],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1764,
        values: [5],
        easing: "cubic-bezier(.23,1,.32,1)",
      },
      {
        time: 2240,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  tail: {
    origin: [270, 448],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 420,
        values: [-7],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 979.9999999999999,
        values: [8],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1484,
        values: [-8],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1959.9999999999998,
        values: [10],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2352,
        values: [-5],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  legLeft: {
    origin: [267, 454],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 364,
        values: [3],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 896,
        values: [8],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1316,
        values: [4],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1680,
        values: [-2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2156,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  legRight: {
    origin: [339, 452],
    channels: ["rotate"],
    frames: [
      {
        time: 0,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 364,
        values: [-3],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 896,
        values: [-13],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1316,
        values: [-8],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1680,
        values: [2],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2156,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [0],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  shadow: {
    origin: [304, 554],
    channels: ["scale"],
    frames: [
      {
        time: 0,
        values: [1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 364,
        values: [1.04],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 952.0000000000001,
        values: [0.72],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1288,
        values: [0.75],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 1652,
        values: [1.06],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2184,
        values: [1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
      {
        time: 2800,
        values: [1],
        easing: "cubic-bezier(.77,0,.175,1)",
      },
    ],
  },
  eyes: {
    origin: [285, 266],
    channels: ["opacity"],
    frames: [
      {
        time: 0,
        values: [1],
      },
      {
        time: 257.6,
        values: [1],
      },
      {
        time: 280,
        values: [0],
      },
      {
        time: 392.00000000000006,
        values: [0],
      },
      {
        time: 420,
        values: [1],
      },
      {
        time: 2016,
        values: [1],
      },
      {
        time: 2044,
        values: [0],
      },
      {
        time: 2156,
        values: [0],
      },
      {
        time: 2184,
        values: [1],
      },
      {
        time: 2800,
        values: [1],
      },
    ],
  },
  blink: {
    origin: [285, 266],
    channels: ["opacity"],
    frames: [
      {
        time: 0,
        values: [0],
      },
      {
        time: 257.6,
        values: [0],
      },
      {
        time: 280,
        values: [1],
      },
      {
        time: 392.00000000000006,
        values: [1],
      },
      {
        time: 420,
        values: [0],
      },
      {
        time: 2016,
        values: [0],
      },
      {
        time: 2044,
        values: [1],
      },
      {
        time: 2156,
        values: [1],
      },
      {
        time: 2184,
        values: [0],
      },
      {
        time: 2800,
        values: [0],
      },
    ],
  },
};

function eased(progress: number, curve?: string) {
  if (!curve || curve === "linear") return progress;
  const [x1, y1, x2, y2] = curve.match(/-?(?:\d*\.)?\d+/g)!.map(Number);
  const at = (t: number, a: number, b: number) =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let low = 0,
    high = 1;
  for (let index = 0; index < 22; index++) {
    const middle = (low + high) / 2;
    if (at(middle, x1, x2) < progress) low = middle;
    else high = middle;
  }
  return at((low + high) / 2, y1, y2);
}
export function foxPose(track: FoxTrack, time: number) {
  if (time <= 0) return track.frames[0].values;
  if (time >= FOX_CELEBRATION_DURATION) return track.frames.at(-1)!.values;
  const next = track.frames.findIndex((frame) => frame.time >= time);
  const first = track.frames[next - 1],
    last = track.frames[next];
  const progress = eased((time - first.time) / (last.time - first.time), first.easing);
  return first.values.map(
    (value, index) => value + (last.values[index] - value) * progress,
  );
}
/** Exact keyframes plus 40ms ease samples keep SVG layers off the JS frame loop. */
export const FOX_MOTION = Object.fromEntries(
  Object.entries(FOX_TRACKS).map(([name, track]) => {
    const times = [
      ...new Set([
        ...track.frames.map((frame) => frame.time),
        ...Array.from({ length: 71 }, (_, index) => index * 40),
      ]),
    ].sort((a, b) => a - b);
    const samples = times.map((time) => foxPose(track, time));
    return [
      name,
      {
        origin: track.origin,
        inputRange: times,
        channels: Object.fromEntries(
          track.channels.map((channel, index) => [
            channel,
            samples.map((sample) => sample[index]),
          ]),
        ) as Partial<Record<FoxChannel, number[]>>,
      },
    ];
  }),
);
