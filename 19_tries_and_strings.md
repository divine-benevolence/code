---
title: "Tries & String Algorithms"
description: "Tries for prefixes, autocomplete and word search II; KMP's failure function, Z-function and Rabin-Karp rolling hashes for substring search; and the string-handling habits that keep string problems linear."
related:
  - { id: lm-tok, why: "Tokenizers (BPE, WordPiece) are tries and merge tables at scale; this is where strings meet LLMs." }
  - { id: prog-dsi, why: "Why Python strings are immutable and what slicing really costs." }
---

# Tries & String Algorithms

> **The one-sentence version:** a trie stores words by their shared prefixes, so every prefix query costs only the length of the prefix. Substring search becomes linear once you stop throwing away what a failed comparison already told you: KMP's failure function or a rolling hash.

**Reach for it when the problem says:**

<ul class="cues">
<li>prefix, starts with, autocomplete</li>
<li>dictionary of words, many lookups</li>
<li>find all words from a list in a grid</li>
<li>find a pattern in a long text</li>
<li>repeated substring, longest duplicate substring</li>
<li>shortest palindrome by adding characters in front</li>
</ul>

## The trie

Each node is a prefix; its children are the letters that can follow it, and a flag marks complete words. Insert and lookup cost O(L) for a word of length L, independent of how many words are stored.

<div class="trace" data-trace="trie"></div>

<div class="template" markdown="1">
<div class="t-h">Template · trie with dict children</div>

```python
class Trie:
    def __init__(self): self.root = {}
    def insert(self, word):
        node = self.root
        for ch in word: node = node.setdefault(ch, {})
        node["$"] = word                       # end marker; storing the word helps later
    def _walk(self, s):
        node = self.root
        for ch in s:
            if ch not in node: return None
            node = node[ch]
        return node
    def search(self, word): n = self._walk(word); return n is not None and "$" in n
    def starts_with(self, p): return self._walk(p) is not None
```

</div>

**Word search II** combines a trie with grid backtracking ([chapter 14](14_backtracking.md)). Walk the grid and the trie together, so a path stops the moment no word has that prefix. Remove found words from the trie to prune further.

```python
def find_words(board, words):              # LC 212
    root = {}
    for w in words:
        node = root
        for ch in w: node = node.setdefault(ch, {})
        node["$"] = w
    R, C, found = len(board), len(board[0]), []
    def dfs(r, c, parent):
        ch = board[r][c]; node = parent[ch]
        if "$" in node: found.append(node.pop("$"))      # pop: report each word once
        board[r][c] = "#"
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < R and 0 <= nc < C and board[nr][nc] in node: dfs(nr, nc, node)
        board[r][c] = ch
        if not node: parent.pop(ch)                       # prune exhausted branches
    for r in range(R):
        for c in range(C):
            if board[r][c] in root: dfs(r, c, root)
    return sorted(found)

B = [list("oaan"), list("etae"), list("ihkr"), list("iflv")]
print(find_words(B, ["oath", "pea", "eat", "rain", "oat"]))
```

```text
['eat', 'oat', 'oath']
```

## KMP: the failure function

For a pattern p, `fail[i]` is the length of the longest proper prefix of `p[:i+1]` that is also a suffix of it. When a mismatch happens after matching j characters, you do not restart; you continue from `fail[j−1]`, because those characters are already known to match. Search is O(n + m).

<div class="trace" data-trace="kmp"></div>

```python
def prefix_function(p):
    fail = [0] * len(p); k = 0
    for i in range(1, len(p)):
        while k and p[i] != p[k]: k = fail[k - 1]
        if p[i] == p[k]: k += 1
        fail[i] = k
    return fail

def kmp_find(text, p):
    fail, j, hits = prefix_function(p), 0, []
    for i, ch in enumerate(text):
        while j and ch != p[j]: j = fail[j - 1]
        if ch == p[j]: j += 1
        if j == len(p): hits.append(i - j + 1); j = fail[j - 1]
    return hits

def shortest_palindrome(s):                # LC 214: longest palindromic prefix via KMP
    f = prefix_function(s + "#" + s[::-1])
    return s[f[-1]:][::-1] + s

def repeated_pattern(s):                   # LC 459: s is a repetition iff n % (n - fail[-1]) == 0
    f = prefix_function(s)[-1]
    return f > 0 and len(s) % (len(s) - f) == 0

print(prefix_function("aabaaab"), kmp_find("abxabcabcaby", "abcaby"), shortest_palindrome("aacecaaa"), repeated_pattern("abcabcabc"), repeated_pattern("aba"))
```

```text
[0, 1, 0, 1, 2, 2, 3] [6] aaacecaaa True False
```

