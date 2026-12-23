---
permalink: /
description: "The definitive guide to big-tech coding, system-design and ML interviews: patterns drawn as live traces, system design from estimates to LLM serving, ML coding from scratch, a code toolbox, interviews in the AI era, a company casebook with Apple, NVIDIA, OpenAI and Anthropic, and model-optimization interviews."
---

<div class="home-hero">
<div class="hh-text">
<div class="hh-kicker"><b>Code</b> · the interview guide · edition of {{ site.edition }}</div>
<h1 class="hh-title">Crack the <span class="hl">big-tech interview</span><br><span class="thin">coding patterns · system design · ML coding · the AI era</span></h1>
<p class="hh-dek">The problems change; the patterns do not. Every pattern here is drawn as a live trace you can step through, every system-design building block has a lab, every code block was run and its output printed, and the AI-era chapters show what is changing in how these skills are tested, and why they still matter.</p>
<div class="hh-cta"><a class="primary" href="{{ '/big_picture.html' | relative_url }}">See the Big Picture</a><a href="{{ '/00_the_interview_map.html' | relative_url }}">Interview map</a><a href="{{ '/atlas.html' | relative_url }}">Pattern Atlas</a><a href="{{ '/problems.html' | relative_url }}">Problem Bank</a><a href="{{ '/plans.html' | relative_url }}">Study plans</a></div>
<div class="hh-stats"><div class="hh-stat"><b>48</b><span>chapters + 11 toolbox</span></div><div class="hh-stat"><b>{{ site.data.patterns | size }}</b><span>patterns</span></div><div class="hh-stat"><b>{{ site.data.problems | size }}</b><span>ranked problems</span></div><div class="hh-stat"><b>54</b><span>live traces</span></div><div class="hh-stat"><b>{{ site.data.labs | size }}</b><span>labs</span></div></div>
</div>
<div class="hero-trace"><div class="trace" data-trace="knapsack"></div></div>
</div>

<section class="hs"><div class="hs-head"><h2 id="the-parts">Nine parts</h2><p>tiles fill in as you read</p></div>
<div class="partmap">
<a class="pm" data-k="0" href="{{ '/00_the_interview_map.html' | relative_url }}" data-first="/00_the_interview_map" data-last="/01_the_problem_solving_loop"><span class="pm-n">0</span><b>Orientation</b><span class="pm-d">What a big-tech loop contains, how it is scored, and the loop for solving any problem out loud.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="1" href="{{ '/02_python_for_interviews.html' | relative_url }}" data-first="/02_python_for_interviews" data-last="/21_range_queries"><span class="pm-n">I</span><b>Coding Patterns</b><span class="pm-d">Two pointers, sliding window, bisection, heaps, graphs, backtracking, DP and knapsack, greedy, tries, bits, range queries.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="2" href="{{ '/22_design_a_data_structure.html' | relative_url }}" data-first="/22_design_a_data_structure" data-last="/24_concurrency"><span class="pm-n">II</span><b>Design in Code</b><span class="pm-d">LRU and friends, object-oriented design, and the concurrency questions that come up in practical rounds.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="3" href="{{ '/25_system_design_framework.html' | relative_url }}" data-first="/25_system_design_framework" data-last="/33_llm_system_design"><span class="pm-n">III</span><b>System Design</b><span class="pm-d">A framework, estimates, caching, sharding, queues, reliability, the classic designs, ML systems and LLM serving.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="4" href="{{ '/34_classic_ml_from_scratch.html' | relative_url }}" data-first="/34_classic_ml_from_scratch" data-last="/38_numerical_and_performance"><span class="pm-n">IV</span><b>ML Coding</b><span class="pm-d">Classic ML, backprop, transformers, vision and numerics from scratch in NumPy, with gradient checks.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="5" href="{{ '/toolbox/numpy.html' | relative_url }}" data-first="/toolbox/numpy" data-last="/toolbox/tensorrt"><span class="pm-n">V</span><b>The Toolbox</b><span class="pm-d">Go-to snippets for NumPy, OpenCV, Matplotlib, tqdm, TorchVision, TorchAO, TorchMetrics, W&amp;B, MLflow, Ultralytics and TensorRT.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="6" href="{{ '/39_interviews_in_the_ai_era.html' | relative_url }}" data-first="/39_interviews_in_the_ai_era" data-last="/40_ai_era_drills"><span class="pm-n">VI</span><b>What's Coming Next</b><span class="pm-d">AI-assisted rounds, in-person rounds, what each measures, and drills for review, debugging and progressive problems.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="7" href="{{ '/41_big_tech_question_bank.html' | relative_url }}" data-first="/41_big_tech_question_bank" data-last="/44_behavioral_and_deep_dives"><span class="pm-n">VII</span><b>Company Casebook</b><span class="pm-d">Reported questions across big tech, spotlights on Apple, NVIDIA, OpenAI and Anthropic, and the behavioral round.</span><span class="pm-glyph"></span></a>
<a class="pm" data-k="8" href="{{ '/45_model_optimization_concepts.html' | relative_url }}" data-first="/45_model_optimization_concepts" data-last="/47_model_optimization_design"><span class="pm-n">VIII</span><b>Model Optimization</b><span class="pm-d">The concept round, the coding drills (quantization, GPTQ, 2:4, SmoothQuant) and system design for cheaper, faster models.</span><span class="pm-glyph"></span></a>
</div>
</section>

