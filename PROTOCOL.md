# When is there enough label evidence to correct an offer?

This is a synthetic software test with no customer records. The field under review is the retailer's number of identical manufacturer packages sold as one offer. An independently supplied offer total counts individual items in those units. A different number of units in a manufacturer's box does not by itself change the offer.

## Plan recorded before running OCR

Use original procedurally drawn English stationery labels. The visual model receives an image only. The separate decision function receives its visible text and confidence, the declared grouping, the count of individual pieces in one offer and the existing multipack cell. SKU and file names identify rows only.

* Development set: 48 positive labels (2 visual themes × 4 counts × 3 ways of printing a count × 2 size settings) plus 16 images that should be declined.
* Holdout: 48 positive labels with different counts and new themes, plus 16 new images to decline. Keep the same two resolutions, underlying layout family and type of text. Freeze the count reader and decision code before first reading holdout predictions.
* Every image is used for six declared offers. Test a correct count, two incorrect or missing counts, a single manufacturer's package, a mixed bundle and a nonintegral ratio. A single manufacturer's package with a nonblank multipack cell should have that cell omitted. Mixed, uncertain, illegible and inconsistent facts always require a human.
* Measure extraction accuracy and abstention by image. Report correct decisions, harmful automated actions and coverage by row. An unsupported clearance, an unwarranted correction or a correction with a wrong number is harmful. A refusal on an answerable image costs coverage. Six related rows are not independent observations.
* Compare against interpreting the first integer as package size, using identical decision logic. This supplies a weak reference for a predictable failure mode. Keep exact raw synthetic OCR lines, expected rows, scores and hashes. Do not present synthetic accuracy as field accuracy or a real merchant result.
* Future GPU comparison: supply only the same images and a fixed extraction prompt, with no listing numbers, answer fields or labels in the prompt. Score with the same rules. Log model revision, inference settings, runtime, failed images and GPU cost. No cloud job or payment is part of this local test.

Source for the attribute semantics is [Google Merchant Center's multipack guide](https://support.google.com/merchants/answer/6324488). No attempt to determine local filing obligations, program eligibility, GTIN ownership, product authenticity or acceptance by a marketplace is made.

## Scoring details recorded after development and before generating the holdout

Use 3 identical packages per retailer example. Substitute 4 only to generate offer totals for an unanswerable label. All six of those rows must be reviewed. Restrict coverage to decisions attempted out of the 192 answerable rows. Count harmful actions across all 384 rows, including falsely supported matches, and also count how many distinct images led to one. The cases per image are correlated. Arithmetic may prevent a misread from producing a suggestion, so count unsupported readings separately.

An additional comparator accepts the first explicit count phrase found in the default sparse-text OCR pass. It omits the confidence, ambiguity and agreement checks. The proposed method requires a line score of at least 80 in two distinct modes of the same engine. These modes are correlated. The engine score is not a probability. Development images informed this choice. Both sets share a generator and negative categories. Neither set measures generalization to photographs.
