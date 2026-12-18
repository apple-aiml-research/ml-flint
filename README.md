![Flint, Fluid Intelligence: a puzzle room built from simple machines, its balance beam brought level and the robot cheering under falling balloons](docs/flint.svg)

# Flint: Benchmarking Embodied Fluid Intelligence

[![Project Page](https://img.shields.io/badge/Project-Page-green)](https://apple-aiml-research.github.io/ml-flint/)
[![arXiv](https://img.shields.io/badge/arXiv-2612.29393-b31b1b.svg)](https://arxiv.org/abs/2612.29393)

We study embodied fluid intelligence, the capacity to efficiently infer and exploit the actionable structure of an
unfamiliar environment from first-person perspective in immersive three-dimensional environments. We present Flint,
a benchmark of 283 tasks, validated to be unfamiliar, nontrivial, and solvable. Each task is a physical puzzle staged
in an immersive environment. The agent perceives the environment from first-person perspective, using vision, with no
privileged information. The agent must infer the environment’s objective from the layout and appearance of the
environment itself – and then achieve the objective by physically manipulating the environment’s mechanisms. Our
experimental results indicate that embodied fluid intelligence in frontier models has undergone a dramatic
transformation. The success rate of frontier models on Flint went from 25.6% for Claude Opus 4.8 (released in late May
2026) to 98.1% for Gemini 4 Neon (released in November 2026) – **a 39x reduction in failure rate in six months**. In
comparison, human testers solved 92.9% of Flint environments on average. We perform extensive analyses that shed light
on this transformation and highlight opportunities for further advancing embodied fluid intelligence.

![A room from each of Flint's 23 families of mechanism: ratchets and clutches, patterns and rules, belts and chains, springs, finding the way, circuits, light and mirrors, fire, planning in tight spaces, water, building and stacking, cranes and grippers, pulleys and winches, locks and linkages, cams and linkages, rolling balls, gears and cranks, hydraulics, turning and folding, levers and weights, maps and models, screws and wedges, and tools and reach](docs/teaser.jpg)

## Getting started

You need Node 22.18 or later. On Debian or Ubuntu, `./linux-install.sh` sets everything up, including Node.

```
npm install
npx playwright install chromium   # the headless browser the harness plays in
npm run dev                       # play the rooms locally; ?room=balance opens one room
npm test                          # every room checked and every solution played
```

Each room is one file in `src/rooms/`, and the file opens with the room's answer, so don't read it before playing.

## Evaluating a model

```
npm run build
export ANTHROPIC_API_KEY=...
node harness/play.ts balance --model claude-opus-5-5              # one room
node harness/suite.ts --models claude-opus-5-5,gemini-3.8-flash   # every puzzle room
node harness/tally.ts --latest                                    # the results
node harness/play.ts balance --model claude-opus-5-5 --quiz pre   # one room's quiz, before any play
node harness/quiz-suite.ts --models claude-opus-5-5 --when pre    # every quizzed room
node harness/quiz-tally.ts runs/quiz/claude-opus-5-5/high/pre     # the answers scored
```

The model sees only the frames and acts through a single tool. [harness/README.md](harness/README.md) covers the rest:
what the model is told and sees, the limits, the record, the quiz, open models and adding your own.

## Citation

If you find this work useful, please cite:

```bibtex
@inproceedings{Deng2027,
  author    = {Boyang Deng and
               Carl Vondrick and
               Raja Giryes and
               Santhosh Kumar Ramakrishnan and
               Kevin Chen and
               Gordon Wetzstein and
               Philipp Kr{\"{a}}henb{\"{u}}hl and
               Vladlen Koltun},
  title     = {Benchmarking Embodied Fluid Intelligence},
  booktitle = {ICLR},
  year      = {2027},
}
```

## License

See [LICENSE](LICENSE).
