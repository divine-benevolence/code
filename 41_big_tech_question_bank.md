---
title: "Sample Questions Across Big Tech"
description: "What the loops at Google, Meta, Amazon and Microsoft are publicly reported to contain, with the coding problems candidates report most often mapped to the pattern and chapter that solve them, the system-design and object-oriented prompts that recur, and how to turn the list into a plan. Apple, NVIDIA, OpenAI and Anthropic have their own chapters."
related:
  - { id: prog-play, why: "A problem-solving playbook for problems you have not seen." }
  - { id: swe-mlsd, why: "ML system design from the engineering side." }
  - { id: dp-anti, why: "Design antipatterns that design rounds probe for." }
---

# Sample Questions Across Big Tech

> **The one-sentence version:** the large companies draw coding questions from the same few dozen patterns, so a reported question is most useful as an example of its pattern; learn the pattern, solve two or three of its reported problems, and spend the rest of your time on the round types each company weighs most.

<div class="callout caveat" markdown="1">
**What these lists are.** Every company tag below comes from public candidate reports (Glassdoor, interviewing.io, Exponent, LeetCode Discuss) or from companies' own prep pages. They are indicative examples, not leaked or verified question sets, and companies retire questions once they become well known. Formats vary by team, level and year; your recruiter's description of your loop overrides anything here.
</div>

## The round mix

<figure class="plate" data-plate="matrix"><div class="fig"></div><figcaption><b>Which kinds of round each company weighs most, as publicly reported for 2024–2026.</b> Darker means a larger share of the loop. It is a simplification: a research-engineer loop at OpenAI and an infrastructure loop at Google differ more from their own company's average than the companies differ from each other.</figcaption></figure>

| Company | Loop, as publicly described | What is distinctive |
|---|---|---|
| **Google** | Phone screen (about 45 minutes, mostly coding), then four or five rounds of coding, design for senior roles, and a "Googleyness and leadership" round; feedback goes to a hiring committee | Coding carries the most weight, and communication counts as much as the final code. Since 2025, at least one round in person for many roles. |
| **Meta** | Technical screen in a collaborative editor, then coding rounds, a system or product design round and a behavioral round | Two problems per coding round is common, so speed on medium problems matters. Some candidates are offered the AI-enabled coding round ([chapter 39](39_interviews_in_the_ai_era.md)). |
| **Amazon** | Online assessment, then a loop of four or five interviews, each mixing technical questions with Leadership Principles; one interviewer is a "Bar Raiser" from outside the team | Every round has a behavioral half. Prepare two stories per Leadership Principle ([chapter 44](44_behavioral_and_deep_dives.md)). Object-oriented design is common. |
| **Microsoft** | Varies by team and product group; coding, design and problem solving, often with a final conversation with the hiring manager | Less standardised than the others, so ask the recruiter. Interviews are virtual according to Microsoft's careers site. |

## Coding questions candidates report

Each table lists the problems in this guide's [Problem Bank](problems.md) that public reports associate with the company, easiest first, each linked to the pattern chapter that teaches it. Ticks are shared with every chapter's ladder.

<details class="cobox" markdown="0"><summary><b>Google</b> · graphs, DP, intervals and strings, with follow-ups on scale</summary>
{% include cotable.html co="google" %}
</details>

<details class="cobox" markdown="0"><summary><b>Meta</b> · arrays, strings, trees and graphs at speed, often two per round</summary>
{% include cotable.html co="meta" %}
</details>

<details class="cobox" markdown="0"><summary><b>Amazon</b> · heaps, graphs and design-a-data-structure, with a Leadership Principles half</summary>
{% include cotable.html co="amazon" %}
</details>

<details class="cobox" markdown="0"><summary><b>Microsoft</b> · classic data-structure problems, varying by team</summary>
{% include cotable.html co="microsoft" %}
</details>

The patterns that recur at every one of these companies: **hash maps and prefix sums, two pointers and sliding windows, BFS/DFS on grids and graphs, heaps for top-k, intervals, binary search on the answer, and one- or two-dimensional DP**. If time is short, the [study plans](plans.md) order chapters by this frequency.

## Design prompts that recur

These prompts appear repeatedly in public reports. The chapter in the last column works through the building blocks each one needs.

