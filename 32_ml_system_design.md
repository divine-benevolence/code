---
title: "ML System Design"
description: "The ML design round: from a business goal to an ML objective, labels and features, the retrieval-ranking funnel, offline metrics (recall@k, NDCG, AUC, calibration), online experiments, training-serving skew, drift and feedback loops. Worked for recommendations, search, ads, fraud and content moderation."
related:
  - { id: swe-mlsd, why: "ML system design from the Software Engineering guide: pipelines, serving and operations." }
  - { id: dp-serving, why: "Serving patterns: batch vs online, model gateways, shadow and canary deployments." }
  - { id: metrics, why: "The Metrics guide: every offline and online metric used here, in depth." }
  - { id: ml-class, why: "Classification fundamentals: losses, thresholds and calibration." }
---

# ML System Design

> **The one-sentence version:** an ML design answer is a system-design answer with four extra parts: turn the business goal into a **label you can collect**, build **features that exist identically at training and serving time**, choose **offline metrics that predict the online one**, and plan for the **feedback loop** your own model creates.

**Reach for it when the problem says:**

<ul class="cues">
<li>design a recommendation / feed ranking system</li>
<li>design search ranking, ads click prediction</li>
<li>detect fraud, spam, harmful content</li>
<li>predict ETA, demand, churn</li>
<li>how would you evaluate it?</li>
<li>the model works offline but not online</li>
</ul>

## The plan

| Step | Questions to answer | Example: video recommendations |
|---|---|---|
| **1. Goal → ML task** | What does the business want? What can we predict that moves it? | long-term watch time → predict P(watch > 30 s) and expected watch time |
| **2. Labels** | Where do labels come from? Delay? Noise? Bias? | implicit: clicks, watch time; explicit: likes, "not interested" |
| **3. Data and features** | user, item, context, cross features; freshness; leakage | watch history embeddings, item popularity, time of day, device |
| **4. Model and funnel** | what must be cheap, what can be expensive? | ANN retrieval → ranking model → re-rank |
| **5. Offline evaluation** | which metric, which split? | recall@k for retrieval, NDCG and calibration for ranking, time-based split |
| **6. Serving** | batch or online? latency budget? | online, 200 ms end to end; candidate caches per user |
| **7. Online evaluation** | A/B test design, guardrails | watch time per user; guardrails on latency, diversity, reports |
| **8. Monitoring and iteration** | drift, skew, feedback loops, retraining cadence | daily retrain; exploration traffic |

## The retrieval–ranking funnel

<figure class="plate" data-plate="funnel"><div class="fig"></div><figcaption><b>Items considered per request at each stage, log scale.</b> Each stage trades breadth for model cost: cheap approximate retrieval over the whole corpus, a heavy model over a thousand candidates, business logic over the last few dozen.</figcaption></figure>

<div class="trace" data-trace="recsys"></div>

| Stage | Model | Budget | Optimised for |
|---|---|---|---|
| Candidate generation | two-tower embeddings + ANN index; co-visitation; trending | ~10 ms for ~10³ items | **recall** |
| Ranking | gradient-boosted trees or a deep cross / transformer model on rich features | ~50 ms for ~10³ items | **precision** at the top |
| Re-ranking | rules, diversity, freshness, fairness, de-duplication | a few ms | user experience and policy |

## Offline metrics

```python
import numpy as np

def recall_at_k(ranked, relevant, k): return len(set(ranked[:k]) & relevant) / len(relevant)

def ndcg_at_k(ranked, gains, k):
    dcg = sum(gains.get(x, 0) / np.log2(i + 2) for i, x in enumerate(ranked[:k]))
    ideal = sorted(gains.values(), reverse=True)[:k]
    return dcg / sum(g / np.log2(i + 2) for i, g in enumerate(ideal))

def auc(y, s):                                 # probability a random positive outranks a random negative
    pos, neg = s[y == 1], s[y == 0]
    return ((pos[:, None] > neg[None, :]).mean() + 0.5 * (pos[:, None] == neg[None, :]).mean())

def ece(y, p, bins=10):                         # expected calibration error
    idx = np.minimum((p * bins).astype(int), bins - 1)
    return sum(abs(y[idx == b].mean() - p[idx == b].mean()) * (idx == b).mean() for b in range(bins) if (idx == b).any())

ranked = ["v3", "v9", "v1", "v7", "v2"]
print(recall_at_k(ranked, {"v1", "v2", "v8"}, 3), round(ndcg_at_k(ranked, {"v1": 3, "v2": 2, "v9": 1}, 5), 3))

rng = np.random.default_rng(0)
p_true = rng.uniform(0, 1, 5000); y = (rng.uniform(0, 1, 5000) < p_true).astype(int)
logit = np.log(p_true / (1 - p_true))
over = 1 / (1 + np.exp(-3 * logit))           # same ranking, overconfident probabilities
print(round(auc(y, p_true), 3), round(auc(y, over), 3), round(ece(y, p_true), 3), round(ece(y, over), 3))
```

