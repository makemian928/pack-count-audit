# Image-only Nosana benchmark design

**Status** · The input packager, offline manifest checks and result scorer have run on a CPU. Tests use explicitly simulated transport records. The GPU branch of the runner, container build and remote execution remain unvalidated. There are no GPU measurements in this repository.

## The question

Can a vision model recover counts on hard labels at an acceptable cost without approving unsupported offers? The current CPU agreement rule missed six readable labels on the 64-image holdout. This pilot measures feasibility on those public fixtures. A claim of improvement requires a fresh, locked evaluation on previously unused scene families.

## What goes to a host

From the repository root, package exactly 64 PNGs and their opaque IDs and digests. Use a clean output directory. The packager refuses to overwrite a prior run. No external requests are involved.

```sh
node gpu/prepare.mjs dev
node gpu/prepare.mjs holdout
python3 -B gpu/vision.py out/dev --check-only
python3 -B gpu/vision.py out/holdout --check-only
```

For an actual job, stage just **one** validated directory, [the model runner](vision.py) and a verified model cache. Never mount the source tree, ground truth, catalog data, private images, keys, personal details or account files. A vision model sees only one image and the fixed prompt. Outside the runner, retain the manifest hash, image digest of the built container, GPU model, software versions, market, job identifier, measured credits and timing. Public labels are reproducible, so this is an open pilot with no secrecy guarantee.

| Candidate | Pinned revision |
|---|---|
| [Qwen3-VL-4B-Instruct](https://huggingface.co/Qwen/Qwen3-VL-4B-Instruct) | `ebb281ec70b05090aa6165b016eac8ec08e71b17` |
| [Qwen3-VL-8B-Instruct](https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct) | `0c351dd01ed87e9c1b53cbc748cba10e6187ff3b` |

The original model cards specify Apache-2.0. We distribute no weights. Build a CUDA environment with BF16 support, compatible PyTorch, Transformers with Qwen3-VL support, torchvision, Pillow and the model cache available at the exact pinned revision. Inspect the dependency lock and pin a tested image digest before running on a host. Use local model files and safetensors. The runner disables network fetching and remote model code. The model’s response is treated as untrusted text.

## Proposed job boundary

Use a single finite batch per container. A separate operator would select a compatible market, confirm sufficient credits, validate a job definition locally and ensure the deployment stops on completion. Do not expose an HTTP service. The project contains no deployment or payment command. An illustrative job definition with a deliberately unresolved image reference follows. It must be validated against the current [Nosana job format](https://learn.nosana.com/api/create-deployments.html) before any deployment.

```json
{
  "version": "0.1",
  "type": "container",
  "meta": {"trigger": "api"},
  "ops": [{
    "type": "container/run",
    "id": "pack-count-read",
    "args": {
      "image": "REPLACE_WITH_REVIEWED_IMMUTABLE_IMAGE",
      "cmd": "python3 -B /app/vision.py /data/labels --model Qwen/Qwen3-VL-4B-Instruct"
    }
  }]
}
```

Start with one replica and a short, explicitly bounded timeout. Confirm whether the selected deployment strategy restarts a completed job, account for startup and verify the stop behavior before scaling. Select an 8B host with adequate memory after measuring the 4B pilot. Keep input and output sizes small enough for complete collection. Compare host classes only after confirming [market availability](https://learn.nosana.com/deployments/gpu-markets.html) and compatible drivers.

## What comes back

The first stdout line is a run manifest. Each subsequent JSON line contains the input ID, image digest, elapsed milliseconds and a response or error type. Capture structured stdout separately from model library logs. Avoid combining multiple runs in a single file.

```sh
# Score an existing local capture. No model or cloud access is required here.
node gpu/score.mjs holdout out/holdout-run.jsonl
```

The scorer checks model revision, prompt digest, generation settings, image hashes and row membership. Duplicate or foreign IDs fail the run. Invalid predictions, runner errors and missing records become deferrals, preserving the denominator. It requires the quote to contain the claimed count. The expected printed text is consulted only after prediction, to report verbatim mismatches separately. Even a well-formed quote may be invented. The experiment cannot establish visual grounding from syntax alone.

Compare against the [frozen CPU results](../bench/holdout/score.json). Report, per model and device, correct reads, wrong reads, unsupported reads, coverage, changes, false clearances, errors by scene and harmful decisions. Distinguish pipeline failures from model abstentions. Report cold-start time, per-image p50/p95 including errors, total wall time and actual credits per 1,000 valid responses. If there are no valid responses the unit cost is undefined. Keep the cost of failed attempts in the total.

## Next gate

Create new scene families, assign entire families to development or a locked evaluation, and render controlled variants such as lower contrast, clutter and rotation. Check samples by hand. Freeze the labels, decision thresholds, model settings and error definitions in advance. Repeat on distinct hosts where possible. Attribute uncertainty to independent source scenes instead of counting six related offers as six independent pictures. A faster or larger model earns a recommendation only if its supported coverage increases without increasing harmful decisions. Retain the CPU route if the evidence is inconclusive.
