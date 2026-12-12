---
title: "Bits, Math & Randomness"
description: "The bit tricks interviewers expect (x & (x−1), XOR cancellation, masks as subsets, Gray-code style enumeration), modular arithmetic and fast power, gcd and the sieve, and randomised algorithms: reservoir sampling, Fisher-Yates, weighted picks and quickselect."
related:
  - { id: prog-bits, why: "Two's complement, masks and bit tricks in depth." }
  - { id: hw-fixed, why: "Fixed-point arithmetic, where bit-level reasoning meets numerics in hardware." }
---

# Bits, Math & Randomness

> **The one-sentence version:** a handful of identities, `x & (x − 1)` clears the lowest set bit, `x ^ x = 0`, `x & −x` isolates the lowest set bit, together with fast power, gcd, the sieve and reservoir sampling, cover almost every "maths" question in a coding round.

**Reach for it when the problem says:**

<ul class="cues">
<li>every element appears twice except one</li>
<li>power of two, count set bits</li>
<li>all subsets (n ≤ 20)</li>
<li>without using + or *</li>
<li>modulo 10⁹ + 7, very large exponent</li>
<li>primes up to n, gcd</li>
<li>random element from a stream, shuffle, weighted pick</li>
</ul>

## Bit identities

<div class="trace" data-trace="bitTricks"></div>

| Expression | Meaning | Use |
|---|---|---|
| `x & (x − 1)` | clear the lowest set bit | count bits (Kernighan), power of two: `x > 0 and x & (x−1) == 0` |
| `x & −x` | isolate the lowest set bit | Fenwick trees, split numbers in "single number III" |
| `a ^ b ^ a = b` | XOR cancels pairs | single number, missing number |
| `mask >> i & 1` | is bit i set? | subset membership |
| `mask \| 1 << i`, `mask & ~(1 << i)` | set / clear bit i | bitmask DP |
| `sub = (sub − 1) & mask` | next submask | enumerate all submasks of a mask |
| `x.bit_count()` (3.10+) | population count | fast popcount |

```python
def count_bits(n):                         # LC 338: dp[i] = dp[i & (i - 1)] + 1
    dp = [0] * (n + 1)
    for i in range(1, n + 1): dp[i] = dp[i & (i - 1)] + 1
    return dp

def single_number_iii(a):                  # two numbers appear once, all others twice
    x = 0
    for v in a: x ^= v                      # x = p ^ q, nonzero
    low = x & -x                            # a bit where p and q differ
    p = 0
    for v in a:
        if v & low: p ^= v
    return sorted([p, x ^ p])

def add(a, b):                              # LC 371 without + (32-bit two's complement)
    M = 0xFFFFFFFF
    while b & M: a, b = a ^ b, (a & b) << 1
    a &= M
    return a if a <= 0x7FFFFFFF else ~(a ^ M)

def submasks(mask):
    sub, out = mask, []
    while sub: out.append(sub); sub = (sub - 1) & mask
    return out + [0]

print(count_bits(8), single_number_iii([1, 2, 1, 3, 2, 5]), add(-7, 3), [bin(s) for s in submasks(0b1011)])
```

```text
[0, 1, 1, 2, 1, 2, 2, 3, 1] [3, 5] -4 ['0b1011', '0b1010', '0b1001', '0b1000', '0b11', '0b10', '0b1', '0b0']
```

## Number theory

```python
from math import gcd

def mod_pow(b, e, m):                       # fast power: O(log e) multiplications
    r = 1; b %= m
    while e:
        if e & 1: r = r * b % m
        b = b * b % m; e >>= 1
    return r

def sieve(n):                               # Eratosthenes: O(n log log n)
    is_p = bytearray([1]) * (n + 1); is_p[0:2] = b"\x00\x00"
    for i in range(2, int(n ** 0.5) + 1):
        if is_p[i]: is_p[i * i::i] = bytearray(len(range(i * i, n + 1, i)))
    return [i for i in range(n + 1) if is_p[i]]

MOD = 10 ** 9 + 7
inv3 = mod_pow(3, MOD - 2, MOD)             # Fermat: a^(p-2) is a's inverse mod prime p
print(mod_pow(2, 10 ** 18, MOD), pow(2, 10 ** 18, MOD), 6 * inv3 % MOD, gcd(84, 36), sieve(50))
```

```text
719476260 719476260 2 12 [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47]
```

<div class="trace" data-trace="sieve"></div>

<div class="callout tip" markdown="1">
In Python, `pow(b, e, m)` is built in and fast, and `pow(a, -1, m)` (3.8+) gives a modular inverse. Still be ready to write fast power by hand: it is a common follow-up ("now implement `pow(x, n)` for floats and negative n", LC 50), and the same square-and-multiply idea appears in matrix exponentiation for Fibonacci-style recurrences.
</div>

