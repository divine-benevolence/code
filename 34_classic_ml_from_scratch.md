---
title: "Classic ML from Scratch"
description: "The from-scratch implementations ML coding rounds ask for, in vectorized NumPy with tests: k-means (with k-means++), linear and logistic regression by gradient descent, k-nearest neighbours, a decision-tree split, PCA by SVD, and the evaluation metrics that go with them."
related:
  - { id: ml-unsup, why: "Unsupervised learning in depth: k-means, mixtures, PCA and their failure modes." }
  - { id: ml-trees, why: "Tree-based methods in depth: splits, impurity, boosting and random forests." }
  - { id: ml-class, why: "Classification: logistic regression, losses, thresholds and calibration." }
  - { id: vec, why: "Vectorization, for turning the loops in this chapter into fast array code." }
---

# Classic ML from Scratch

> **The one-sentence version:** an ML coding round checks that you can turn an objective into correct, vectorized NumPy in 30 minutes: write the maths, get the shapes right, avoid Python loops over samples, and prove it works on a toy problem whose answer you already know.

**Reach for it when the problem says:**

<ul class="cues">
<li>implement k-means / kNN / logistic regression</li>
<li>no sklearn, NumPy only</li>
<li>gradient descent for…</li>
<li>find the best split for a decision tree</li>
<li>reduce dimensionality, PCA</li>
<li>compute precision, recall, F1 by hand</li>
</ul>

## The habits that score

| Habit | Why |
|---|---|
| Write the shapes in comments: `X: (n, d)`, `W: (d, k)` | most bugs are shape bugs, and the interviewer can follow you |
| Vectorize over samples; loop only over iterations or clusters | a Python loop over 10⁶ rows is ~100× slower |
| Use broadcasting for pairwise distances: `‖a−b‖² = ‖a‖² − 2a·b + ‖b‖²` | O(n·k·d) in one matrix product |
| Seed the random generator and test on data with a known answer | shows you verify, not just type |
| Handle the edge cases: empty clusters, zero variance, log(0) | where from-scratch code usually breaks |

## k-means

Alternate two steps until the assignments stop changing: assign each point to its nearest centroid, then move each centroid to the mean of its points. Each step can only lower the within-cluster sum of squares, so the loop converges, though only to a local optimum; k-means++ seeding makes a good one far more likely.

<div class="trace" data-trace="kmeans"></div>

```python
import numpy as np

def kmeans_pp_init(X, k, rng):
    C = [X[rng.integers(len(X))]]
    for _ in range(k - 1):
        d2 = np.min(((X[:, None, :] - np.array(C)[None]) ** 2).sum(-1), axis=1)   # (n,)
        C.append(X[rng.choice(len(X), p=d2 / d2.sum())])          # far points more likely
    return np.array(C)

def kmeans(X, k, iters=100, seed=0):
    rng = np.random.default_rng(seed)
    C = kmeans_pp_init(X, k, rng)                                  # (k, d)
    for _ in range(iters):
        d2 = (X ** 2).sum(1)[:, None] - 2 * X @ C.T + (C ** 2).sum(1)[None]   # (n, k)
        labels = d2.argmin(1)
        newC = np.array([X[labels == j].mean(0) if (labels == j).any() else C[j] for j in range(k)])
        if np.allclose(newC, C): break
        C = newC
    inertia = ((X - C[labels]) ** 2).sum()
    return C, labels, inertia

rng = np.random.default_rng(42)
centers = np.array([[0, 0], [6, 0], [3, 5]])
X = np.vstack([c + rng.normal(0, 0.8, (100, 2)) for c in centers])
C, labels, inertia = kmeans(X, 3)
print(np.round(C[np.argsort(C[:, 0] + C[:, 1] * 10)], 1) + 0.0, np.bincount(labels), round(inertia, 1))   # + 0.0 drops '-0.'
```

```text
[[0.  0. ]
 [6.  0. ]
 [2.9 5. ]] [100 100 100] 362.6
```

## Linear and logistic regression

