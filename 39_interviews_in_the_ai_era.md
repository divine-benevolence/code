---
title: "Interviews in the AI Era"
description: "What has publicly changed in technical hiring since coding assistants became everyday tools, with dates and sources: Canva's AI-assisted coding round, Meta's pilot, Shopify's bring-your-own-tools pairing, Google's return to in-person rounds, Anthropic's candidate AI guidance; what each new format measures, which skills keep their value, and how to prepare for both kinds of round."
related:
  - { id: agents-career, why: "The Agents guide's career chapter: roles, portfolios and interviews for agent engineering." }
  - { id: swe-review, why: "Code review and collaboration, the skill AI-assisted rounds lean on." }
  - { id: swe-debug, why: "Systematic debugging, which the new formats test directly." }
  - { id: prog-play, why: "A problem-solving playbook that does not depend on remembering the problem." }
---

# Interviews in the AI Era

> **The one-sentence version:** some companies now let candidates use an AI assistant in a coding round and judge how they use it, others have added in-person rounds so that no assistant can help, and both changes move the weight from producing code from memory toward framing a problem, checking code, debugging it and explaining trade-offs; the patterns in this guide are what let you do those things quickly.

<div class="callout caveat" markdown="1">
**How to read this chapter.** It reports what companies have said publicly, and what candidates have reported, with dates. Hiring processes change often and differ by team and level. Treat everything here as a dated snapshot (last checked December 2026), and confirm the current format with your recruiter. Where a claim comes only from candidate reports or prep companies, the text says so.
</div>

## What changed, and when

<figure class="plate" data-plate="aiShift"><div class="fig"></div><figcaption><b>What is losing signal, and what replaces it.</b> Assistants make some old signals cheap (recall of a known puzzle, syntax, a take-home done alone). Interviews compensate by watching reasoning, verification and debugging, and by moving some rounds back into a room.</figcaption></figure>

| When | Who | What was announced or reported | Source type |
|---|---|---|---|
| Feb and May 2025 | Anthropic | Job postings asked applicants not to use AI assistants in applications | News reports (Fortune) |
| 11 June 2025 | Canva | "Yes, You Can Use AI in Our Interviews. In fact, we insist": an **AI-Assisted Coding** round replaces the computer-science fundamentals screen for backend, frontend and ML engineers | Official engineering blog |
| June 2025 | Google | Sundar Pichai, on the Lex Fridman podcast, says Google will add at least one in-person round, "just to make sure the fundamentals are there" | Interview, reported by Axios (12 Aug 2025) |
| 10 July 2025 | Anthropic | Candidate guidance updated: use Claude to prepare and research; no AI in live interviews or take-homes **unless told otherwise**; Anthropic also says how it uses Claude in hiring | Official page |
| July 2025 | Meta | Internal plan to let some coding candidates use an AI assistant, first reported from internal communications | News report (404 Media) |
| Oct 2025 onward | Meta | Pilot of an **AI-enabled coding** round: about 60 minutes in a CoderPad-like editor with an AI chat panel, replacing one of two onsite coding rounds, by invitation | Candidate reports and prep companies |
| 2025–2026 | Shopify | "Bring your own everything": candidates pair-program in their own editor with their own AI tools; looking up a ready-made solution to the exercise is not allowed | Candidate reports and prep companies |
| Aug 2025 | McKinsey, Deloitte UK and others | Reintroduce at least one in-person meeting or interview | News reports |