## Rolling hash (Rabin-Karp)

Treat a window of characters as a number in base B modulo a large prime. Sliding the window removes the leading term and adds a new one in O(1). Compare hashes, and confirm candidate matches to guard against collisions. Combined with binary search on the length, it finds the **longest duplicate substring** in O(n log n).

```python
def longest_dup_substring(s):              # LC 1044: binary search on length + rolling hash
    B, M = 131, (1 << 61) - 1
    def has_dup(L):
        h, pw, seen = 0, pow(B, L, M), {}
        for i, ch in enumerate(s):
            h = (h * B + ord(ch)) % M
            if i >= L: h = (h - ord(s[i - L]) * pw) % M
            if i >= L - 1:
                start = i - L + 1
                for j in seen.get(h, []):
                    if s[j:j + L] == s[start:start + L]: return start   # verify: no false positives
                seen.setdefault(h, []).append(start)
        return -1
    lo, hi, best = 1, len(s), ""
    while lo < hi:                          # largest L with a duplicate
        mid = (lo + hi) // 2
        i = has_dup(mid)
        if i >= 0: best, lo = s[i:i + mid], mid + 1
        else: hi = mid
    return best

print(longest_dup_substring("banana"), repr(longest_dup_substring("abcd")))
```

```text
ana ''
```

| Problem | Tool | Cost |
|---|---|---|
| Prefix queries, autocomplete | trie | O(L) per operation |
| Many words in a grid | trie + backtracking with pruning | far below words × grid searches |
| One pattern in a text | KMP or Z-function | O(n + m) |
| Longest palindromic prefix | KMP on `s + "#" + reverse(s)` | O(n) |
| Periodic string | failure function: period n − fail[n−1] | O(n) |
| Longest duplicate substring | binary search + rolling hash | O(n log n) expected |
| Many patterns at once | Aho-Corasick (a trie with failure links) | O(n + Σm + matches) |
| Maximum XOR of two numbers | binary trie over bits | O(n · 32) |

<div class="callout pitfall" markdown="1">
**Hidden O(n²) string building.** `s += ch` in a loop, or slicing inside a loop (`s[i:]`), copies characters each time. Build a list and `"".join` it, and pass indices instead of slices into recursive helpers.
</div>

## Problem Ladder

{% include ladder.html pats="trie strmatch" %}

## Key Takeaways

- A trie answers prefix questions in O(prefix length); a dict-of-dicts implementation is short and fast in Python.
- For word search II, walk the grid and the trie together, and prune found words and empty branches.
- KMP's failure function reuses earlier matches; search is O(n + m).
- The failure function also answers periodicity and longest palindromic prefix questions.
- Rolling hashes compare windows in O(1); always verify a hash match before trusting it.

## Check Yourself

<details class="check" markdown="1"><summary>What does <code>fail[i]</code> mean for the pattern "aabaaab", and why does KMP never move backwards in the text?</summary>

The values are [0, 1, 0, 1, 2, 2, 3]. For example `fail[6] = 3` because "aab" is both a prefix and a suffix of "aabaaab". On a mismatch after j matched characters, the last `fail[j−1]` text characters already equal the pattern's prefix of that length, so matching continues from there. The text pointer only moves forward.
</details>

<details class="check" markdown="1"><summary>Why does a rolling hash need verification, and how large should the modulus be?</summary>

Different strings can share a hash (a collision). With n windows and modulus M, the chance of some collision is roughly n²/M. With M ≈ 2⁶¹ and n ≈ 10⁵ that is about 4·10⁻⁹, but the string comparison makes the answer exact regardless.
</details>

<details class="check" markdown="1"><summary>How does a binary trie find the maximum XOR of two numbers in an array?</summary>

Insert each number's bits from the most significant down. For each number, walk the trie choosing the opposite bit whenever it exists, since a 1 in a higher bit outweighs all lower bits. The best value found over all numbers is the answer, in O(n · bits).
</details>

## References

| Source | What it covers |
|---|---|
| Donald Knuth, James Morris and Vaughan Pratt, "Fast pattern matching in strings", *SIAM Journal on Computing* 6(2), 1977 | The KMP algorithm |
| Richard M. Karp and Michael O. Rabin, "Efficient randomized pattern-matching algorithms", *IBM Journal of R&D* 31(2), 1987 | Rolling-hash search |
| Alfred V. Aho and Margaret J. Corasick, "Efficient string matching: an aid to bibliographic search", *Communications of the ACM* 18(6), 1975 | Multi-pattern matching |
| Edward Fredkin, "Trie memory", *Communications of the ACM* 3(9), 1960 | The trie |

**Next:** [Bits, Math & Randomness →](20_bits_math_randomness.md)
