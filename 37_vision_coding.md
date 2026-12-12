---
title: "Vision Coding"
description: "The computer-vision questions that come up in ML coding rounds: IoU in every box format, vectorised pairwise IoU, non-maximum suppression (greedy, class-aware and soft), average precision for one class, bilinear interpolation and resizing, image augmentation as array operations, anchor decoding and a receptive-field calculator."
related:
  - { id: od-iou, why: "IoU and its family (GIoU, DIoU, CIoU) in depth." }
  - { id: od-nms, why: "Post-processing: NMS variants, Soft-NMS and batched NMS." }
  - { id: od-metrics, why: "AP, mAP and COCO metrics explained carefully." }
  - { id: vision, why: "The wider vision guide: backbones, detection and segmentation." }
---

# Vision Coding

> **The one-sentence version:** most vision coding questions reduce to box arithmetic (IoU), a greedy loop over sorted scores (NMS), a sorted sweep that accumulates precision and recall (AP), or index arithmetic on an image array (resize, crop, flip); vectorise with broadcasting and be explicit about box format and pixel conventions.

**Reach for it when the problem says:**

<ul class="cues">
<li>compute IoU between two boxes / two sets of boxes</li>
<li>implement NMS</li>
<li>compute mAP / average precision</li>
<li>resize an image with bilinear interpolation</li>
<li>decode anchor offsets into boxes</li>
<li>what is the receptive field of this network?</li>
</ul>

## IoU, one pair and all pairs

<div class="lab" data-lab="iou"></div>

Say the box format out loud first: `(x1, y1, x2, y2)` corners, or `(cx, cy, w, h)` centre and size. The intersection is the overlap of the two intervals on each axis, clamped at zero; the union is the sum of the areas minus the intersection.

```python
import numpy as np

def cxcywh_to_xyxy(b):
    cx, cy, w, h = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], -1)

def iou(a, b):                                          # one pair, xyxy
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0

def iou_matrix(A, B):                                   # (N, 4) x (M, 4) -> (N, M), broadcast
    A, B = np.asarray(A, float)[:, None, :], np.asarray(B, float)[None, :, :]
    lt = np.maximum(A[..., :2], B[..., :2]); rb = np.minimum(A[..., 2:], B[..., 2:])
    inter = np.clip(rb - lt, 0, None).prod(-1)
    area = lambda X: (X[..., 2] - X[..., 0]) * (X[..., 3] - X[..., 1])
    return inter / (area(A) + area(B) - inter)

print(round(iou([0, 0, 2, 2], [1, 1, 3, 3]), 4), iou([0, 0, 1, 1], [2, 2, 3, 3]))
print(cxcywh_to_xyxy([[5, 5, 4, 2]]))
print(np.round(iou_matrix([[0, 0, 2, 2], [1, 1, 4, 4]], [[1, 1, 3, 3], [0, 0, 2, 2], [5, 5, 6, 6]]), 3))
```

```text
0.1429 0.0
[[3. 4. 7. 6.]]
[[0.143 1.    0.   ]
 [0.444 0.083 0.   ]]
```

## Non-maximum suppression

<div class="trace" data-trace="nms"></div>

Greedy NMS: sort by score, keep the best, discard every remaining box whose IoU with it reaches the threshold, repeat. It is O(n²) in the worst case. **Class-aware** NMS runs it per class; the usual trick is to offset each class's boxes by a large amount so one call does all classes. **Soft-NMS** decays the scores of overlapping boxes instead of deleting them, which helps with crowded scenes.

```python
import numpy as np

def iou_one_to_many(b, B):
    lt = np.maximum(b[:2], B[:, :2]); rb = np.minimum(b[2:], B[:, 2:])
    inter = np.clip(rb - lt, 0, None).prod(1)
    area = lambda X: (X[..., 2] - X[..., 0]) * (X[..., 3] - X[..., 1])
    return inter / (area(b) + area(B) - inter)

def nms(boxes, scores, thr=0.5):
    order = np.argsort(-scores); keep = []
    while order.size:
        i = order[0]; keep.append(int(i))
        rest = order[1:]
        order = rest[iou_one_to_many(boxes[i], boxes[rest]) < thr]
    return keep

def batched_nms(boxes, scores, classes, thr=0.5):      # class-aware in one call
    offset = classes[:, None] * (boxes.max() + 1)       # push each class into its own region
    return nms(boxes + offset, scores, thr)

def soft_nms(boxes, scores, sigma=0.5, min_score=0.05):
    s = scores.astype(float).copy(); idx = list(range(len(s))); keep = []
    while idx:
        i = max(idx, key=lambda j: s[j]); keep.append((i, round(float(s[i]), 3))); idx.remove(i)
        if idx:
            ious = iou_one_to_many(boxes[i], boxes[idx])
            for j, o in zip(list(idx), ious): s[j] *= np.exp(-o * o / sigma)   # Gaussian decay
            idx = [j for j in idx if s[j] >= min_score]
    return keep

B = np.array([[1, 1, 4.2, 4.4], [1.4, 1.3, 4.6, 4.7], [0.8, 1.6, 3.9, 4.9], [5.2, 2, 8.6, 5.6],
              [5.6, 2.4, 8.9, 6.2], [2.6, 5.8, 5.6, 8.8], [6.6, 6.4, 9.2, 9.1], [3.1, 6.2, 6.1, 9.3]])
S = np.array([.92, .81, .66, .88, .74, .79, .58, .63])
print("nms 0.5:", nms(B, S, 0.5), "| nms 0.8:", nms(B, S, 0.8))
print("class-aware:", batched_nms(B, S, np.array([0, 1, 0, 0, 0, 0, 0, 0]), 0.5))
print("soft-nms:", soft_nms(B, S))
```

