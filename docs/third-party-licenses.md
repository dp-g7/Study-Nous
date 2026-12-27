# StudyNous third-party license inventory

**Reviewed:** 2026-12-27
**Source:** direct dependency versions in `package.json` and `package-lock.json`.

This inventory records declared licenses for direct dependencies. It is a transfer aid, not a legal opinion or a grant of rights in third-party software. It does not yet enumerate every transitive package's notice or full license text. A buyer should retain the lockfile and the license texts shipped by each dependency.

## Direct dependencies

| Package | Version | Declared license |
| --- | ---: | --- |
| `@aws-sdk/client-s3` | 3.1140.0 | Apache-2.0 |
| `@aws-sdk/s3-request-presigner` | 3.1140.0 | Apache-2.0 |
| `@fontsource/cormorant-garamond` | 5.3.0 | OFL-1.1 |
| `@fontsource/manrope` | 5.3.0 | OFL-1.1 |
| `@google/genai` | 2.24.0 | Apache-2.0 |
| `@gsap/react` | 2.1.2 | GSAP Standard “No Charge” license |
| `@neon/config` | 1.19.0 | Apache-2.0 |
| `@neon/env` | 1.4.4 | Apache-2.0 |
| `@neon/functions` | 0.11.0 | Apache-2.0 |
| `@neon/neon-js` | 0.10.4 | Apache-2.0 |
| `date-fns` | 4.4.0 | MIT |
| `framer-motion` | 13.4.0 | MIT |
| `gsap` | 3.15.0 | GSAP Standard “No Charge” license |
| `hono` | 4.13.28 | MIT |
| `jose` | 6.3.1 | MIT |
| `lucide-react` | 1.47.0 | ISC |
| `mammoth` | 1.12.3 | BSD-2-Clause |
| `pg` | 8.23.0 | MIT |
| `react` / `react-dom` | 19.3.0 | MIT |
| `zod` | 4.6.7 | MIT |
| `@types/node` | 26.6.2 | MIT |
| `@types/pg` | 8.23.1 | MIT |
| `@types/react` / `@types/react-dom` | 19.3.0 | MIT |
| `@vitejs/plugin-react` | 6.1.1 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `vite` | 8.4.6 | MIT |
| `vitest` | 5.1.2 | MIT |

## Terms to call out in a sale

- GSAP's license permits commercial use in websites and web applications at no charge, but the GSAP software remains owned by Webflow. It is not part of an exclusive transfer of StudyNous IP. The buyer must follow the license that applies to their use. See the [GSAP Standard License](https://gsap.com/standard-license/).
- Both bundled font families declare the SIL Open Font License 1.1. Keep the font license files with the redistributed fonts.
- The current lockfile contains 254 package entries including the root project. A complete transitive license and notice review remains required before handover, along with separate asset and model terms.
- No repository `LICENSE` file sets terms for StudyNous's own source code. The sale contract must state the intended exclusive or non-exclusive source/IP transfer and list any retained assets.

## Required before handover

1. Re-run this inventory against the exact commit being transferred.
2. Preserve dependency notices and license files for shipped packages and fonts.
3. Confirm rights for original illustrations, generated assets, video loops, demo documents, and any third-party content separately from npm dependencies.
4. Have an adult and an appropriate professional review the final IP assignment and marketplace terms before anyone signs.
