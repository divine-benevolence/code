---
title: "Problem Bank"
description: "Every problem from the chapter ladders in one tracker: filter by pattern, difficulty, company or what you have left, tick problems as you solve them, and watch the progress bar fill. Company tags come from public candidate reports."
wide: true
---

# Problem Bank

> **The one-sentence version:** {{ site.data.problems | size }} LeetCode problems, each tagged with the pattern that solves it, ordered so that every pattern has an easy way in and a hard way out; tick them as you go, and the same ticks appear in every chapter's ladder.

<div class="callout caveat" markdown="1">
**About the company tags.** A tag means the problem, or a close variant, appears in public candidate reports (Glassdoor, interviewing.io, Exponent, LeetCode Discuss) for that company. Tags are indicative, not a leak or a guarantee, and are added for Apple, NVIDIA, OpenAI and Anthropic only where a cited report supports them. Those four companies are reported to favour practical and domain questions over this style of problem; see [chapter 42](42_apple_and_nvidia.md) and [chapter 43](43_openai_and_anthropic.md).
</div>

<div class="pb-tools">
<input type="search" id="pbQ" placeholder="Search titles, patterns, cues…" aria-label="Search problems">
<select id="pbPat" aria-label="Pattern"><option value="">All patterns</option>{% for p in site.data.patterns %}{% assign c = site.data.problems | where: "pat", p.id | size %}{% if c > 0 %}<option value="{{ p.id }}">{{ p.n }} ({{ c }})</option>{% endif %}{% endfor %}</select>
<select id="pbDiff" aria-label="Difficulty"><option value="">Any level</option><option value="e">Easy</option><option value="m">Medium</option><option value="h">Hard</option></select>
<select id="pbCo" aria-label="Company"><option value="">Any company</option><option value="google">Google</option><option value="meta">Meta</option><option value="amazon">Amazon</option><option value="microsoft">Microsoft</option><option value="apple">Apple</option><option value="nvidia">NVIDIA</option></select>
<select id="pbShow" aria-label="Show"><option value="">Solved and unsolved</option><option value="todo">Still to do</option><option value="done">Solved</option></select>
<span class="pb-count" id="pbCount"></span>
</div>
<div class="pb-bar"><i id="pbBar"></i></div>

<table class="pb-table" id="pbTable">
<thead><tr><th class="ck" title="Solved">✓</th><th>#</th><th>Problem</th><th>Level</th><th>Pattern · chapter</th><th>Seen in reports at</th></tr></thead>
<tbody>
{%- for r in site.data.problems -%}{%- assign pat = site.data.patterns | where: "id", r.pat | first %}
<tr data-id="lc{{ r.n }}" data-pat="{{ r.pat }}" data-d="{{ r.d }}" data-co="{{ r.co | join: ' ' }}" data-q="{{ pat.cues | join: ' ' | escape }}"><td class="ck"><input type="checkbox" aria-label="Mark {{ r.t | escape }} solved"></td><td class="num">{{ r.n }}</td><td><a href="https://leetcode.com/problems/{{ r.s }}/" rel="noopener">{{ r.t }}</a></td><td><span class="d {{ r.d }}">{{ r.d | upcase }}</span></td><td><a href="{{ '/' | append: pat.ch | append: '.html' | relative_url }}">{{ pat.n }}</a></td><td class="co">{{ r.co | join: " · " }}</td></tr>
{%- endfor %}
</tbody>
</table>

Ticks are stored in this browser only (local storage), never sent anywhere. To move them to another browser, solve a problem there too; there is no account.