```text
0.3333333333333333 0.61
0.836 0.836 0.012 0.141
```

The last line makes a point interviewers like: the overconfident model has exactly the **same AUC**, because sharpening the scores keeps their order and AUC only measures ordering, but a much worse **calibration error**. Ads auctions, bidding and any system that multiplies probabilities by values need calibrated scores, not just well-ordered ones.

| Task | Offline metrics | Online metric | Watch out for |
|---|---|---|---|
| Recommendations | recall@k, NDCG, coverage | watch time, retention | popularity bias, feedback loops |
| Search ranking | NDCG, MRR | click-through, successful sessions | position bias in click labels |
| Ads CTR | log loss, AUC, calibration | revenue, advertiser ROI | calibration, delayed conversions |
| Fraud | precision/recall at a fixed review budget, PR-AUC | fraud losses, false-positive rate | extreme imbalance, adversaries adapting |
| Content moderation | per-class precision/recall | prevalence of violating content | label quality, policy changes |
| ETA | MAE, p90 error | trip-level error, complaints | distribution shift (weather, events) |

## Where ML systems break

| Failure | What happens | Mitigation |
|---|---|---|
| **Training–serving skew** | a feature is computed differently offline and online | one feature definition for both (a feature store), log served features and train on the logs |
| **Leakage** | a feature encodes the label (or the future) | time-based splits; point-in-time-correct feature joins |
| **Feedback loop** | the model only learns from what it chose to show | exploration traffic, inverse-propensity weighting, logging propensities |
| **Position bias** | clicks reflect rank, not relevance | position as a feature at training, set to a constant at serving; randomised slots |
| **Drift** | input or label distributions change | monitor feature distributions and prediction rates; scheduled retraining |
| **Cold start** | new users or items have no history | content features, popularity priors, exploration |

<div class="callout listen" markdown="1">
Strong candidates spend real time on **labels and evaluation**, not only on the model. "What is the label, how delayed is it, and how biased?" and "Which offline metric do we trust to predict the A/B result, and how will we check that it does?" are the questions that separate ML engineers from people who have trained models.
</div>

<div class="callout pitfall" markdown="1">
**Random train/test splits on time-dependent data.** They leak the future into training and inflate offline metrics. Split by time, and evaluate on the period after the training data ends, as production will.
</div>

## Key Takeaways

- Translate the business goal into a collectable label; discuss its delay, noise and bias.
- Use a funnel: high-recall cheap retrieval, a precise heavy ranker, then rules and diversity.
- Choose offline metrics per stage (recall@k, NDCG, calibration) and validate them against online results.
- Guard against training–serving skew, leakage, position bias and feedback loops explicitly.
- Monitor inputs and outputs, and plan the retraining cadence and exploration from the start.

## Check Yourself

<details class="check" markdown="1"><summary>Why is AUC alone not enough for an ads click-prediction model?</summary>

AUC only measures how well positives are ranked above negatives. Ads auctions multiply the predicted click probability by a bid, so the probability's absolute value matters: an overconfident model with the same AUC would overcharge and misallocate. Also track log loss and calibration (for example ECE or calibration plots).
</details>

<details class="check" markdown="1"><summary>How do you handle position bias when training a search ranker on click logs?</summary>

Include the shown position as a feature during training, so the model attributes part of the click rate to position, and set it to a fixed value at serving time. Alternatively, estimate position propensities from randomised experiments and weight clicks by inverse propensity.
</details>

<details class="check" markdown="1"><summary>A fraud model's offline precision is 0.9, but investigators complain about false positives. What might be wrong?</summary>

The offline test set probably has a different fraud prevalence or time period from production. Precision depends on prevalence, so a lower real fraud rate produces many more false positives at the same threshold. Fraudsters may also have adapted. Evaluate on a recent time slice at production prevalence, and set the threshold to the investigators' review capacity.
</details>

## References

| Source | What it covers |
|---|---|
| Chip Huyen, *Designing Machine Learning Systems* (O'Reilly, 2022) | The ML system-design process end to end |
| Paul Covington, Jay Adams, Emre Sargin, "Deep Neural Networks for YouTube Recommendations", *RecSys* 2016 | The candidate-generation and ranking funnel |
| D. Sculley et al., "Hidden Technical Debt in Machine Learning Systems", *NeurIPS* 2015 | Skew, feedback loops and ML-specific debt |
| Xinran He et al., "Practical Lessons from Predicting Clicks on Ads at Facebook", *ADKDD* 2014 | Calibration and CTR prediction in production |
| Thorsten Joachims, Adith Swaminathan, Tobias Schnabel, "Unbiased Learning-to-Rank with Biased Feedback", *WSDM* 2017 | Position bias and propensity weighting |
| Kalervo Järvelin and Jaana Kekäläinen, "Cumulated gain-based evaluation of IR techniques", *ACM TOIS* 20(4), 2002 | NDCG |

**Next:** [LLM & GenAI System Design →](33_llm_system_design.md)
