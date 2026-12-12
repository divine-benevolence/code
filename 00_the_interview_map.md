---
title: "The Interview Map"
description: "What a big-tech loop for software, ML and research engineers looks like in December 2026: the rounds, what each one measures, how AI is changing them, and which chapters of this guide prepare you for each."
related:
  - { id: agents-career, why: "A career guide for agent and LLM-application engineers: roles, portfolios and how teams hire." }
  - { id: prog-play, why: "The problem-solving playbook from the Programming guide, for when a problem matches no pattern you know." }
---

# The Interview Map

> **The one-sentence version:** a big-tech loop is four or five different exams, coding, system design, ML or domain depth, and behavioral, each with its own rubric. Preparing for "the interview" means preparing for each exam on purpose, and since 2025 that also means knowing which rounds allow AI and what they score when it is allowed.

**Reach for this chapter when:**

<ul class="cues">
<li>you have a recruiter call booked and no plan</li>
<li>you are switching from research to engineering, or the reverse</li>
<li>you want to know which rounds still need LeetCode-style practice</li>
<li>you have four weeks and need to spend them well</li>
</ul>

## The shape of a loop

Most loops at large technology companies, and at the frontier AI labs, follow the same skeleton. A recruiter call checks fit and logistics. A screen of 45 to 60 minutes checks that you can code, either an online assessment or a live session. Then an onsite, now often virtual, of four to six rounds. A debrief or hiring committee reads every interviewer's written feedback and decides.

<figure class="plate" data-plate="loop"><div class="fig"></div><figcaption><b>The common skeleton of a loop.</b> The screen decides whether you reach the onsite; the onsite rounds are scored separately and read together at the debrief. A single weak round is survivable; two weak rounds in the same skill usually are not.</figcaption></figure>

What changes between companies is the **mix** inside the onsite, not the skeleton. Google and Meta still weigh algorithmic coding heavily. Apple and NVIDIA are team-driven, so a domain round (graphics, compilers, CUDA, on-device ML) can carry as much weight as the coding rounds. OpenAI and Anthropic lean towards practical coding problems that grow in stages, plus system design at their own scale. [Chapter 41](41_big_tech_question_bank.md) has the round mix for eight companies, with sources.

## What each round measures

| Round | The question behind it | What a strong signal looks like | Prepare with |
|---|---|---|---|
| **Coding (DSA)** | Can you turn a vague problem into correct, efficient code under time pressure? | Clarifies, names a pattern, states complexity, writes clean code, tests it out loud | Part I: chapters [03](03_arrays_hashing_prefix_sums.md)–[21](21_range_queries.md) |
| **Design-in-code** | Can you build a small system of classes or a data structure that others can extend? | Interfaces first, invariants stated, O(1) where promised, thread safety discussed | Part II: chapters [22](22_design_a_data_structure.md)–[24](24_concurrency.md) |
| **System design** | Can you lead a design conversation for a service at scale? | Requirements and numbers first, a simple design, then the bottleneck and the failure modes | Part III: chapters [25](25_system_design_framework.md)–[33](33_llm_system_design.md) |
| **ML coding** | Can you implement the maths you claim to know? | Correct shapes, stable numerics, vectorized code, a quick test | Part IV: chapters [34](34_classic_ml_from_scratch.md)–[38](38_numerical_and_performance.md) |
| **ML / domain depth** | Do you understand your area well enough to make decisions in it? | Trade-offs with numbers, failure stories, knows the current techniques | Parts IV and VIII, plus the companion guides |
| **Practical / debugging** | Can you work in an unfamiliar codebase: read, fix, extend? | Reads before writing, reproduces before fixing, small verified steps | [Chapter 40](40_ai_era_drills.md) |
| **Behavioral** | Will you make the team better, and how do you handle conflict, failure and ambiguity? | Specific stories, your own actions, numbers, and what you learned | [Chapter 44](44_behavioral_and_deep_dives.md) |