Logistic regression minimises the mean cross-entropy; its gradient has the same tidy form as linear regression's: `Xᵀ(ŷ − y) / n`.

```python
import numpy as np

def sigmoid(z): return np.where(z >= 0, 1 / (1 + np.exp(-z)), np.exp(z) / (1 + np.exp(z)))   # stable both ways

def logistic_regression(X, y, lr=0.5, epochs=500, l2=1e-3):
    n, d = X.shape
    Xb = np.hstack([X, np.ones((n, 1))])                     # bias column
    w = np.zeros(d + 1)
    for _ in range(epochs):
        p = sigmoid(Xb @ w)                                   # (n,)
        grad = Xb.T @ (p - y) / n + l2 * np.r_[w[:-1], 0]     # don't regularise the bias
        w -= lr * grad
    return w

def bce(y, p, eps=1e-12): p = np.clip(p, eps, 1 - eps); return -np.mean(y * np.log(p) + (1 - y) * np.log(1 - p))

rng = np.random.default_rng(0)
X = rng.normal(size=(1000, 2)); w_true = np.array([2.0, -3.0]); b_true = 0.5
y = (rng.uniform(size=1000) < sigmoid(X @ w_true + b_true)).astype(float)
w = logistic_regression(X, y)
p = sigmoid(np.hstack([X, np.ones((1000, 1))]) @ w)
acc = ((p > 0.5) == y).mean()
print(np.round(w, 2), round(bce(y, p), 3), round(acc, 3))

# Linear regression: closed form vs gradient descent agree
Xl = rng.normal(size=(500, 3)); yl = Xl @ np.array([1.5, -2.0, 0.7]) + 0.3 + rng.normal(0, 0.1, 500)
A = np.hstack([Xl, np.ones((500, 1))])
w_ls = np.linalg.lstsq(A, yl, rcond=None)[0]
w_gd = np.zeros(4)
for _ in range(2000): w_gd -= 0.1 * A.T @ (A @ w_gd - yl) / 500
print(np.round(w_ls, 3), np.allclose(w_ls, w_gd, atol=1e-3))
```

```text
[ 1.97 -2.79  0.5 ] 0.311 0.859
[ 1.503 -2.005  0.701  0.304] True
```

## k-nearest neighbours and a decision-tree split

```python
import numpy as np

def knn_predict(Xtr, ytr, Xte, k=5):
    d2 = (Xte ** 2).sum(1)[:, None] - 2 * Xte @ Xtr.T + (Xtr ** 2).sum(1)[None]   # (m, n)
    idx = np.argpartition(d2, k, axis=1)[:, :k]                    # k smallest, O(n) per row
    return np.array([np.bincount(row).argmax() for row in ytr[idx]])

def gini(y):
    _, c = np.unique(y, return_counts=True); p = c / c.sum()
    return 1 - (p ** 2).sum()

def best_split(x, y):                       # one feature: sort once, scan thresholds
    order = np.argsort(x); x, y = x[order], y[order]
    best = (np.inf, None)
    for i in range(1, len(x)):
        if x[i] == x[i - 1]: continue
        g = (i * gini(y[:i]) + (len(y) - i) * gini(y[i:])) / len(y)   # weighted impurity
        if g < best[0]: best = (g, (x[i - 1] + x[i]) / 2)
    return best

rng = np.random.default_rng(1)
Xa = np.vstack([rng.normal(0, 1, (60, 2)), rng.normal(3, 1, (60, 2))]); ya = np.r_[np.zeros(60, int), np.ones(60, int)]
perm = rng.permutation(120); tr, te = perm[:90], perm[90:]
print((knn_predict(Xa[tr], ya[tr], Xa[te]) == ya[te]).mean())
g, thr = best_split(Xa[:, 0], ya)
print(round(g, 3), round(thr, 2))
```

```text
1.0
0.064 1.31
```

## PCA

Centre the data, take the SVD, and the right singular vectors are the principal directions; the squared singular values divided by n − 1 are the variances along them.