<section class="hs"><div class="hs-head"><h2 id="ways-in">Ways in</h2><p>pick the one that matches your deadline</p></div>
<div class="ways">
<a class="way" href="{{ '/plans.html' | relative_url }}"><span class="wk">Two weeks out</span><b>Follow a study plan</b><span>Two-week, six-week and twelve-week plans, plus tracks for ML engineers, AI-lab roles and optimization roles.</span><span class="wgo">Study plans →</span></a>
<a class="way" href="{{ '/atlas.html' | relative_url }}"><span class="wk">Stuck on a problem</span><b>Match the cues</b><span>Type what the problem says ("sorted", "subarray", "k largest") and the Atlas names the pattern and its chapter.</span><span class="wgo">Pattern Atlas →</span></a>
<a class="way" href="{{ '/problems.html' | relative_url }}"><span class="wk">Practising</span><b>Work the ladders</b><span>{{ site.data.problems | size }} problems ranked easy to hard by pattern, with company tags from public reports. Ticks are saved in your browser.</span><span class="wgo">Problem Bank →</span></a>
<a class="way" href="{{ '/labs.html' | relative_url }}"><span class="wk">Building intuition</span><b>Play with the labs</b><span>Estimate QPS, move keys on a hash ring, size a KV cache, find the roofline, quantize a tensor, review generated code.</span><span class="wgo">Lab Bench →</span></a>
</div>
</section>

<section class="hs"><div class="hs-head"><h2 id="contents">Contents</h2><p>every chapter, in reading order</p></div>
<div class="curr">
{%- assign open = false -%}
{%- for item in site.navigation -%}
{%- if item.url == "" -%}
{%- if open %}</ol></div>{% endif -%}
{%- assign open = true %}
<div class="cpart" data-k="{{ item.k }}"><div class="cpart-h"><span>{{ item.title }}</span></div><ol>
{%- elsif item.url != "/" -%}
{%- assign path = item.url | remove_first: "/" | append: ".md" -%}{%- assign pg = site.pages | where: "path", path | first %}
<li><a href="{{ item.url | append: '.html' | relative_url }}"><span class="cn">{{ item.n }}</span><span>{{ item.title }}</span><span class="cd">{{ pg.description | default: "" | truncatewords: 16 }}</span></a></li>
{%- endif -%}
{%- endfor %}
</ol></div>
</div>
</section>

<section class="hs"><div class="hs-head"><h2 id="about">About this guide</h2><p>how it is built</p></div>

<div markdown="1">

Every pattern chapter follows the same shape: the cues that point to the pattern, a template, a trace you can step through with your own input, worked problems with runnable code, the pitfalls interviewers probe, and a ladder of problems from easy to hard. Code blocks with printed output were executed when the site was built (`tools/run_snippets.py`), and the labs run the same arithmetic as the chapters (`tools/test_labs.js`).

Where a topic already has a deep chapter in a companion guide (Programming, Software Engineering, Design Patterns, Language Modelling, Training, Quantization, Model Optimization, NVIDIA and others), the chapter links to it in its "Already elaborated in the companion guides" panel rather than repeating it. Company information comes from public sources and candidate reports, dated and cited; it is indicative, not a leak. Every source is listed on the [Sources & Further Reading](sources.md) page.

</div>

</section>
