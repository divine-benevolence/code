---
title: "Study Plans"
description: "Study plans for two, six and twelve weeks, ordered by how often each pattern appears in interviews, plus tracks for ML engineers, AI-lab roles, inference and optimization roles, and GPU-heavy roles; each step links to its chapter and problem ladder."
wide: true
---

# Study Plans

> **The one-sentence version:** spend most of your time on the patterns that appear most often, practise them under the conditions of the real round (a timer, out loud, with or without AI as your loop allows), and leave the last week for mock interviews, design rehearsals and stories.

Each plan assumes one to two hours a day. A chapter is "done" when you can explain its pattern without notes and have solved the easy and medium problems of its ladder; tick them in the [Problem Bank](problems.md) to track progress.

## Two weeks: the sprint

<div class="plan-grid">
<div class="week c0" markdown="1"><span class="wk">Days 1–2</span>
#### The loop and the basics
- [The problem-solving loop](01_the_problem_solving_loop.md)
- [Python for interviews](02_python_for_interviews.md)
- [Arrays, hashing, prefix sums](03_arrays_hashing_prefix_sums.md)
</div>
<div class="week c1" markdown="1"><span class="wk">Days 3–5</span>
#### Linear patterns
- [Two pointers](04_two_pointers.md), [sliding window](05_sliding_window.md)
- [Binary search](06_binary_search.md), [monotonic stacks](07_stacks_and_monotonic.md)
- [Heaps and top-k](09_heaps_and_top_k.md), [intervals](10_intervals_and_sweep.md)
</div>
<div class="week c1" markdown="1"><span class="wk">Days 6–8</span>
#### Trees and graphs
- [Trees](11_trees.md)
- [Graph traversal](12_graphs_traversal.md)
- [Shortest paths and union-find](13_shortest_paths_and_union_find.md)
- [Backtracking](14_backtracking.md)
</div>
<div class="week c1" markdown="1"><span class="wk">Days 9–10</span>
#### Dynamic programming and greedy
- [DP foundations](15_dp_foundations.md)
- [Knapsack](16_dp_knapsack.md)
- [Greedy](18_greedy.md)
</div>
<div class="week c3" markdown="1"><span class="wk">Days 11–12</span>
#### Design
- [Design a data structure](22_design_a_data_structure.md)
- [The system design framework](25_system_design_framework.md), [estimates](26_back_of_the_envelope.md)
- [The classic designs](31_classic_designs.md): rehearse two aloud
</div>
<div class="week c7" markdown="1"><span class="wk">Days 13–14</span>
#### Your loop
- [Your companies' chapters](41_big_tech_question_bank.md)
- [Behavioral stories](44_behavioral_and_deep_dives.md): write eight
- Two timed mock coding rounds; one design mock
</div>
</div>

## Six weeks: the standard plan

| Week | Chapters | Practice |
|---|---|---|
| 1 | [00](00_the_interview_map.md)–[05](05_sliding_window.md): the loop, Python, arrays, two pointers, windows | Every easy problem in those ladders, then half the mediums |
| 2 | [06](06_binary_search.md)–[10](10_intervals_and_sweep.md): binary search, stacks, lists, heaps, intervals | Mediums, timed at 25 minutes each |
| 3 | [11](11_trees.md)–[14](14_backtracking.md): trees, graphs, shortest paths, backtracking | Mediums; one hard per day |
| 4 | [15](15_dp_foundations.md)–[21](21_range_queries.md): DP, knapsack, greedy, tries, bits, range queries | DP mediums; explain each recurrence aloud |
| 5 | [22](22_design_a_data_structure.md)–[31](31_classic_designs.md): design in code and system design | One full design rehearsal every other day |
| 6 | [39](39_interviews_in_the_ai_era.md)–[44](44_behavioral_and_deep_dives.md): the AI era, your companies, behavioral | Mock interviews in your loop's format; company-tagged problems |

## Twelve weeks: from rusty to ready

Follow the six-week plan at half speed, and add a review day each week in which you re-solve, from a blank editor, three problems you solved a week earlier. Spaced repetition of this kind is what makes patterns recognisable under pressure. Use weeks 11 and 12 for the track that matches your role, below, and for at least four full mock loops.

## Tracks by role

<div class="plan-grid">
<div class="week c5" markdown="1"><span class="wk">ML engineer · applied scientist</span>
#### Add after the core plan
- [ML system design](32_ml_system_design.md)
- [Classic ML](34_classic_ml_from_scratch.md) and [neural nets](35_neural_nets_from_scratch.md) from scratch
- [Transformers](36_transformers_from_scratch.md), [vision](37_vision_coding.md)
- [Apple spotlight](42_apple_and_nvidia.md) for on-device roles
</div>
<div class="week c7" markdown="1"><span class="wk">AI lab · research engineer</span>
#### Practical coding and LLM depth
- [Concurrency](24_concurrency.md), [progressive drills](40_ai_era_drills.md)
- [LLM system design](33_llm_system_design.md)
- [Transformers](36_transformers_from_scratch.md), [numerics](38_numerical_and_performance.md)
- [OpenAI & Anthropic](43_openai_and_anthropic.md), [mission and stories](44_behavioral_and_deep_dives.md)
</div>
<div class="week c8" markdown="1"><span class="wk">Inference · model optimization</span>
#### The bottleneck first
- [Numerics and the roofline](38_numerical_and_performance.md)
- [The concept round](45_model_optimization_concepts.md)
- [Coding drills](46_model_optimization_coding.md): quantization, GPTQ, 2:4
- [Optimization system design](47_model_optimization_design.md)
</div>
<div class="week c3" markdown="1"><span class="wk">GPU · CUDA · NVIDIA</span>
#### Down to the hardware
- [Concurrency](24_concurrency.md)
- [Numerics and performance](38_numerical_and_performance.md)
- [NVIDIA spotlight](42_apple_and_nvidia.md): coalescing, reductions, matvec
- The [NVIDIA guide](https://divine-benevolence.github.io/nvidia/) for depth
</div>
</div>

<div class="callout tip" markdown="1">
**Practise in the format you will face.** Ask the recruiter whether each round allows AI tools, allows running code, and which language you may use, then rehearse exactly that way. [Chapter 39](39_interviews_in_the_ai_era.md) explains why the answer differs between companies and even between rounds.
</div>
