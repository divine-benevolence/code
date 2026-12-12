---
title: "Behavioral & Project Deep-Dives"
description: "The rounds that decide level and often the offer: STAR answers with a reflection, a story bank that covers the themes every company asks about, Amazon's Leadership Principles, the ML project deep-dive (problem, data, baseline, metric, failure, impact), the signals that separate levels, and questions worth asking the interviewer."
related:
  - { id: agents-career, why: "Career guidance for AI and agent engineering roles." }
  - { id: swe-review, why: "Collaboration and review, the raw material of many stories." }
  - { id: mo-eval, why: "Measuring compressed models honestly, the kind of rigour deep-dives probe." }
---

# Behavioral & Project Deep-Dives

> **The one-sentence version:** a behavioral answer is evidence, not a description of your character, so tell a specific story in which **you** made decisions under real constraints, give the numbers, and say what you learned; a deep-dive is the same thing at the depth of one project, where the interviewer keeps asking "why?" until they reach the limit of what you understood.

**Reach for it when the interviewer says:**

<ul class="cues">
<li>tell me about a time…</li>
<li>walk me through a project you are proud of</li>
<li>what was the hardest bug / conflict / decision?</li>
<li>why this company? why this team?</li>
<li>what would you do differently?</li>
</ul>

## STAR, with the time in the right place

<figure class="plate" data-plate="star"><div class="fig"></div><figcaption><b>Where the two minutes go.</b> Context and goal are quick; most of the answer is what you did and why, then the measured result, then the lesson. The commonest failure is spending a minute on the situation and twenty seconds on the action.</figcaption></figure>

<div class="template" markdown="1"><div class="t-h">An answer in five beats</div>

1. **Situation (one or two sentences).** Team, system, scale, why it mattered.
2. **Task.** What you were responsible for, and the constraint (deadline, ambiguity, a conflict).
3. **Action (most of the answer).** What *you* did, the options you considered, why you chose one, and who you had to bring along. Say "I", not "we", for your part.
4. **Result.** Numbers: latency, accuracy, cost, incidents, time saved, adoption. If it failed, say so plainly.
5. **Reflection.** What you learned, or what you would do differently. This is where seniority shows.
</div>

<div class="callout pitfall" markdown="1">
**Hypothetical answers score poorly.** "I would talk to the stakeholders…" describes a policy, not evidence. If you do not have a story for a question, say so and offer the closest real one.
</div>

## Build a story bank

Prepare eight to ten stories, each told well, and map them to the themes companies ask about. One strong story can serve several themes from different angles.

| Theme | What they want to see | Typical prompt |
|---|---|---|
| Impact and ownership | You drove something important to completion | "Your most impactful project" |
| Technical depth | You understood the system well enough to make hard calls | "The hardest bug you fixed" |
| Ambiguity | You made progress with unclear requirements | "A time the goal was unclear" |
| Conflict | You disagreed productively and resolved it | "A disagreement with a colleague or manager" |
| Failure | You own mistakes and learn from them | "A project that failed" |
| Influence | You changed a decision without authority | "Convincing a team to change course" |
| Prioritisation | You cut scope well under pressure | "Too much to do, too little time" |
| Speed vs quality | You know when to ship and when to hold | "A time you shipped something imperfect" |
| Mentoring | You made others better | "Helping a teammate grow" |
| Judgment and responsibility | You raised a concern about risk, safety or ethics | "A time you pushed back on a launch" |

<div class="callout tip" markdown="1">
**Write each story down once,** in the five beats, with its numbers. Then practise telling it in two minutes, and practise the five follow-ups an interviewer is likely to ask ("What would you do differently?", "What did your manager think?", "How did you measure that?"). Spoken fluency comes from rehearsal, not from the notes.
</div>

## Amazon's Leadership Principles

Amazon evaluates every interview against its Leadership Principles, and a Bar Raiser from outside the hiring team checks the bar. The published list includes Customer Obsession, Ownership, Invent and Simplify, Are Right A Lot, Learn and Be Curious, Hire and Develop the Best, Insist on the Highest Standards, Think Big, Bias for Action, Frugality, Earn Trust, Dive Deep, Have Backbone; Disagree and Commit, and Deliver Results, with later additions about being Earth's best employer and the responsibilities of scale. Prepare at least one story for each, two for the ones your role leans on (Dive Deep and Deliver Results for most engineers), and expect follow-ups that drill into data and specifics.

## The project deep-dive