```text
nms 0.5: [0, 3, 5, 6] | nms 0.8: [0, 3, 1, 5, 4, 2, 7, 6]
class-aware: [0, 3, 1, 5, 6]
soft-nms: [(0, 0.92), (3, 0.88), (5, 0.79), (6, 0.58), (7, 0.343), (1, 0.336), (4, 0.333), (2, 0.154)]
```

The trace uses the same eight boxes, so you can step through `nms(B, S, 0.5)` and watch it keep `[0, 3, 5, 6]`.

## Average precision

AP for one class: sort detections by score, mark each as a true positive if it matches an unmatched ground-truth box with IoU ≥ 0.5, accumulate precision and recall, make precision monotone from the right, and take the area under the curve. mAP is the mean over classes (and, in COCO, over IoU thresholds 0.50 to 0.95).

```python
import numpy as np

def iou(a, b):
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0])); iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy; return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter)

def average_precision(dets, gts, thr=0.5):
    """dets: [(image_id, score, box)], gts: {image_id: [box, ...]} for one class."""
    n_gt = sum(len(v) for v in gts.values())
    used = {k: [False] * len(v) for k, v in gts.items()}
    tp = []
    for img, score, box in sorted(dets, key=lambda d: -d[1]):
        cands = [(iou(box, g), j) for j, g in enumerate(gts.get(img, []))]
        best, j = max(cands, default=(0.0, -1))
        if best >= thr and not used[img][j]: used[img][j] = True; tp.append(1)
        else: tp.append(0)                               # a duplicate of a matched box is a false positive
    tp = np.array(tp); ctp = np.cumsum(tp); cfp = np.cumsum(1 - tp)
    recall, precision = ctp / n_gt, ctp / (ctp + cfp)
    r = np.concatenate([[0], recall, [1]]); p = np.concatenate([[1], precision, [0]])
    for i in range(len(p) - 2, -1, -1): p[i] = max(p[i], p[i + 1])   # precision envelope
    return float(np.sum((r[1:] - r[:-1]) * p[1:])), np.round(precision, 2), np.round(recall, 2)

gts = {"a": [[0, 0, 10, 10], [20, 20, 30, 30]], "b": [[5, 5, 15, 15]]}
dets = [("a", 0.9, [1, 1, 10, 10]), ("a", 0.8, [0, 0, 9, 11]), ("b", 0.7, [5, 6, 15, 15]),
        ("a", 0.6, [40, 40, 50, 50]), ("a", 0.5, [21, 19, 31, 30])]
ap, prec, rec = average_precision(dets, gts)
print("precision", prec, "\nrecall   ", rec, "\nAP", round(ap, 4))
```

```text
precision [1.   0.5  0.67 0.5  0.6 ] 
recall    [0.33 0.33 0.67 0.67 1.  ] 
AP 0.7556
```

## Images as arrays

