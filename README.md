# Wax Moth — Phase 1
A browser-only bioacoustics proof of concept for birds and frogs. No backend, microphone access, API key, or recording upload. Initial use downloads BirdNET+ V3.0 (65 MB), ONNX Runtime Web, and labels; illustrations and reference audio are loaded from public licensed sources. The audio itself remains in memory on the device. Results are candidate species, not verified observations. The first test uses 3-second mono 32 kHz windows with 1.5-second overlap, max score per class and a 0.35 threshold; exact digital silence and very quiet chunks are skipped. Desktop-first, responsive. Not ready for field deployment.

## Downloaded HTML
`standalone.html` uses the same model but runs directly in the page rather than creating a module worker, which may fail when opened as a local file. Download and open it in Chrome. The first model download is automatic; allow time to initialise. The standalone recognition path was tested in Chrome with an opaque-origin sandbox that simulates local-file access, but actual file:// opening on the user's Mac has not yet been verified. If local opening fails, use the local HTTP server below.\n\n## Run locally
From the repository root:
```sh
python3 -m http.server 8000 --bind 127.0.0.1
```
Open http://localhost:8000. GitHub Pages can serve these same files directly if publishing is approved. The repository is private until the owner decides to share.

## Sources & credit
- [BirdNET Live](https://github.com/birdnet-team/birdnet-live-app/tree/c61c2ba5036d73f102cca9b54557184aee7dedab): pinned global 10K model + labels, Apache-2.0; [model license](https://github.com/birdnet-team/birdnet-live-app/blob/c61c2ba5036d73f102cca9b54557184aee7dedab/MODEL_LICENSE), [acceptable use policy](https://github.com/birdnet-team/birdnet-live-app/blob/c61c2ba5036d73f102cca9b54557184aee7dedab/ACCEPTABLE_USE.md). Wax Moth is independent and not endorsed by BirdNET.
- ONNX Runtime Web 1.30.0, MIT.
- [Huashu Bird Sticker](https://github.com/alchaincyf/huashu-bird-sticker/tree/a425bee367d725fca97bf81b0dd25856dc1774cb): AI-generated illustrations CC BY 4.0; index MIT, scientific names are matched exactly. Images are not taxonomic verification.
- House sparrow: [Gypsypkd, public domain](https://commons.wikimedia.org/wiki/File:House_Sparrow.ogg), original recording.
- Banded bullfrog: [Inspector, CC BY-SA 3.0](https://commons.wikimedia.org/wiki/File:Banded_Bull_Frog_Call.ogg), original recording.
- Asian painted frog/banded bullfrog photograph: [HAH, CC BY 2.5](https://commons.wikimedia.org/wiki/File:Kaloula_pulchra_1.jpg). No alterations.
- Quiet control: three seconds of digital silence, generated in browser, not a wildlife recording.

## Next phase
Validate additional regional recordings; add curated licensed frog imagery and taxonomy synonyms; then consider local Python + live microphone on Raspberry Pi. No field hardware or internet SIM has been purchased.

## Reference validation
The pinned model was tested with actual downloaded licensed recordings using the same single-threaded ONNX Runtime Web WASM engine via Node, with FFmpeg resampling to 32 kHz. Raw maximum model scores:
- House sparrow / *Passer domesticus*: **0.5717** (correct; 11 windows).
- Banded bullfrog (model name Asian Painted Frog) / *Kaloula pulchra*: **0.8655** (correct; 29 windows).
- Quiet control: no matches (silence skipped).
These are reference-clip results, not a measured accuracy rate. See tests/reference-results.json. To repeat on a machine with Node, curl and FFmpeg, run `bash tests/prepare.sh`. Browser decoding uses Web Audio instead of FFmpeg, so scores can vary slightly. 

Browser QA (Chrome, 26 Dec 2026): House Sparrow 57% plus one lower-scoring candidate, Banded Bullfrog / Asian Painted Frog 90%, each with verified image and attribution; generated silence returned no match. The Web Audio resampler produces slightly different scores than FFmpeg.