<div class="callout listen" markdown="1">
Interviewers write feedback against a rubric, usually four or five dimensions such as *problem solving*, *coding*, *verification*, *communication* and, for senior roles, *leadership of the conversation*. Everything you say is evidence for one of those boxes. A silent correct solution scores lower than a narrated one that reaches the same code, because the interviewer cannot write down reasoning they did not hear.
</div>

## How AI is changing the loop

Since 2025 the loop has been splitting in two directions at once.

- **Some rounds now allow AI or require it.** Canva's engineering blog announced in June 2025 that backend, frontend and ML candidates are expected to use AI coding tools in technical interviews, in a new "AI-Assisted Coding" round that replaced its computer-science-fundamentals screen ([Canva, 2025](https://canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews)). Meta began piloting an AI-enabled coding round in October 2025 that, according to candidate guides, replaces one of the two onsite coding rounds ([interviewing.io](https://interviewing.io/blog/how-to-use-ai-in-meta-s-ai-assisted-coding-interview-with-real-prompts-and-examples)). Shopify runs pair-programming rounds where candidates bring their own AI-configured editor ([Hello Interview](https://www.hellointerview.com/blog/shopify-ai-enabled-coding)).
- **Other rounds are moving back into the room.** Google's CEO said in June 2025 that Google would add at least one in-person round, "just to make sure the fundamentals are there" ([Axios, 2025](https://www.axios.com/2025/08/12/in-person-job-interview-artificial-intelligence)).
- **The AI labs set explicit rules.** Anthropic's candidate guidance lets you use Claude to prepare and research, but not in live interviews or assessments unless you are told otherwise ([Anthropic](https://www.anthropic.com/candidate-ai-guidance)).

Both directions point the same way. The fundamentals this guide drills are tested **more** directly than before, either in person or by watching how you steer, check and correct an assistant. [Chapter 39](39_interviews_in_the_ai_era.md) covers the shift and [chapter 40](40_ai_era_drills.md) has drills for the new round types.

<div class="callout ai" markdown="1">
Before every loop, ask the recruiter one question: *"Which rounds allow AI tools, and which tools?"* The answer changes how you practise. Rules differ by company, by round and over time, so do not assume last year's policy, or another company's.
</div>

## How to use this guide

The guide has nine parts. Read them in order if you have time; otherwise pick a route.

<div class="cards">
<a class="card c1" href="03_arrays_hashing_prefix_sums.html"><span class="k">Part I · 19 chapters</span><h4>Coding patterns</h4><p>Every pattern drawn as a live trace you can step through and edit, with a template, the variants and a problem ladder.</p></a>
<a class="card c6" href="22_design_a_data_structure.html"><span class="k">Part II · 3 chapters</span><h4>Design in code</h4><p>LRU-style data structures, object-oriented and low-level design, concurrency.</p></a>
<a class="card c3" href="25_system_design_framework.html"><span class="k">Part III · 9 chapters</span><h4>System design</h4><p>A framework, estimation, the building blocks, a casebook of classic designs, then ML and LLM systems.</p></a>
<a class="card c5" href="34_classic_ml_from_scratch.html"><span class="k">Part IV · 5 chapters</span><h4>ML coding</h4><p>k-means to attention from scratch in NumPy, plus vision post-processing and numerically stable kernels.</p></a>
<a class="card c4" href="toolbox/numpy.html"><span class="k">Part V · 11 chapters</span><h4>The toolbox</h4><p>Go-to snippets for NumPy, OpenCV, TorchVision, TorchAO, TensorRT and the rest.</p></a>
<a class="card c7" href="39_interviews_in_the_ai_era.html"><span class="k">Part VI · 2 chapters</span><h4>What's coming next</h4><p>AI-assisted, debugging and code-review rounds, and how to practise for them.</p></a>
<a class="card c2" href="41_big_tech_question_bank.html"><span class="k">Part VII · 4 chapters</span><h4>Company casebook</h4><p>Sample questions across big tech, spotlights on Apple, NVIDIA, OpenAI and Anthropic, and behavioral prep.</p></a>
<a class="card c8" href="45_model_optimization_concepts.html"><span class="k">Part VIII · 3 chapters</span><h4>Model optimization</h4><p>Quantization, sparsity, distillation and compilation as concept, coding and design rounds.</p></a>
</div>

