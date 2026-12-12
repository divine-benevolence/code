---
title: "Spotlight: OpenAI & Anthropic"
description: "What is public about interviewing at the two frontier labs: OpenAI's official interview guide and candidate-reported loops; Anthropic's candidate AI guidance and its reported progressive coding assessments; the practical, multi-part coding style both favour; LLM-specific drills (a BPE tokenizer, sampling, the unbiased pass@k estimator); and how to prepare for the mission and values conversations."
related:
  - { id: lm-tok, why: "Tokenization in depth: BPE, WordPiece and SentencePiece." }
  - { id: lm-sample, why: "Inference and sampling, including speculative decoding." }
  - { id: lm-eval, why: "Evaluating LLMs honestly: benchmarks, contamination, pass@k." }
  - { id: evals, why: "The Evals guide: designing evaluations for models and agents." }
  - { id: agents, why: "Agents and tool use, a common theme in applied roles." }
---

# Spotlight: OpenAI & Anthropic

> **The one-sentence version:** both labs are reported to prefer practical, multi-part coding over puzzle recall, to test system design at real scale, to probe ML depth for research roles, and to spend real time on why you want to work on AI and how you think about its risks; prepare by building things, not by memorising problem lists.

<div class="callout caveat" markdown="1">
OpenAI publishes an interview guide and Anthropic publishes guidance on using AI during its hiring; those are cited directly. Everything else here comes from candidate reports and prep companies, which vary by role and year. Confirm your own loop with your recruiter.
</div>

## The shape of the loop

<figure class="plate" data-plate="labloop"><div class="fig"></div><figcaption><b>What frontier-lab loops are reported to emphasise.</b> A practical coding screen (sometimes a take-home), onsite rounds that build on or extend code, system design at scale, ML depth for research roles, and a conversation about mission and judgment, followed by references.</figcaption></figure>

| | OpenAI | Anthropic |
|---|---|---|
| Official material | An interview guide on openai.com describing its hiring philosophy and an example process | Candidate AI guidance (updated 10 July 2025): use Claude to prepare; no AI in live interviews or take-homes unless told otherwise |
| Reported stages | Recruiter call, one or two technical screens, then an onsite of about 4–6 hours | Recruiter call, a coding screen (CodeSignal or live), then an onsite of about 4–5 hours |
| Reported coding style | Coding weighted heavily; early rounds lean algorithmic but practical; live coding and system design for engineers | Practical, "not LeetCode-style"; a single problem in progressive stages; Replit for live coding in some loops |
| Reported timeline | About 2–8 weeks | About 1–4 months |
| Also reported | Questions about your views on AI, not only your coding bar | Reported checks on assessments that appear to game test cases instead of solving the problem |

## Practical coding: what to practise

Reports from both labs describe problems that look like small pieces of real software rather than puzzles: a store or service built up in stages, code that must handle messy input, concurrency, or an extension to code you wrote earlier in the session. The skills are those of [chapter 22](22_design_a_data_structure.md), [chapter 24](24_concurrency.md) and the progressive drill in [chapter 40](40_ai_era_drills.md):

- Read the whole specification, then build the simplest version that passes, with seams for what comes next.
- Keep the code clean enough to change quickly: small functions, clear names, one place for each rule.
- Test as you go, including the edge cases the specification implies but does not list.
- Think about scale and failure out loud: what happens with a million keys, a slow dependency, two threads.

<div class="callout pitfall" markdown="1">
**Solve the problem, not the tests.** Where an assessment shows test results, it is tempting to special-case inputs until they pass. Candidate reports say this is noticed and penalised, and it is the opposite of what the round measures.
</div>

## LLM-flavoured drills

Applied and research roles at AI labs often bring the domain into the coding round. Three drills that come up in public discussion and that test understanding rather than recall: train a tokenizer, sample from a model, and score code generations fairly.

### Byte-pair encoding

BPE starts from characters and repeatedly merges the most frequent adjacent pair, recording each merge. Encoding applies the merges in the order they were learned.