```python
import numpy as np

def pca(X, k):
    Xc = X - X.mean(0)
    U, S, Vt = np.linalg.svd(Xc, full_matrices=False)
    var = S ** 2 / (len(X) - 1)
    return Xc @ Vt[:k].T, Vt[:k], var[:k] / var.sum()

rng = np.random.default_rng(0)
z = rng.normal(size=(500, 1))
X = np.hstack([z, 2 * z, -z]) + rng.normal(0, 0.05, (500, 3))   # essentially one direction
Z, comps, ratio = pca(X, 2)
print(np.round(np.abs(comps[0]), 3), np.round(ratio, 4))
```

```text
[0.407 0.817 0.408] [9.992e-01 4.000e-04]
```

| Algorithm | Core line | Cost | Classic follow-up |
|---|---|---|---|
| k-means | `labels = d2.argmin(1)`; `C = mean per cluster` | O(n·k·d) per iteration | empty clusters, choosing k, k-means++ |
| Logistic regression | `w -= lr * X.T @ (sigmoid(Xw) − y) / n` | O(n·d) per epoch | stability, regularisation, multiclass softmax |
| Linear regression | `lstsq` or the normal equations | O(n·d²) | collinearity, ridge |
| kNN | pairwise distances + `argpartition` | O(m·n·d) | scaling features, KD-trees, ANN indexes |
| Tree split | sort, scan thresholds, weighted impurity | O(n log n) per feature | gain vs Gini, stopping rules |
| PCA | SVD of the centred matrix | O(n·d²) | whitening, explained variance |

<div class="callout pitfall" markdown="1">
**Naive sigmoid and log.** `1 / (1 + np.exp(-z))` overflows for large negative z, and `np.log(p)` is −∞ at p = 0. Use the two-branch sigmoid above (or `scipy.special.expit`), clip probabilities before the log, or better, compute the loss from logits with log-sum-exp ([chapter 38](38_numerical_and_performance.md)).
</div>

## Key Takeaways

- Comment shapes, vectorize over samples, and test on data with a known answer.
- Pairwise squared distances: `‖a‖² − 2a·b + ‖b‖²` in one matrix product.
- k-means: assign, update, stop when centroids stop moving; seed with k-means++; handle empty clusters.
- The logistic-regression gradient is `Xᵀ(σ(Xw) − y)/n`; use a stable sigmoid and clipped logs.
- PCA is the SVD of centred data; explained variance comes from the squared singular values.

## Check Yourself

<details class="check" markdown="1"><summary>Why does k-means always converge, and why can it still give a bad answer?</summary>

Both steps can only decrease (or keep) the within-cluster sum of squares, which is bounded below and can take only finitely many values (one per assignment), so the loop must stop. But it stops at a local minimum, which depends on the initial centroids. k-means++ seeding and several restarts (keeping the lowest inertia) reduce the risk.
</details>

<details class="check" markdown="1"><summary>Why is <code>np.argpartition</code> better than <code>np.argsort</code> for kNN?</summary>

You only need the k smallest distances, not a full ordering. `argpartition` finds them in O(n) per query instead of O(n log n), and the k found need no particular order for a majority vote.
</details>

<details class="check" markdown="1"><summary>Why must features be standardised before kNN or k-means, but not before a decision tree?</summary>

Distance-based methods weigh each feature by its scale, so a feature measured in thousands dominates one measured in units. Trees split on one feature at a time using thresholds, and any monotone rescaling of a feature leaves the best split unchanged.
</details>

## References

| Source | What it covers |
|---|---|
| David Arthur and Sergei Vassilvitskii, "k-means++: The Advantages of Careful Seeding", *SODA* 2007 | k-means++ initialisation |
| Trevor Hastie, Robert Tibshirani, Jerome Friedman, *The Elements of Statistical Learning*, 2nd ed. (Springer, 2009) | Linear and logistic regression, kNN, trees, PCA |
| Leo Breiman et al., *Classification and Regression Trees* (Wadsworth, 1984) | Gini impurity and CART splits |
| [NumPy documentation: broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html) | The vectorization rules used throughout |

**Next:** [Neural Nets from Scratch →](35_neural_nets_from_scratch.md)