| If your interview is for… | Read first | Then |
|---|---|---|
| Software engineer, generalist | 01 → 03–18 → 22 → 25–31 | 39–41, 44 |
| ML engineer / applied scientist | 01 → 03–16 → 32–38 | 25–29, 41–44 |
| ML infrastructure / inference / GPU | 01 → 03–13 → 33, 36, 38 → 42 | 45–47 |
| Research engineer at an AI lab | 01 → 03–16 → 36, 38 → 43 | 33, 39–40, 44 |
| Model-optimization specialist | 45–47 → 36, 38 → 42 | 03–16 for the coding screen |

The [Study Plans](plans.md) page turns these routes into week-by-week schedules, and the [Problem Bank](problems.md) tracks every linked problem you solve.

<div class="callout deeper" markdown="1">
This guide teaches **how to recognise and deliver** a pattern in an interview. The companion guides teach the underlying subjects in depth: [Programming](https://divine-benevolence.github.io/programming/) for algorithms and Python internals, [Software Engineering](https://divine-benevolence.github.io/software/) for architecture and operations, [Design Patterns](https://divine-benevolence.github.io/design-patterns/) for object-oriented and ML-system patterns. Every chapter ends with links to the exact chapters that go deeper.
</div>

## Key Takeaways

- A loop is several exams with separate rubrics: coding, design, ML or domain depth, practical debugging and behavioral. Prepare for each one deliberately.
- The skeleton (recruiter → screen → 4–6 onsite rounds → debrief) is shared; the mix of rounds differs by company and team.
- Interviewers can only score what they hear. Narrate clarification, the pattern, complexity and tests.
- AI is entering some rounds and pushing others back into the room. Ask the recruiter which rule applies to each round.

## Check Yourself

<details class="check" markdown="1"><summary>Why does a silent but correct solution often score lower than a narrated one?</summary>

Feedback is written against rubric dimensions such as problem solving, verification and communication. If the interviewer did not hear you consider alternatives, state complexity or test edge cases, they have no evidence to write down for those boxes, even if the final code is right.
</details>

<details class="check" markdown="1"><summary>Your loop has two coding rounds, one system design round and one ML depth round. Where should a four-week plan put its time?</summary>

Roughly in proportion to rounds and weakness. Spend about half on patterns (Part I), because coding is two of four rounds and gates the screen. Spend a quarter on design (Parts II and III) and a quarter on ML depth. Then move time towards whichever area your mock interviews show is weakest.
</details>

<details class="check" markdown="1"><summary>What single question should you ask a recruiter about AI tools before the loop?</summary>

Which rounds, if any, allow AI assistance, and with which tools. Policies differ between companies and rounds, and they change over time.
</details>

## References

| Source | What it covers |
|---|---|
| [Canva Engineering, "Yes, You Can Use AI in Our Interviews" (Jun 2025)](https://canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews) | Canva's AI-assisted coding round |
| [interviewing.io, Meta's AI-assisted coding interview](https://interviewing.io/blog/how-to-use-ai-in-meta-s-ai-assisted-coding-interview-with-real-prompts-and-examples) | Format of Meta's 2025 pilot |
| [Hello Interview, Shopify AI-enabled coding](https://www.hellointerview.com/blog/shopify-ai-enabled-coding) | Shopify's bring-your-own-tools rounds |
| [Axios, "Companies embrace in-person interviews" (Aug 2025)](https://www.axios.com/2025/08/12/in-person-job-interview-artificial-intelligence) | Google's return to in-person rounds |
| [Anthropic, candidate AI guidance](https://www.anthropic.com/candidate-ai-guidance) | When candidates may use Claude |
| [OpenAI, interview guide](https://openai.com/interview-guide/) | OpenAI's description of its process |

**Next:** [The Problem-Solving Loop →](01_the_problem_solving_loop.md)