```python
from collections import Counter

def train_bpe(corpus, n_merges):
    vocab = Counter(tuple(w) + ("</w>",) for w in corpus.split())   # word -> count, as symbol tuples
    merges = []
    for _ in range(n_merges):
        pairs = Counter()
        for sym, c in vocab.items():
            for a, b in zip(sym, sym[1:]): pairs[a, b] += c
        if not pairs: break
        best = min(pairs, key=lambda p: (-pairs[p], p))             # most frequent; ties broken alphabetically
        merges.append(best)
        new = Counter()
        for sym, c in vocab.items():
            out, i = [], 0
            while i < len(sym):
                if i + 1 < len(sym) and (sym[i], sym[i + 1]) == best: out.append(sym[i] + sym[i + 1]); i += 2
                else: out.append(sym[i]); i += 1
            new[tuple(out)] += c
        vocab = new
    return merges

def encode(word, merges):
    sym = list(word) + ["</w>"]
    for a, b in merges:                                             # apply in learned order
        i = 0
        while i < len(sym) - 1:
            if sym[i] == a and sym[i + 1] == b: sym[i:i + 2] = [a + b]
            else: i += 1
    return sym

corpus = " ".join(["low"] * 5 + ["lower"] * 2 + ["newest"] * 6 + ["widest"] * 3)
merges = train_bpe(corpus, 10)
print("merges:", [a + "+" + b for a, b in merges])
for w in ["newest", "lowest", "wider"]:
    toks = encode(w, merges); print(f"{w:7s} -> {toks}  round trip: {''.join(toks).replace('</w>', '') == w}")
```

```text
merges: ['e+s', 'es+t', 'est+</w>', 'l+o', 'lo+w', 'e+w', 'ew+est</w>', 'n+ewest</w>', 'low+</w>', 'd+est</w>']
newest  -> ['newest</w>']  round trip: True
lowest  -> ['low', 'est</w>']  round trip: True
wider   -> ['w', 'i', 'd', 'e', 'r', '</w>']  round trip: True
```

