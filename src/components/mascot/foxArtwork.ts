/** Original approved captain-A preview geometry, split into articulated native SVG layers.
 * Source: output/mascot/fox-celebration-preview/fox.svg. No raster redraw. */
export const FOX_ART = {
  defs: String.raw`<defs>
    <linearGradient id="fur" x1="0" y1="0" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#ff9a36" /><stop offset=".5" stop-color="#f57c20" /><stop offset="1" stop-color="#d95415" /></linearGradient>
    <linearGradient id="ear" x2=".65" y2="1"><stop stop-color="#9b3816" /><stop offset="1" stop-color="#ec701e" /></linearGradient>
    <linearGradient id="cream" x2=".3" y2="1"><stop stop-color="#fff4d9" /><stop offset="1" stop-color="#ffdaaa" /></linearGradient>
    <linearGradient id="kit" x2="1" y2="1"><stop stop-color="#33513a" /><stop offset=".55" stop-color="#243f2b" /><stop offset="1" stop-color="#172d21" /></linearGradient>
    <linearGradient id="lime" x2=".5" y2="1"><stop stop-color="#def46b" /><stop offset="1" stop-color="#b5dc30" /></linearGradient>
    <linearGradient id="tail-fur" x2="1" y2="1"><stop stop-color="#ff9a32" /><stop offset=".65" stop-color="#eb6a1d" /><stop offset="1" stop-color="#c75016" /></linearGradient>
    <radialGradient id="cheek"><stop stop-color="#ffb857" stop-opacity=".55" /><stop offset="1" stop-color="#ffb857" stop-opacity="0" /></radialGradient>
  </defs>
  `,
  shadow: String.raw`<ellipse id="ground-shadow" cx="304" cy="554" rx="123" ry="14" fill="#0b2119" opacity=".42" />
  `,
  tail: String.raw`<g id="tail">
      <path d="M286 464C242 509 157 507 111 452 62 393 73 321 106 269 130 231 135 206 127 176 177 173 220 215 217 269 216 303 194 328 198 361 201 398 240 408 277 420Z" fill="url(#tail-fur)" />
      <path d="M88 338C95 311 108 287 119 263 133 235 135 206 127 176 176 172 216 215 217 261 218 278 213 295 206 309L184 280 166 321 147 285 121 328 110 308Z" fill="url(#cream)" />
      <path d="M100 366C86 424 139 487 202 483" fill="none" stroke="#ffb24b" stroke-width="8" stroke-linecap="round" opacity=".24" />
      <path d="M224 437C244 440 259 438 275 428L281 460C259 481 232 491 204 489" fill="#bd4f19" opacity=".24" />
    </g>
    `,
  legLeft: String.raw`<g id="leg-left">
      <path d="M254 448 292 461 268 511 235 501Z" fill="url(#fur)" />
      <path d="M235 498 270 508 257 550 221 545Z" fill="url(#kit)" />
      <path d="m231 512 35 9-3 10-35-9Z" fill="url(#lime)" />
      <path d="M225 537c-4 7-11 12-21 16-11 5-16 13-12 20 16 7 53 4 70-4l-4-22c-9 2-23-1-33-10Z" fill="#183524" />
      <path d="M195 566c17 6 46 1 66-5l1 9c-14 9-51 13-69 4Z" fill="url(#lime)" />
      <path d="m207 576 1 6m20-5 1 6m20-10 1 6" stroke="#c6e34b" stroke-width="7" stroke-linecap="round" />
      <path d="m223 551 17 3m-24 3 18 3" stroke="#56704b" stroke-width="3" stroke-linecap="round" />
    </g>
    `,
  legRight: String.raw`<g id="leg-right">
      <path d="M325 444c21-13 47-1 49 21l-13 38-35-8 10-25-20-6Z" fill="url(#fur)" />
      <path d="m327 492 35 8-12 36-33-5Z" fill="url(#kit)" />
      <path d="m324 504 35 8-3 9-35-7Z" fill="url(#lime)" />
      <path d="M319 527c7 4 21 6 32 6 6 9 16 12 27 17 9 4 13 12 10 18-16 8-54 7-75 0-2-13 0-28 6-41Z" fill="#183524" />
      <path d="M313 559c24 8 58 9 76 0v10c-20 9-54 9-77 1Z" fill="url(#lime)" />
      <path d="m321 571 1 6m22-2 1 6m25-9v6" stroke="#c6e34b" stroke-width="7" stroke-linecap="round" />
      <path d="m345 544 15 4m-20 2 16 4" stroke="#56704b" stroke-width="3" stroke-linecap="round" />
    </g>
    `,
  armLeft: String.raw`<g id="arm-left">
      <path d="M244 339c-18-3-36 7-43 21l-13 22 35 18 26-25Z" fill="url(#kit)" />
      <path d="m203 359 29 14-7 9-28-14Z" fill="url(#lime)" />
      <path d="M192 379c-13 13-15 31-2 46 9 11 24 18 39 21l14-24c-16-5-27-10-25-17l8-13Z" fill="url(#fur)" />
      <path d="M228 415c13-4 29 6 29 19 1 10-9 19-20 20-12 1-22-6-23-17-1-9 5-19 14-22Z" fill="url(#fur)" />
      <path d="M235 422c9 0 14 7 13 14m-24-10c8 1 13 7 12 15" fill="none" stroke="#c35b1c" stroke-width="3" stroke-linecap="round" />
      <path d="M188 391c-4 11 0 21 7 27" fill="none" stroke="#ffb34a" stroke-width="4" stroke-linecap="round" opacity=".55" />
    </g>
    `,
  armRight: String.raw`<g id="arm-right">
      <path d="M332 328c19-5 36 2 47 18l-28 27-30-22Z" fill="url(#kit)" />
      <path d="m348 337 22 18-7 7-23-19Z" fill="url(#lime)" />
      <path d="M372 351c17-13 24-35 25-59l-27-8c-1 17-7 30-19 40Z" fill="url(#fur)" />
      <path d="M370 297c-11-6-15-16-10-26 0-15 11-25 25-25 20 0 33 15 30 33-2 15-13 25-28 26Z" fill="url(#fur)" />
      <path d="M372 255c-5 7-6 16-4 23m19-22c-4 8-5 15-3 22m16-15c-3 5-5 11-5 16" fill="none" stroke="#c3591b" stroke-width="3.4" stroke-linecap="round" />
      <path d="M361 276c7-6 19-2 20 5 1 7-9 12-17 7" fill="url(#fur)" stroke="#c3591b" stroke-width="3.4" stroke-linecap="round" />
      <path d="M407 288c-3 19-12 33-21 41" fill="none" stroke="#ffaf46" stroke-width="4" opacity=".45" stroke-linecap="round" />
    </g>
    `,
  torso: String.raw`<g id="torso">
      <path d="M251 326c28-8 57-10 82-1l22 57 10 46c-41 24-88 27-132 14l10-54-11-43Z" fill="url(#kit)" />
      <path d="m264 326 27 30 21-35 12 6-28 43c-18-9-31-23-41-40Z" fill="url(#lime)" />
      <path d="m270 324 21 23 14-24Z" fill="#f78b29" />
      <path d="m244 345 17-9 1 9-21 13Z" fill="#a9d137" />
      <path d="M252 388c8 0 15-2 21-6m51 27 20 8" fill="none" stroke="#152d20" stroke-width="3" stroke-linecap="round" opacity=".5" />
      <path d="m323 365 12-1-2 12-5 4-6-5Z" fill="#b9de46" />
      <path d="m326 368 5 4-4 3Z" fill="#2d4930" />
      <path d="M241 430c33 10 77 5 111-12" fill="none" stroke="#4b6744" stroke-width="3" opacity=".35" />
    </g>
    `,
  eyes: String.raw`<g id="eyes">
        <path d="M227 270c-1-18 6-29 18-29 15 0 25 15 25 33 0 13-6 23-19 23-14-1-23-12-24-27Z" fill="#fffcf0" />
        <path d="M306 260c-1-19 6-32 18-32 14 0 24 14 24 33 0 16-6 26-18 26-13 0-23-11-24-27Z" fill="#fffcf0" />
        <path d="M239 273c-2-12 1-23 10-24 10-1 17 10 17 23s-4 22-13 22c-8 0-13-9-14-21Z" fill="#223a2b" />
        <path d="M315 263c-1-13 2-24 10-24 10-1 16 10 16 22 1 12-3 21-11 22-8 0-14-8-15-20Z" fill="#223a2b" />
        <path d="M245 258c2-6 6-7 10-3" fill="none" stroke="#4c6543" stroke-width="4" stroke-linecap="round" />
        <ellipse cx="248" cy="256" rx="4" ry="5" fill="#fff" opacity=".95" />
        <ellipse cx="323" cy="246" rx="3.5" ry="4.5" fill="#fff" opacity=".95" />
        <path d="M226 260c2-13 8-20 18-20 10-1 20 7 24 19m38-12c3-12 8-19 18-19 10 0 18 9 22 22" fill="none" stroke="#54351f" stroke-width="2.6" stroke-linecap="round" />
      </g>
      `,
  blink: String.raw`<g id="blink" opacity="0" fill="none" stroke="#293b28" stroke-width="4" stroke-linecap="round"><path d="M232 273q16 12 31-1m49-10q15 11 29-2" /></g>
      `,
  shorts: String.raw`<path d="M249 416c30-4 64-6 94-1l25 33-45 34-23-17-17 29-54-16Z" fill="url(#kit)" />
    <path d="m250 431 17 3-23 51-15-7Z" fill="url(#lime)" />
    <path d="m303 449 20-4 20 19-20 18-23-17" fill="#11291d" opacity=".35" />
    `,
  head: String.raw`<g id="head">
      <path d="M209 211c-21-34-29-85-16-111 4-7 12-7 20-2 24 13 45 35 57 60Z" fill="url(#ear)" />
      <path d="M210 184c-10-22-16-51-10-65 14 8 30 26 39 44Z" fill="url(#cream)" />
      <path d="M295 158c8-26 22-49 40-64 8-7 15-5 19 4 12 25 15 65 7 98l-33 15Z" fill="url(#ear)" />
      <path d="M320 162c7-19 15-35 22-42 7 14 10 39 7 59Z" fill="url(#cream)" />
      <path d="M201 224c6-32 24-56 56-68l10-20c9 0 13 6 11 13 11-10 22-12 32-9l-10 14c28 3 51 17 61 39 8 16 12 36 16 40l21 5c1 10-5 18-12 24l-14 8 19 9c-28 41-77 63-126 54-39-7-68-25-85-54l20-7-20-13c12-5 19-9 21-15Z" fill="url(#fur)" />
      <path d="M184 277c19-8 41-9 63-1 26 10 48 11 72 4 22-7 43-18 60-14-4 34-35 63-76 69-48 8-96-16-119-58Z" fill="url(#cream)" />
      <path d="M198 247c7-24 20-43 40-56m78-20c16 5 29 17 36 28" fill="none" stroke="#ffab42" stroke-width="5" opacity=".5" stroke-linecap="round" />
      <path d="M196 222c35-34 101-52 162-28l5 20c-59-23-122-6-168 31Z" fill="url(#lime)" />
      <path d="M204 222c37-27 95-42 147-23" fill="none" stroke="#efff9c" stroke-width="3" stroke-linecap="round" opacity=".55" />
      <path d="M226 241c3-10 11-16 20-15 7 0 12 5 15 10-12-5-23-2-35 5Zm80-17c2-10 11-16 20-13 7 2 11 8 12 14-11-8-21-8-32-1Z" fill="#203324" />
      <ellipse cx="236" cy="282" rx="31" ry="23" fill="url(#cheek)" />
      <path d="M303 281c6-6 20-9 28-5 7 3 5 11-4 17-7 5-15 3-21-1-5-3-7-7-3-11Z" fill="#3b2419" />
      <path d="M309 280c4-2 10-3 14-2" fill="none" stroke="#6f4428" stroke-width="2.5" stroke-linecap="round" />
      <path d="M261 300c11 6 28 9 48 2 3 15-7 28-19 29-14 0-26-12-29-25Z" fill="#4a261a" />
      <path d="M267 317c10-3 23 1 29 10-10 9-24 0-29-10Z" fill="#fb7852" />
      <path d="m267 303 34 1c-8 5-23 6-32 2Z" fill="#fff3dc" />
      <path d="m213 287 9 4m135-11 8-4" stroke="#fff7df" stroke-width="3" stroke-linecap="round" opacity=".8" />
    </g>
  `,
} as const;
