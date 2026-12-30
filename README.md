# SeamKit · Two doors, one path

Can a game character cross two adjoining door modules without turning? Both
doorways are 1200 mm wide. With a 101 mm offset, the proxy fails by one
millimetre. Move the second door back by just 1 mm and there is exactly one
valid centre line, 50 mm to the right of the origin.

![Two adjacent doors leave exactly one safe proxy centre at X = 50 mm](demo.png)

Open **index.html** locally. Click **English** or **中文**, then try the
−1 mm button, the central post and the two-lane cases. No network connection or
package installation is needed for the viewer. The orange and green outlines
show the reserved width. The strip below the walls shows *connected* gaps.
The little ticks below that strip show possible centres.

## What a reviewer can reproduce

1. Seven generated, redistributable collision meshes and a restricted OBJ reader.
2. An interval sweep plus a separate integer-position oracle. The oracle checks
   all 1,901 possible integer centres for each of 451 lateral offsets.
3. A ten-card Knolo V5 image. Each case names the exact OBJ bytes it describes,
   its decision, the lane intervals and a command to rerun the measurement.
4. Seven redacted query bundles, each accompanied by the CLI's actual verification
   and citation outputs. Each query crosses a real local MCP stdio connection.
5. Two negative controls. An unknown case returns no evidence. A receipt from
   this pack fails against a different, structurally valid V5 image.

### Fast path without external dependencies

Use Node.js 22 or newer. Run from this directory.

```sh
node portal.mjs evidence/fixtures/offset101.obj
node portal.mjs evidence/fixtures/offset100.obj
node --test test.mjs
```

The .obj files are original, separate cuboids. For visual inspection, import
with Z up and 1 coordinate unit equal to 1 mm. Do not rescale each module
independently. The HTML offers a schematic top view, not a physics engine.

| Fixture | Widest gap (mm) | Valid X centres (mm, inclusive) | Key observation |
| --- | ---: | --- | --- |
| offset101 | 1099 | none | Two individually good doors fail at the join |
| offset100 | 1100 | 50 only | Inclusive contact accepts a singleton |
| left120 | 1080 | none | A negative offset loses width too |
| overhead | 0 | none | A lintel at 2049 mm clips the reserved top |
| trimpost | 575 | none | Two narrow strips do not add into one lane |
| edgepost | 1150 | 0 to 50 | Same post, different placement |
| twoways | 1150 | −700 to −650 or 650 to 700 | Their average hits a post |

### Which card can an agent cite for my file?

Run the dependency-free batch check from the repository root.

```sh
node match.mjs evidence/fixtures/offset101.obj evidence/fixtures/offset100.obj
```

Each line of JSON separates geometry from evidence. A renamed fixture still
selects the right card and returns its exact query and receipt path. Changing
even a trailing newline removes the citation while preserving the measurement.
An unlisted 102 mm offset has a −2 mm margin and no evidence link. This is a
local lookup only. Run the replay below to verify the receipts against the pack.

Exit 0 means all inputs matched, even if a doorway was blocked. Exit 1 indicates
an unmatched valid mesh. Exit 2 takes precedence for invalid inputs or errors.

### Replay the evidence

Tested with Node 24 and pnpm 11. Install once from the public npm registry
using the supplied lockfile. After installation, the test workflow uses only
local files and a child process over stdio. No account or API key is needed.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm test
```

To inspect one saved receipt without regenerating anything, run

```sh
pnpm exec knolo receipt verify evidence/offset101.receipt.json --pack evidence/seamkit.v5
pnpm exec knolo receipt cite evidence/offset101.receipt.json --pack evidence/seamkit.v5
```

The image and pins are built deterministically using `@knolo/core`.
`replay.mjs` recreates every mesh, card, result and the image in memory
and compares them byte for byte. It prepares an isolated, read-only mount,
starts `@knolo/mcp`, runs exact case queries and exports receipts with
`@knolo/cli`. It verifies both new and saved receipts, compares object,
plan and result references, and checks the committed verify/cite outputs.
The MCP audit directory and machine-specific paths are temporary.
`node build-view.mjs --check` checks that the standalone HTML is synchronized.
Only use `pnpm run record` when **intentionally replacing** the evidence
and viewer. Live receipt IDs and timings can differ between runs.

- Image SHA-256 `c81ffc82b4d870dcb5fce3763d36486daa867f47eb9bc8719675320a09ba5410`
- State root `sha256-9907b3d540d105c6827f08a4c0f9f9450d5f7d14359214a39395ff96a912ef76`
- Example query phrase `"Case offset101"` with the quotation marks included.
- [Result card](evidence/cards/offset101.txt) · [Geometry](evidence/fixtures/offset101.obj) · [Receipt](evidence/offset101.receipt.json) · [Verification](evidence/offset101.verify.txt) · [Citation](evidence/offset101.cite.json)

**How to use a hit.** Compare your fixture digest with the one in the card.
If it differs, use the solver or ask for the correct asset. Never substitute
a similarly named case. A receipt checks the query against the pack. It
cannot certify the geometry, an exported level or the accuracy of an answer.
The separate fixture checks and the brute-force oracle test the geometry.

## Model and limitations

A rigid, upright 1000 × 2000 mm rectangular proxy travels parallel to Y at
constant X through the full Y slab from −180 to +180, with its feet at Z=0.
Reserve 50 mm at either side and 50 overhead. The outside X limits are
−1500 and +1500. Touching the *reserved* boundary is allowed. Boxes with
positive overlap in Z with (0,2050) each exclude an X interval somewhere
along the full sweep. Union those intervals, take the complement inside the
corridor, then shrink each free run by 550 mm on both sides. Keep a single
point if the endpoints coincide. This works because one centre must be
valid throughout the sweep. An agent that sidesteps can get a different answer.

The input is intentionally a small OBJ dialect. Each named object starts with
`o`, then eight distinct box corners as `v x y z`, then six simple quad
faces with positive global indices. Each face must be a perimeter of a
different box side. Winding is ignored. Use integer mm within ±10,000,000,
no transforms, triangles, materials, normals, UVs or groups. Boxes must fit the
Y slab. Blank lines and comments are fine. Unsupported geometry yields
`UNSUPPORTED` and exit status 2. A blocked supported case is a valid result.
No animation, turns, slopes, stairs, arbitrary art meshes or engine tolerances
are modeled. These are synthetic game assets, not real-world safety guidance.

## Provenance and license

Original synthetic fixtures, notes, tests and viewer. No third-party models,
personal data, chat logs or game assets are included. OpenAI Codex designed
and implemented this demonstration, generated the fixtures, ran the tests and
drafted the documentation. No human playtest or engine validation is claimed.

The project uses [Knolo](https://github.com/HiveForensics-AI/knolo-core)
through its published packages. See the upstream
[receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md).
Dependencies remain under their respective licenses. Source, fixtures, image
and example outputs in this contribution are offered under [Apache-2.0](LICENSE).
