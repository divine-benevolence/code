---
title: "The Lab Bench"
description: "All the interactive labs in one place: the complexity budget, back-of-the-envelope estimates, a consistent-hashing ring, quorums, a token bucket, retry backoff, the KV cache, sampling, IoU and NMS, the roofline, spot-the-bug reviews and tensor quantization."
wide: true
---

# The Lab Bench

> **The one-sentence version:** {{ site.data.labs | size }} labs, each running the same arithmetic as its chapter (checked by `tools/test_labs.js`), so you can change a number and see what happens before an interviewer asks.

Every lab runs in your browser from pure functions in `assets/js/iv-core.js`. Pick one from the shelf, or scroll down the bench.

<div class="cards">
{%- for lab in site.data.labs -%}
{%- case lab.k -%}{%- when 0 -%}{%- assign kc = "c0" -%}{%- when 3 -%}{%- assign kc = "c3" -%}{%- when 4 -%}{%- assign kc = "c5" -%}{%- when 6 -%}{%- assign kc = "c7" -%}{%- else -%}{%- assign kc = "c8" -%}{%- endcase %}
<a class="card {{ kc }}" href="#lab-{{ lab.id }}"><span class="k">ch {{ lab.ch | slice: 0, 2 }} · lab</span><h4>{{ lab.name }}</h4><p>{{ lab.what }}</p></a>
{%- endfor %}
</div>

## Before you code

<div class="lab" id="lab-budget" data-lab="budget"></div>

## System design

<div class="lab" id="lab-bote" data-lab="bote"></div>

<div class="lab" id="lab-ring" data-lab="ring"></div>

<div class="lab" id="lab-quorum" data-lab="quorum"></div>

<div class="lab" id="lab-bucket" data-lab="bucket"></div>

<div class="lab" id="lab-backoff" data-lab="backoff"></div>

<div class="lab" id="lab-kvcache" data-lab="kvcache"></div>

## ML coding and performance

<div class="lab" id="lab-sampling" data-lab="sampling"></div>

<div class="lab" id="lab-iou" data-lab="iou"></div>

<div class="lab" id="lab-roofline" data-lab="roofline"></div>

## The AI era and model optimization

<div class="lab" id="lab-spotbug" data-lab="spotbug"></div>

<div class="lab" id="lab-quant" data-lab="quant"></div>