| Prompt | Often reported at | Core difficulty | Chapters |
|---|---|---|---|
| News feed / timeline | Meta, Google | Fan-out on write vs read; celebrities | [31](31_classic_designs.md), [29](29_async_queues_and_rate_limits.md) |
| URL shortener, paste bin | Everywhere, as a warm-up | ID generation, read-heavy caching | [31](31_classic_designs.md), [27](27_caching_and_load_balancing.md) |
| Chat / messaging | Meta, Microsoft | Ordering, delivery receipts, presence | [29](29_async_queues_and_rate_limits.md), [30](30_reliability_and_consistency.md) |
| Rate limiter | Amazon, Google, Stripe-style infra roles | Distributed counters, fairness | [29](29_async_queues_and_rate_limits.md) |
| Top-k / trending / ad-click aggregation | Meta, Amazon | Streaming counts, approximate structures | [29](29_async_queues_and_rate_limits.md), [9](09_heaps_and_top_k.md) |
| Web crawler | Google, frontier labs | Politeness, dedup, distributed queue | [24](24_concurrency.md), [31](31_classic_designs.md) |
| Key-value store / distributed cache | Amazon, Google | Partitioning, replication, quorum | [28](28_data_storage_and_sharding.md), [27](27_caching_and_load_balancing.md) |
| Proximity search (nearby places) | Meta, Uber-style roles | Geospatial indexing | [31](31_classic_designs.md) |
| Collaborative document editing | Google, Microsoft | Concurrent edits (OT or CRDT) | [30](30_reliability_and_consistency.md) |
| Recommendation / ranking system | Meta, Google, Amazon | Candidate generation → ranking funnel | [32](32_ml_system_design.md) |
| LLM serving / RAG assistant | Everyone hiring for AI products | KV cache, batching, retrieval quality | [33](33_llm_system_design.md) |
| Parking lot, elevator, vending machine (object-oriented) | Amazon, Microsoft | Clean classes, state, extensibility | [23](23_object_oriented_design.md) |

## Turning the list into a plan

1. **Find your loop.** Ask the recruiter for the round types, whether AI tools are allowed in each, and the language options.
2. **Weight by round.** Use the matrix: more coding practice for Google and Meta, more stories for Amazon, more design for senior roles everywhere.
3. **Learn patterns, then sample problems.** For each pattern, solve one easy and two medium problems from its ladder before moving on, then come back here and solve the company-tagged ones under a timer.
4. **Practise the format.** Google-style rounds often have no code execution; Meta's expect two problems; Amazon's expect a story after the code.
5. **Track it.** Tick problems in the [Problem Bank](problems.md) and filter by company to see what is left.

<div class="callout tip" markdown="1">
**Treat a reported question as a family, not a target.** If a report says "merge k sorted lists", practise the k-way merge pattern ([chapter 9](09_heaps_and_top_k.md)), including its variants: k sorted arrays, the smallest range covering k lists, external sort. Interviewers change details precisely so that memorised answers fail.
</div>

## Key Takeaways

- Every big-tech loop mixes coding, design and behavioral rounds in different proportions; find out your loop's mix first.
- Reported questions are examples of patterns; learn the pattern and its variants.
- A dozen design prompts cover most design rounds; their building blocks are in Part III.
- Company tags here are indicative, sourced from public reports, and change over time.

## Check Yourself

<details class="check" markdown="1"><summary>You have two weeks before a Meta loop. How do you split the time?</summary>

Mostly coding speed on medium problems from the most frequent patterns (arrays and hashing, two pointers, sliding window, trees, graphs, intervals), practised two to a 45-minute session without running code. Then one or two full system or product design rehearsals and a handful of behavioral stories. If the AI-enabled round is offered, practise that format too.
</details>

<details class="check" markdown="1"><summary>Why does Amazon's loop need more behavioral preparation than Google's?</summary>

Amazon evaluates the Leadership Principles in every round, not only in a single behavioral interview, and a Bar Raiser checks them. Each interviewer usually asks for one or two stories, so you need a wider bank of specific, quantified stories mapped to the principles.
</details>

## References

| Source | What it covers |
|---|---|
| [Meta Careers, "Preparing for your software engineering interview at Meta", 2022](https://www.metacareers.com/blog/preparing-for-your-software-engineering-interview-at-meta/) | Meta's official description of its software engineering rounds |
| [interviewing.io, Meta interview questions](https://interviewing.io/meta-interview-questions) | Candidate-reported Meta process and questions |
| [interviewing.io, Google hiring process guide](https://interviewing.io/guides/hiring-process/google) | Google's process, hiring committee and ratings |
| [Exponent, Google software engineer interview guide](https://www.tryexponent.com/guides/google-software-engineer-interview) | Google's rounds as reported by candidates |
| [About Amazon, "Exploring Amazon's unique interview process"](https://www.aboutamazon.com/news/workplace/how-amazon-hires) | Bar Raisers and the Leadership Principles in every round |
| [Microsoft Careers, technical interviewing tips](https://careers.microsoft.com/v2/global/en/hiring-tips/technical-interviewing.html) | Microsoft's guidance for technical interviews |
| [Levels.fyi, "How to Ace Microsoft's Hiring Process"](https://www.levels.fyi/blog/ace-microsoft-hiring.html) | How Microsoft's process varies by team |
| [LeetCode Discuss, interview experiences](https://leetcode.com/discuss/interview-experience/) | Candidate-reported questions by company |

**Next:** [Spotlight: Apple & NVIDIA →](42_apple_and_nvidia.md)
