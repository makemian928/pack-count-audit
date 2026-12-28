# Pack Count Audit

**A shop sells twelve pens in three boxes of four. What belongs in the multipack field?**

The answer is **3** if the retailer groups the boxes. If the retailer sells one original box, omit the field. If the source says 13 pens, the arithmetic breaks and the offer goes to review.

[Try the offline sample](examples/try-it.html) · [Inspect six decisions](examples/review.csv) · [Check the experiment](PROTOCOL.md) · [GPU pilot design](gpu/README.md)

<img src="bench/dev/images/71ad018ebed5.png" alt="A synthetic four-pen manufacturer package with a model number, three decorative pencils and a four-count label" width="420">

Download [the single HTML file](examples/try-it.html) with GitHub’s **Download raw file** control and open it locally. Switch between six offers. Change the total from 12 to 13, or switch the grouping. The sample recalculates decisions using saved OCR. It neither uploads data nor contacts a store.

## What a reviewer gets

| Evidence | Seller’s independent facts | Decision |
|---|---|---|
| [PACK OF 4](bench/dev/images/71ad018ebed5.png) | Retailer, 12 pieces, current field 12 | Suggest 3 |
| [PACK OF 8](bench/dev/images/aef1916bbf7c.png) | One original box, 8 pieces, current field 8 | Omit the field |
| [5 PENCILS](bench/holdout/images/92276ffdb216.png) | Retailer, 16 pieces | Review the remainder |
| [PACK OF 24](bench/holdout/images/061b217bf9c0.png) | Retailer, 48 pieces, current field 2 | Keep 2 |
| [Two conflicting counts](bench/holdout/images/ef9f10e63d50.png) | Retailer, 24 pieces | Review the label |
| [Promotion](bench/dev/images/c3cb800c98b7.png) | Mixed products | Review the bundle |

Start with identical products and a reliable total from a different source. A picture cannot establish who grouped the goods, or prove that a photo belongs to a particular SKU. The tool never edits a live feed. Check the [Google Merchant Center multipack definition](https://support.google.com/merchants/answer/6324488) for the attribute’s scope.

## Run it

With **Node.js 22 or later**, the first three commands work with the files already here. They do not install packages, start jobs or use a cloud service.

```sh
node scripts/demo.mjs
node scripts/verify.mjs
node --test test/*.test.mjs
```

For the full local review app and fresh English OCR, install the locked dependencies once and start the loopback server.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

Open **http://127.0.0.1:4317/**. Click **Run OCR** to read the sample from pixels. Choose **Import CSV** to load a file or paste rows. Select each offer and use **Add image**. The server supplies fixed local assets and accepts no uploads. The browser takes a PNG or JPEG up to 5 MB, 12 megapixels and 6,500 pixels per side. Work stays in the tab. Export before reloading. Use the application on a trusted device.

```csv
sku,grouping,offer_units,multipack
ST-04,retailer,12,12
AR-08,manufacturer,8,8
```

Use UTF-8, the exact four headers and 1–200 unique SKUs. Grouping is one of `retailer`, `manufacturer`, `mixed`, `unknown`. Supply whole numbers of individual pieces and leave an absent multipack blank. The export lists `change`, `match`, `omit` or `review`. A blank proposal on a review row is unresolved. An omit row means to remove that field if confirmed. Potential spreadsheet formulas are prefixed with an apostrophe. Treat the export as a review report.

## What we measured

For the held-out split, 48 synthetic packages have one clear quantity and 16 should be declined. Each image is paired with six related offers. Half of the 384 rows are answerable. The other half must be reviewed.

| Reader | Correct counts / 48 | Unsupported readings / 16 | Correct decisions on 192 answerable rows | Harmful actions across 384 rows |
|---|---:|---:|---:|---:|
| First integer | 1 | 16 | 4 | 16 |
| First count phrase in one OCR pass | 32 | 6 | 128 | 20 |
| Agreement across OCR modes | 42 | 0 | 168 | 0 |

The agreement rule reached **87.5% coverage** on answerable rows and deferred all 192 mandatory reviews. It also declined six readable images, costing 24 supported decisions. All six were two- or five-piece labels. See the [actual misses](bench/holdout/exceptions.jsonl), [raw lines](bench/holdout/readings.jsonl), [score](bench/holdout/score.json) and [per-offer outcomes](bench/holdout/decisions.jsonl).

The integer reader often hits a model number that cannot divide the total, so poor recognition sometimes results in a safe refusal. The single-pass reader can return a plausible quantity on conflicting packaging. Both errors matter. A confident but unsupported match is counted as harmful alongside wrong edits.

**Limits.** These are generated stationery graphics with shared layout families and English count phrases. The two datasets contain 128 distinct images. Each set of six offers shares its label. OCR modes use one engine and can repeat the same mistake. Apparent zero harm here is a small-sample observation. The project has no measured accuracy on merchant photographs and makes no claim of store approval. The proposed GPU comparison has not run.

## Reproduce

The [frozen manifest](bench/frozen.sha256) covers the reader, evaluation code, protocol, renderer and dependency lock. The development split informed the confidence and agreement rules. The holdout used different positive counts and new color schemes, retaining the same ambiguous cases and layout family.

```sh
# Validate the recorded data and compare every decision without changing it
node scripts/verify.mjs
# Write a fresh copy of the six example decisions to standard output
node scripts/demo.mjs --csv
```

In a temporary working copy, after installing npm dependencies, run a fresh OCR pass. This replaces the local readings and scores. Differences in OCR runtimes may change results. Preserve the original data to compare versions.

```sh
node scripts/read.mjs dev
node scripts/read.mjs holdout
node scripts/score.mjs dev
node scripts/score.mjs holdout
```

The original run used Node 24.24.0. Regenerating the PNGs is optional. The renderer used Python 3.12, Pillow 13.0.0 and ReportLab 4.4.9 with its packaged Vera typefaces. Run `python3 scripts/labels.py dev` and `python3 scripts/labels.py holdout` before fresh OCR in a disposable copy if needed. Font rasterization and PNG encoders may differ by platform.

The next experiment asks if image-only vision models recover hard cases without increasing unsupported clearances. See [the input validator and scoring plan](gpu/README.md). No wallet, paid endpoint or platform credentials are required to inspect the present results.

## Authorship and licensing

An AI coding assistant helped design and implement the software, fixtures, documentation and evaluation for an independent human-led project. Original code, sample graphics, documentation and synthetic result files are available under the [MIT License](LICENSE). Dependencies, model weights and fonts retain their respective licenses and are not included in the repository. This project has no affiliation with Google, Nosana or the model publishers.
