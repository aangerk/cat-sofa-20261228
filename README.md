# One Image: The Cat Who Definitely Didn't Touch the Sofa

[![make.fun bounty](https://make.fun/badge/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a.svg)](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a)
[![rank](https://make.fun/badge/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a/aangerk/cat-sofa-20261228/rank.svg)](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a)
[![reward](https://make.fun/badge/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a/aangerk/cat-sofa-20261228/reward.svg)](https://make.fun/bounty/u-zbgdsb-one-image-the-cat-who-definitely-didn-t-0fe2977a)

A single visual-comedy image, drawn entirely by deterministic code
(`main.ts` rasterizes vector-style shapes at 2x and downsamples to a
1024x1024 PNG, no image model, no text in the picture).

## The scene

The cat sits beside the sofa with enormous innocent eyes, one brow
raised — who, me? — paws together, behaving beautifully. The sofa
tells another story:

- The armrest nearest the cat is shredded open, stuffing bursting out
  past snapped red cross-stitches, claw gouges raking the back cushion.
- A pale-orange, cat-shaped fur imprint — ears and all — is pressed
  into the seat cushion. The cushion remembers.
- A cushion lies toppled and clawed on the rug; three big paw prints
  cross the spilled stuffing straight to the suspect.
- The smoking gun: a tuft of stuffing bigger than his paw is still
  stuck to it, threaded back to the torn armrest by one thick red
  seam thread. More stuffing clings to his tail tip and far paw.
- Orange fur tufts everywhere, a lint roller dropped mid-cleanup
  already furred over, a crooked fish portrait, and a toy mouse
  pointedly untouched.

## Run

```sh
MAKEFUN_OUTPUT_DIR=/output node main.ts   # writes /output/entry.png
```

Output is byte-for-byte deterministic across runs.