## Randomness

**Reservoir sampling** picks k items uniformly from a stream of unknown length: keep the first k; for item i (1-based), replace a random slot with probability k/i. **Fisher-Yates** shuffles in place with every permutation equally likely. **Weighted picks** use prefix sums and `bisect`.

```python
import random
from bisect import bisect_right
from itertools import accumulate
from collections import Counter

def reservoir(stream, k, rng):
    res = []
    for i, x in enumerate(stream, 1):
        if i <= k: res.append(x)
        else:
            j = rng.randrange(i)                 # 0..i-1
            if j < k: res[j] = x                 # keep x with probability k/i
    return res

def fisher_yates(a, rng):
    for i in range(len(a) - 1, 0, -1):
        j = rng.randint(0, i)                    # inclusive of i: not "0..n-1" every time
        a[i], a[j] = a[j], a[i]
    return a

class WeightedPick:                              # LC 528
    def __init__(self, w, rng): self.cum, self.rng = list(accumulate(w)), rng
    def pick(self): return bisect_right(self.cum, self.rng.random() * self.cum[-1])

rng = random.Random(7)
c = Counter(x for _ in range(20000) for x in reservoir(range(10), 3, rng))
print(sorted(round(v / 20000, 2) for v in c.values()))   # each ≈ 3/10
wp = WeightedPick([1, 3, 6], rng)
print(sorted(Counter(wp.pick() for _ in range(20000)).items()))
```

```text
[0.29, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.31]
[(0, 1956), (1, 6115), (2, 11929)]
```

| Need | Algorithm | Why it is uniform / correct |
|---|---|---|
| k items from a stream of unknown length | reservoir sampling | induction: every item survives with probability k/n |
| Random permutation | Fisher-Yates | n choices, then n−1, …: n! equally likely outcomes |
| Weighted index | prefix sums + bisect | each index owns an interval proportional to its weight |
| kth smallest, expected O(n) | randomised quickselect | a random pivot splits well on average |
| Random element with O(1) insert/delete | array + value→index map; swap with last to delete | LC 380 |

<div class="callout pitfall" markdown="1">
**The naive shuffle.** Swapping each position with a random index from the *whole* array produces nⁿ equally likely swap sequences, which cannot map evenly onto n! permutations (for n = 3, 27 is not divisible by 6). Pick j from `0..i` only.
</div>

## Problem Ladder

{% include ladder.html pats="bits random" %}

## Key Takeaways

- `x & (x−1)` drops the lowest set bit; `x & −x` keeps only it; XOR cancels pairs.
- Masks encode subsets for n ≤ 20; `(sub − 1) & mask` enumerates submasks.
- Fast power is O(log e); Fermat gives modular inverses when the modulus is prime.
- The sieve of Eratosthenes lists primes up to n in O(n log log n), starting each crossing-out at i².
- Reservoir sampling and Fisher-Yates are short, and their correctness arguments are expected.

## Check Yourself

<details class="check" markdown="1"><summary>Prove that reservoir sampling keeps each of n items with probability k/n.</summary>

Item i ≤ k enters with probability 1; item i > k enters with probability k/i. Once in, it survives step j > i unless it is chosen for replacement, which happens with probability (k/j)·(1/k) = 1/j, so it survives with probability (j−1)/j. The product of survival probabilities from max(i, k)+1 to n telescopes, and the result is k/n in both cases.
</details>

<details class="check" markdown="1"><summary>Why does the sieve start crossing out at i² instead of 2i?</summary>

Every composite multiple of i below i², such as i·m with m < i, has a prime factor smaller than i and was already crossed out by that prime.
</details>

<details class="check" markdown="1"><summary>How do you find the one number that appears once when every other number appears three times?</summary>

Count each bit position modulo 3 across all numbers; the bits of the single number are the positions with remainder 1. A two-variable bit state machine (`ones`, `twos`) does the same in O(1) space.
</details>

## References

| Source | What it covers |
|---|---|
| Henry S. Warren Jr., *Hacker's Delight*, 2nd ed. (Addison-Wesley, 2012) | Bit-manipulation identities |
| Jeffrey S. Vitter, "Random sampling with a reservoir", *ACM Transactions on Mathematical Software* 11(1), 1985 | Reservoir sampling |
| Donald Knuth, *The Art of Computer Programming*, vol. 2, §3.4.2 | Shuffling (the Fisher-Yates / Knuth shuffle) |
| [Python docs: math](https://docs.python.org/3/library/math.html) and [built-in pow](https://docs.python.org/3/library/functions.html#pow) | gcd, isqrt, modular inverses |

**Next:** [Range Queries: Fenwick & Segment Trees →](21_range_queries.md)