```python
import numpy as np

def bilinear_resize(img, H2, W2):                       # img: (H, W), align_corners=False convention
    H, W = img.shape
    ys = (np.arange(H2) + 0.5) * H / H2 - 0.5; xs = (np.arange(W2) + 0.5) * W / W2 - 0.5
    ys, xs = np.clip(ys, 0, H - 1), np.clip(xs, 0, W - 1)
    y0, x0 = np.floor(ys).astype(int), np.floor(xs).astype(int)
    y1, x1 = np.minimum(y0 + 1, H - 1), np.minimum(x0 + 1, W - 1)
    wy, wx = (ys - y0)[:, None], (xs - x0)[None, :]
    top = img[y0][:, x0] * (1 - wx) + img[y0][:, x1] * wx
    bot = img[y1][:, x0] * (1 - wx) + img[y1][:, x1] * wx
    return top * (1 - wy) + bot * wy

def hflip_with_boxes(img, boxes):                       # augmentation must move the labels too
    W = img.shape[1]; b = boxes.copy(); b[:, [0, 2]] = W - boxes[:, [2, 0]]
    return img[:, ::-1], b

def decode_anchors(anchors, deltas):                    # Faster R-CNN style: anchors cxcywh, deltas (dx, dy, dw, dh)
    cx = anchors[:, 0] + deltas[:, 0] * anchors[:, 2]; cy = anchors[:, 1] + deltas[:, 1] * anchors[:, 3]
    w = anchors[:, 2] * np.exp(deltas[:, 2]); h = anchors[:, 3] * np.exp(deltas[:, 3])
    return np.stack([cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], 1)

def receptive_field(layers):                            # [(kernel, stride), ...]
    rf, jump = 1, 1
    for k, s in layers: rf += (k - 1) * jump; jump *= s
    return rf

img = np.arange(16, dtype=float).reshape(4, 4)
print(np.round(bilinear_resize(img, 2, 2), 2))
_, b = hflip_with_boxes(np.zeros((10, 20)), np.array([[2.0, 1, 6, 5]])); print(b)
print(np.round(decode_anchors(np.array([[50.0, 50, 20, 40]]), np.array([[0.1, -0.2, np.log(2), 0.0]])), 1))
print("RF of 5 x (3x3 conv, stride 1):", receptive_field([(3, 1)] * 5),
      "| ResNet stem 7x7/2 + 3x3 maxpool/2 + 3x3:", receptive_field([(7, 2), (3, 2), (3, 1)]))
```

```text
[[ 2.5  4.5]
 [10.5 12.5]]
[[14.  1. 18.  5.]]
[[32. 22. 72. 62.]]
RF of 5 x (3x3 conv, stride 1): 11 | ResNet stem 7x7/2 + 3x3 maxpool/2 + 3x3: 19
```

<div class="callout pitfall" markdown="1">
**Conventions cause most vision bugs.** Is a box `xyxy` or `xywh`? Are coordinates in pixels or normalised to [0, 1]? Is `x2` inclusive (older Pascal VOC code adds 1 to widths)? Does resize use `align_corners`? Is the image `HWC` or `CHW`, RGB or BGR? State each assumption before coding; an interviewer will often change one as the follow-up.
</div>

## Key Takeaways

- IoU: clamp the overlap on each axis at zero; vectorise all pairs with `[:, None]` broadcasting.
- NMS: sort, keep the best, drop boxes with IoU ≥ threshold, repeat; offset boxes per class for class-aware NMS.
- AP: sort by score, match greedily to unmatched ground truth, accumulate precision and recall, take the envelope, integrate.
- Augmentations must transform labels as well as pixels.
- Receptive field grows by (k − 1) × the product of earlier strides.

## Check Yourself

<details class="check" markdown="1"><summary>Why does a second detection of an already-matched object count as a false positive in AP?</summary>

Each ground-truth object can be found once. If duplicates counted as true positives, a detector could raise its score by emitting many copies of each box. Counting them as false positives is exactly what makes NMS necessary.
</details>

<details class="check" markdown="1"><summary>NMS is O(n²). How do production detectors keep it fast with thousands of candidates?</summary>

They first drop boxes below a score threshold and keep only the top-k candidates per class (for example 1,000) before NMS, run it on the GPU in batched form (one kernel computes the IoU matrix as a bitmask), and use class offsets so all classes run in one call. Some detectors, such as DETR, avoid NMS entirely by training with one-to-one matching.
</details>

<details class="check" markdown="1"><summary>Two boxes each have area 100 and overlap in an area of 50. What is their IoU, and does NMS at 0.5 keep both?</summary>

IoU = 50 / (100 + 100 − 50) = 50/150 ≈ 0.333, so both survive at threshold 0.5. Half of each box overlapping does not mean an IoU of 0.5.
</details>

## References

| Source | What it covers |
|---|---|
| Mark Everingham et al., "The PASCAL Visual Object Classes (VOC) Challenge", *IJCV* 88, 2010 | IoU matching and AP |
| Tsung-Yi Lin et al., "Microsoft COCO: Common Objects in Context", *ECCV* 2014 | COCO mAP over IoU thresholds |
| Navaneeth Bodla et al., "Soft-NMS — Improving Object Detection With One Line of Code", *ICCV* 2017 | Soft-NMS |
| Shaoqing Ren et al., "Faster R-CNN", *NeurIPS* 2015 | Anchors and box deltas |
| Nicolas Carion et al., "End-to-End Object Detection with Transformers (DETR)", *ECCV* 2020 | Detection without NMS |
| [torchvision.ops documentation](https://pytorch.org/vision/stable/ops.html) | `box_iou`, `nms`, `batched_nms` |

**Next:** [Numerical & Performance Coding →](38_numerical_and_performance.md)