Two directions run in parallel. **AI-in-the-room** formats (Canva, Meta's pilot, Shopify) assume you will use an assistant at work and test whether you use it well. **AI-out-of-the-room** formats (Google's in-person round, Anthropic's live and take-home rules) protect the fundamentals signal because remote rounds became easy to game. A single loop can contain both.

## What the AI-in-the-room rounds measure

The public write-ups agree on the point. Canva's follow-up post, "AI Interview Success", says strong engineering fundamentals *amplified* by the tools are what they look for, not prompt tricks. Candidate reports from Meta's pilot and Shopify's pairing rounds describe interviewers watching:

- **Framing.** Do you clarify requirements and decide the approach before asking the assistant for code?
- **Decomposition.** Do you give the assistant small, checkable tasks ("write the parser for this format") or one huge one ("solve the problem")?
- **Verification.** Do you read the generated code, run it, write tests for edge cases and catch what is wrong?
- **Debugging.** When something fails, do you reproduce it, narrow it down and fix the cause, or keep re-prompting?
- **Ownership.** Can you explain every line you keep, and the complexity of the whole?

The questions themselves also change. Single-function puzzles that an assistant solves in one shot are replaced by **multi-part problems** that grow in stages (build a store, then add expiry, then persistence, then concurrency), **existing codebases** to extend or debug, and **code review** of a plausible but flawed solution. [Chapter 40](40_ai_era_drills.md) has drills for each.

<div class="callout ai" markdown="1">
**A useful mental model.** Treat the assistant as a fast junior colleague who never says "I'm not sure". You remain responsible for the design, for what gets merged and for noticing when it is confidently wrong. Interviewers are checking whether you would be a safe person to give that colleague to.
</div>

## Why the fundamentals still pay

It is tempting to conclude that patterns no longer matter. The evidence points the other way, for four reasons.

1. **Many rounds still ban assistants.** In-person rounds, live screens at companies with no-AI rules, and most take-homes where AI is not explicitly allowed test you alone.
2. **You cannot review what you cannot recognise.** Spotting that generated code is O(n²) where a monotonic stack gives O(n), or that a binary search loops forever on two elements, *is* pattern knowledge.
3. **Decomposition is pattern knowledge.** "This is a top-k over a stream, so a heap of size k" turns one vague prompt into a precise one.
4. **System design was never about typing.** Capacity estimates, failure modes, consistency choices and cost are judgment, and judgment is what the design round measures.

## Preparing for both kinds of round

| Skill | Without AI | With AI |
|---|---|---|
| Recognise the pattern | Name it from the cues within a few minutes ([Atlas](atlas.md)) | Use it to write precise prompts and to judge the output |
| Write correct code | Templates from Part I, typed fluently | Generate, then read every line; keep what you can explain |
| Test | A small example and the edge cases, traced by hand | Ask for tests, then add the ones the assistant missed (empty input, duplicates, overflow, concurrency) |
| Debug | Print, trace, reason about invariants | Reproduce first; bisect; never accept a fix you cannot explain |
| Communicate | Think aloud throughout | Narrate why you accept, reject or edit each suggestion |
| Design | Framework of [chapter 25](25_system_design_framework.md) | Same, and assistants can be asked to draft estimates you then check |

<div class="callout tip" markdown="1">
**Practise in the format.** For AI-allowed rounds, practise with the tool you will use, on multi-part problems, under a timer, out loud. Configure the editor before the day if it is "bring your own". For no-AI rounds, practise with every assistant switched off, including editor autocompletion, because the habit of waiting for a suggestion costs minutes.
</div>

<div class="callout pitfall" markdown="1">
**Do not use AI where it is not allowed.** Companies say plainly that using assistants in rounds where they are not permitted is grounds for rejection, and several report detecting it. Ask the recruiter what is allowed in each round, and follow the answer.
</div>

## What might come next

These are extrapolations from the formats above, not announcements:

- **More multi-stage problems** whose later parts change requirements, so the signal comes from how a design adapts.
- **Repository-sized tasks:** fix a failing test in an unfamiliar codebase, add a feature, review a pull request.
- **Agent-building rounds** for AI roles: build a small tool-using loop, then evaluate it and make it robust ([Agents guide](https://divine-benevolence.github.io/agents/)).
- **More weight on design and judgment** relative to raw coding, and more in-person time for the rounds that need to measure the candidate alone.

## Key Takeaways

- Two trends coexist: AI-assisted rounds that judge how you use the assistant, and in-person or no-AI rounds that protect the fundamentals signal.
- AI-assisted rounds reward framing, decomposition, verification, debugging and ownership, not typing speed.
- Pattern knowledge is what lets you review and steer generated code, so it keeps its value.
- Ask which rounds allow AI, practise both ways, and never use an assistant where it is not allowed.

## Check Yourself

<details class="check" markdown="1"><summary>An AI assistant gives you a correct-looking solution in the first minute of a round. What should you do next?</summary>

Read it line by line, state its complexity, run it on a small example, then on edge cases (empty input, duplicates, extremes). Explain what it does and why you keep each part. Then look for what the interviewer will ask next, such as scale, a changed requirement or concurrency, and say how the design would change.
</details>

<details class="check" markdown="1"><summary>Why might a company both allow AI in one round and add an in-person round elsewhere in the same loop?</summary>

They measure different things. The AI-assisted round measures how you work with the tools you will use on the job. The in-person or no-AI round measures what you can do alone, which remote rounds can no longer guarantee. A loop that wants both signals needs both formats.
</details>

## References

| Source | What it covers |
|---|---|
| [Simon Newton, "Yes, You Can Use AI in Our Interviews. In fact, we insist", Canva Engineering, 11 June 2025](https://www.canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews/) | Canva's AI-Assisted Coding round |
| [Karl Hörnlund, "AI Interview Success", Canva Engineering](https://www.canva.dev/blog/engineering/ai-interview-success/) | What Canva's interviewers look for |
| [Anthropic, "How to collaborate with Claude during our hiring process" (updated 10 July 2025)](https://www.anthropic.com/candidate-ai-guidance) | Anthropic's candidate AI guidance |
| [Fortune, 4 Feb 2025](https://fortune.com/2025/02/04/anthropic-tells-job-candidates-dont-use-ai-employer-trend/) and [21 July 2025](https://fortune.com/2025/07/21/billion-dollar-giant-anthropic-ai-ban-hiring-policy-change-job-seekers-interview-process/) | Anthropic's earlier no-AI wording and the later change |
| [404 Media, "Meta Is Going to Let Job Candidates Use AI During Coding Tests"](https://www.404media.co/meta-is-going-to-let-job-candidates-use-ai-during-coding-tests/) | First report of Meta's plan |
| [interviewing.io, "How to use AI in Meta's AI-assisted coding interview"](https://interviewing.io/blog/how-to-use-ai-in-meta-s-ai-assisted-coding-interview-with-real-prompts-and-examples) | Candidate-reported format of Meta's pilot |
| [Hello Interview, "Shopify AI-enabled coding"](https://www.hellointerview.com/blog/shopify-ai-enabled-coding) | Candidate-reported format of Shopify's rounds |
| [Axios, 12 Aug 2025, "In-person job interviews return"](https://www.axios.com/2025/08/12/in-person-job-interview-artificial-intelligence) | Google's added in-person round; McKinsey and others |
| [The Register, 11 June 2025](https://www.theregister.com/2025/06/11/canva_coding_assistant_job_interviews/) | Coverage of Canva's change |

**Next:** [Drills: AI-Assisted, Debugging & Review Rounds →](40_ai_era_drills.md)