Research and senior ML loops often devote a full round to one project. The interviewer chooses where to dig, so you need depth everywhere, not a polished summary.

| Layer | Questions to be ready for |
|---|---|
| Problem | Why did it matter? Who used the result? What was the success metric, and who chose it? |
| Data | Where did it come from? How was it labelled? What was wrong with it, and how did you find out? Leakage? |
| Baseline | What was the simplest thing that could work, and how good was it? |
| Approach | Why this model or method and not two alternatives? What did you try that failed? |
| Evaluation | Offline metric, its variance, slices where it was worse, online results, guardrail metrics |
| Systems | Latency, memory, cost, serving path, monitoring, rollback |
| Impact | Measured effect; what changed because of it |
| Retrospective | What you would change now; what you learned that transferred |

<div class="callout ai" markdown="1">
**For model-optimization work** (the focus of [Part VIII](45_model_optimization_concepts.md)), expect: how accuracy was measured after compression and on which slices it dropped, how calibration data was chosen, what the speed-up was on the real target hardware and batch size, which layers were kept at higher precision and why, and what happened when the model or the hardware changed.
</div>

## What separates levels

The same story can be told at different levels. Interviewers listen for scope and for how you handled uncertainty and people.

| Signal | Mid-level | Senior | Staff and above |
|---|---|---|---|
| Scope | A feature or component | A system or a team's roadmap | Several teams, or a direction for an organisation |
| Ambiguity | Given a defined problem | Turned a vague goal into a plan | Found the problem nobody had named |
| Influence | Convinced their team | Aligned neighbouring teams | Changed what the organisation does |
| Technical judgment | Chose well among known options | Made trade-offs with incomplete data | Set technical standards others follow |
| Failure handling | Fixed it | Prevented a class of failures | Changed the process that produced them |

## Questions to ask them

Good questions show what you care about and give you information you need. A few that work in most loops:

- "What does success look like for this role after six months?"
- "What is the hardest technical problem the team is working on right now?"
- "How does the team decide what to work on, and who decides?"
- "What happened the last time a launch went badly?"
- For AI labs: "How does safety or evaluation work interact with the team's day-to-day decisions?"

## Key Takeaways

- Tell specific stories with your own actions, numbers and a reflection; avoid hypotheticals.
- Keep a bank of eight to ten stories mapped to common themes; rehearse aloud with follow-ups.
- For Amazon, cover every Leadership Principle; expect deep follow-ups on data.
- Prepare one project for a full-hour deep-dive at every layer, from data to deployment.
- Level shows in scope, ambiguity, influence and how you handle failure.

## Check Yourself

<details class="check" markdown="1"><summary>An interviewer asks about a conflict, and your best story ended with the other person's approach winning. Is it a bad story?</summary>

Not at all, if you can show how you disagreed (with data, respectfully, in the right forum), why the decision went the other way, and how you then committed to it and helped it succeed. "Disagree and commit" handled well is strong evidence of maturity; a story where you were simply right is often weaker.
</details>

<details class="check" markdown="1"><summary>Why should the Action part take most of a behavioral answer?</summary>

It is the only part that is evidence about you. The situation and result describe the circumstances and the outcome, which depend on many people; the actions and the reasons for them show how you think and work, which is what the interviewer is assessing.
</details>

## References

| Source | What it covers |
|---|---|
| [Amazon, Leadership Principles](https://www.amazon.jobs/content/en/our-workplace/leadership-principles) | The published list of principles |
| [About Amazon, "Exploring Amazon's unique interview process"](https://www.aboutamazon.com/news/workplace/how-amazon-hires) | Bar Raisers and behavioral interviewing at Amazon |
| [Meta Careers, "Preparing for your software engineering interview at Meta", 2022](https://www.metacareers.com/blog/preparing-for-your-software-engineering-interview-at-meta/) | Meta's description of its behavioral round |
| [OpenAI, Interview guide](https://openai.com/interview-guide/) | What OpenAI says it looks for |
| [Anthropic, candidate AI guidance](https://www.anthropic.com/candidate-ai-guidance) | Writing application answers yourself |
| Gayle Laakmann McDowell, *Cracking the Coding Interview*, 6th ed., CareerCup, 2015 | Behavioral preparation grids |
| Tanya Reilly, *The Staff Engineer's Path*, O'Reilly, 2022 | What staff-level scope and influence look like |

**Next:** [Model Optimization: The Concept Round →](45_model_optimization_concepts.md)