Unseen words such as "lowest" still encode, into known pieces. Production tokenizers work on bytes rather than characters so that every string can be encoded, and use a pre-tokenizing regular expression so merges never cross word or digit boundaries; the [tokenization appendix](https://divine-benevolence.github.io/language-modelling/appendix_b_tokenization.html) of the Language Modelling guide covers both.

### Sampling

<div class="lab" data-lab="sampling"></div>

Temperature, top-k and top-p are implemented and tested in [chapter 36](36_transformers_from_scratch.md). A frequent follow-up is how they interact: temperature reshapes the distribution first, then top-k and top-p truncate it, so a low temperature can make top-p keep a single token.

### Scoring code generation: pass@k

If you generate n samples per problem and c of them pass the tests, the plug-in estimate 1 − (1 − c/n)^k of "the probability that at least one of k samples passes" is biased low. The unbiased estimator, introduced with OpenAI's Codex evaluation, is 1 − C(n−c, k)/C(n, k), computed as a product to avoid huge binomials.

```python
import numpy as np
from math import comb

def pass_at_k(n, c, k):
    if n - c < k: return 1.0                            # every size-k subset contains a pass
    return 1.0 - np.prod(1.0 - k / np.arange(n - c + 1, n + 1))

n, c = 200, 13                                          # 200 samples, 13 passed
for k in [1, 10, 100]:
    exact = 1 - comb(n - c, k) / comb(n, k)
    naive = 1 - (1 - c / n) ** k
    print(f"pass@{k:<3d} = {pass_at_k(n, c, k):.4f}  (binomial form {exact:.4f}, naive {naive:.4f})")
```

```text
pass@1   = 0.0650  (binomial form 0.0650, naive 0.0650)
pass@10  = 0.4976  (binomial form 0.4976, naive 0.4894)
pass@100 = 0.9999  (binomial form 0.9999, naive 0.9988)
```

<div class="callout listen" markdown="1">
**Evaluation questions are design questions.** "How would you know the new model is better?" invites a discussion of held-out sets, contamination, variance across seeds and prompts, pass@k versus pass@1, human preference evaluation, and what you would monitor after launch. [Chapter 32](32_ml_system_design.md) covers offline and online metrics; the [Evals guide](https://divine-benevolence.github.io/evals/) goes deeper.
</div>

## Mission, judgment and safety

Both labs state their missions publicly and are reported to spend real interview time on them. The conversation goes better when it is informed and honest:

- **Read the primary sources.** OpenAI's Charter; Anthropic's "Core Views on AI Safety" and its Responsible Scaling Policy. Know what each lab says it is trying to do and why.
- **Have a considered view of your own.** Which risks or benefits of AI do you think matter most, and why? Where do you disagree with the lab? Thoughtful disagreement is more credible than agreement with everything.
- **Bring evidence of judgment.** A time you raised a concern, slowed something down for a good reason, or changed your mind when the data said so ([chapter 44](44_behavioral_and_deep_dives.md)).
- **Be specific about why this lab and this team.** Name the work you want to do there and why it matters to you.

<div class="callout note" markdown="1">
**On using AI to prepare.** Anthropic's guidance encourages using Claude to research the company and practise answers, while asking that application answers be your own and that live interviews and take-homes be done without AI unless you are told otherwise. Check the current version of the page before you apply; it says it will be updated.
</div>

## Key Takeaways

- Both labs are reported to favour practical, multi-part coding, real-scale design and, for research roles, ML depth.
- Build the simplest correct version with seams for later stages; never special-case tests.
- Know the LLM building blocks well enough to implement them: tokenizers, attention, sampling, evaluation metrics.
- Prepare for the mission conversation by reading the labs' own documents and forming your own view.

## Check Yourself

<details class="check" markdown="1"><summary>Why is 1 − (1 − c/n)^k a biased estimate of pass@k, and in which direction?</summary>

The true quantity is f(p) = 1 − (1 − p)^k, where p is the model's real pass rate. c/n is an unbiased but noisy estimate of p, and f is concave, so by Jensen's inequality the average of f(c/n) is below f(p): the plug-in estimate is biased low, most visibly for moderate k. The combinatorial form is the exact probability that a random set of k of the n samples contains a pass, and its expectation is exactly pass@k.
</details>

<details class="check" markdown="1"><summary>Why do production BPE tokenizers operate on bytes?</summary>

A character-level base vocabulary cannot cover every Unicode character without becoming very large, and unseen characters would need an unknown token. Starting from the 256 byte values guarantees that any string can be encoded losslessly, and merges then build common multi-byte sequences into single tokens.
</details>

## References

| Source | What it covers |
|---|---|
| [OpenAI, Interview guide](https://openai.com/interview-guide/) | OpenAI's hiring philosophy and example process |
| [Exponent, OpenAI software engineer interview guide](https://www.tryexponent.com/guides/openai-software-engineer-interview) | Reported OpenAI stages and timeline |
| [interviewing.io, OpenAI interview questions](https://interviewing.io/openai-interview-questions) | Candidate-reported OpenAI questions |
| [Anthropic, candidate AI guidance](https://www.anthropic.com/candidate-ai-guidance) | Rules for AI use during Anthropic's hiring |
| [Exponent, Anthropic software engineer interview guide](https://www.tryexponent.com/guides/anthropic-software-engineer-interview) | Reported Anthropic stages, CodeSignal and Replit |
| [interviewing.io, Anthropic interview questions](https://interviewing.io/anthropic-interview-questions) | Reported take-home and live assessment lengths |
| [igotanoffer, Anthropic software engineer interview](https://igotanoffer.com/en/advice/anthropic-software-engineer-interview) | Reported integrity checks on assessments |
| [OpenAI Charter](https://openai.com/charter/) | OpenAI's stated mission |
| [Anthropic, "Core Views on AI Safety"](https://www.anthropic.com/news/core-views-on-ai-safety) | Anthropic's stated views on AI safety |
| [Anthropic, Responsible Scaling Policy](https://www.anthropic.com/news/anthropics-responsible-scaling-policy) | Anthropic's capability thresholds and safeguards |
| Rico Sennrich, Barry Haddow and Alexandra Birch, "Neural Machine Translation of Rare Words with Subword Units", *ACL* 2016 | Byte-pair encoding for NLP |
| Mark Chen et al., "Evaluating Large Language Models Trained on Code", 2021 | The unbiased pass@k estimator |

**Next:** [Behavioral & Project Deep-Dives →](44_behavioral_and_deep_dives.md)
