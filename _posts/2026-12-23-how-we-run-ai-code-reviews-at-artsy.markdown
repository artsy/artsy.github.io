---
layout: epic
title: "How We Run AI Code Reviews at Artsy, and How We Keep Improving Them"
date: 2026-12-23
author: mounir
categories: [ai, code-review, tooling, engineering]
---

> **Author’s note:** This article reflects my own experiences and opinions. AI helped me edit and organize the writing.

<!-- -->

> This article is written so you can hand it to your own coding agent as a starting point for improving your AI reviews. Every change links to the pull request with the details.

## Where we started

Almost a year ago, a teammate [added an AI review](https://github.com/artsy/duchamp/pull/47) to [Duchamp](https://github.com/artsy/duchamp), our public repo of shared GitHub workflows. It was a GitHub Action with a prompt asking Claude to review the pull request like a senior engineer. Each repo could add its own context, focus areas and paths to ignore in a small config file, today called `.agent-review.yml`. That was it. As simple as that.

It was better than nothing. But we quickly realized it needed some tuning. It was pretty chatty, and dialing down the false positives was time consuming. Sometimes it reviewed pull requests that were still in progress, and some reviews took more than six minutes. It also struggled in repos where a lot of context is involved, like some of our private repositories with a lot of SQL queries and business knowledge.

In this article, I’d like to go through how we got it to a state where it’s actually usable, and where we now rely on it in our reviews. I’ll cover how we change the reviewer without breaking it for everyone, how we know if a change actually helped, and how we adjust.

<!-- more -->

## Changing it for everyone didn’t work

At first, we made improvements that seemed logical. The most obvious one was to use a newer, more powerful model. So I [moved reviews to Opus 5](https://github.com/artsy/duchamp/pull/108).

We quickly found out that was a mistake. Reviews got chattier, with more findings that didn’t hold up and more comments outside the scope of the pull request. Some teammates said the reviews were tiring to read, and that they drowned out human comments.

I tried to fix it with [a second pass](https://github.com/artsy/duchamp/pull/110) that filtered the first one. It reported the same feedback, in different words. A week later, [we reverted both](https://github.com/artsy/duchamp/pull/112). An earlier attempt at [a shorter prompt](https://github.com/artsy/duchamp/pull/104) had gone the same way.

The problem wasn’t one specific change. We had one prompt for every pull request in every repo, so every mistake hit everyone at the same time. And honestly, we were judging each change by feel. Those lessons made it clear that we needed to be careful and mindful about how we experiment. So we decided to slow down and roll out every change as an experiment.

## Every change starts as an experiment

Each experiment has its own folder in Duchamp, with a `participants.yml` that says who gets it:

```yaml
# merge-risk-experiment/participants.yml
everyone: false   # true rolls it out to every pull request
participants:     # people who opted in
  - MounirDhahri
repos:            # or whole repos
  - artsy/eigen
```

Anyone can also try an experiment on a single pull request by adding its label. When the reviewer runs, it checks each experiment and adds its section to the shared prompt:

```ts
function inExperiment(experiment, pr) {
  const config = readParticipants(experiment)
  if (config.everyone) return true
  if (pr.labels.includes(experiment.label)) return true
  if (config.repos.includes(pr.repo)) return true
  return config.participants.includes(pr.author)
}

const prompt = [
  sharedPrompt,
  repoConfig, // context and focus areas from .agent-review.yml
  ...experiments.filter((e) => inExperiment(e, pr)).map((e) => e.section),
].join("\n\n")
```

Experiments are independant, so a pull request can be in any mix of them. Rolling one out is a one-line change to `everyone: true`, and rolling it back is the same line.

To keep every experiment clear, we added an [experiments page](https://github.com/artsy/duchamp/blob/main/review/experiments.md) that lists all of them and shows where each one stands: active, adopted or dismissed, and why. Updating it is part of the steps for adding or ending an experiment, so it stays up to date.

## How it works today

Here is roughly what happens on every pull request today:

![How an AI review runs: a pull request is checked for experiments, the prompt is built, a lighter or stronger model is picked, and the reviewer agent posts comments and sends numbers to Datadog](/images/2026-12-23-how-we-run-ai-code-reviews-at-artsy/ai-review-flow.png)

## Staying model agnostic

Competition between models is fierce right now, and they keep overtaking each other. We want to use the best one for reviews, but also the one that gives us the best quality for the price, and that can change every few months. So [every review now goes through LiteLLM](https://github.com/artsy/duchamp/pull/192), Artsy’s gateway to different model providers. Repos pass one key, and trying another model is a config change instead of a new integration.

We used that to put other models side by side with Claude, from the same prompt. [Codex](https://github.com/artsy/duchamp/pull/154) was the first, and we [dropped it](https://github.com/artsy/duchamp/pull/194) because Claude’s reviews were better. [Gemini](https://github.com/artsy/duchamp/pull/189) came next, through the gateway. We’ve stopped that experiment already, because running Gemini Neon headless turned out to be pretty expensive, especialy when you pay API prices instead of using an enterprise subscription. And it didn’t catch anything Opus wasn’t already catching.

## Making it faster and cheaper

A slow review gets ignored, the same as a noisy one. When Cloudflare wrote about [how they made their AI reviewer cheaper and faster](https://blog.cloudflare.com/obsessive-inference-optimization/), we decided to borrow their ideas instead of reinventing them:

- **Measure first.** Each review now shows [what it cost, how long it took and how many turns it used](https://github.com/artsy/duchamp/pull/133), including calls to tools it isn’t allowed to use, which are wasted turns.
- **Give it what it needs upfront.** The diff and the repo’s guidelines [go straight into the prompt](https://github.com/artsy/duchamp/pull/134), so the reviewer doesn’t spend its first turns fetching them.
- **Re-review only what changed.** After the first review, a new push [only gets the changes since then](https://github.com/artsy/duchamp/pull/135).
- **Pick the model by risk.** Small changes away from sensitive code [go to a lighter model](https://github.com/artsy/duchamp/pull/145).

In our early numbers, a review took about half the time. Faster reviews also moved the bottleneck: our test suites became the slowest part of every pull request, so we sped those up next. That one turned out to be a fun story of its own, so it’s getting its own post soon.

## Tracking it

An experiment is only useful if you can tell if it actually worked. We track two kinds of signal: explicit, in numbers, and implicit, in feedback from people.

**Explicit: numbers.** Every review sends [its cost, time, turns and comment count to Datadog](https://github.com/artsy/duchamp/pull/141), tagged with the experiments it was in, so we can compare the two groups. A [small script](https://github.com/artsy/duchamp/pull/136) compares reviews before and after a change.

But cost and speed don’t tell you if a comment was actually useful. So when a pull request merges, two agents look back at it:

- One [checks every AI comment](https://github.com/artsy/duchamp/pull/168): did the code change the way the comment asked? It also reads the replies and the 👍 or 👎 on it.
- The other [looks at what human reviewers said](https://github.com/artsy/duchamp/pull/169) that the AI didn’t, grouped by kind: bug, security, design, convention and so on.

Only the numbers reach Datadog. The text stays in the repo’s own logs.

**Implicit: feedback from people.** Engineers tell us what they think in their replies to review comments, their 👍 and 👎, and in Slack threads. That’s where we first hear that a review is too noisy, or that it missed something. But eventualy, the team started to rely on these reviews, and I would say enjoy them.

> **By the way:** people rarely stop to react. Only a handful of AI comments ever get a 👍 or 👎, and most get no reply at all. That’s why the two agents above don’t wait for anyone: when a pull request is merged, they have another go at it, read what happened to each comment in the code, and send that signal themselves.

To be honest, we started measuring if comments were useful pretty late. Some of the decisions in this article were made on cost, speed and gut feeling alone.

## Acting on the signal

Here is what we changed based on that signal.

**Too noisy.** When we counted, most inline comments were nits or questions. Now [nits go to the summary, and questions go inline only when the answer decides whether it’s safe to merge](https://github.com/artsy/duchamp/pull/144). For everything else, we added a simple matrix, and we keep tweaking it: the reviewer rates how likely a problem is and how bad it would be, from 1 to 5 each, and only findings that score high enough stay inline. The rest go to the summary. Summaries [got shorter too](https://github.com/artsy/duchamp/pull/156).

**Confident but wrong.** The [first experiment](https://github.com/artsy/duchamp/pull/116) was a new prompt built around one rule: verify before you claim. A comment that is confident but wrong is worse than a missed issue, because people start skimming the reviews. If the reviewer can’t point to the code that proves a problem, it asks a question instead. Every comment also starts with a severity, so it’s obvious what has to be fixed before merging and what can be ignored. It ran on a few people for two months before it [became the default](https://github.com/artsy/duchamp/pull/132).

**Repeating itself.** The reviewer kept bringing up findings the author already answered. Re-reviews now [read the replies](https://github.com/artsy/duchamp/pull/167) and drop a finding when the reply holds up against the code.

**Missing things.** An animation got past the review and was slow on Android. Most of what’s online about it was written for React Native’s old architechture, so the model didn’t know better. Mobile repos now get [React Native best practices](https://github.com/artsy/duchamp/pull/148) from Callstack and Software Mansion, plus [a rule from our own incident](https://github.com/artsy/duchamp/pull/150). The comments humans keep leaving that the AI misses can become new focus areas for that repo, though a person still has to add them.

## What we tried

If you want to build something like this, these are the experiments that shaped our reviewer. Each links to the pull request that added it, with the details. The full, up-to-date list is in [experiments.md](https://github.com/artsy/duchamp/blob/main/review/experiments.md).

| Experiment | What it does | How it helped | Status |
| --- | --- | --- | --- |
| [Verify before you claim](https://github.com/artsy/duchamp/pull/116) | A skeptical prompt that must point to the code, with a severity on every comment | Fewer confident wrong comments | Adopted |
| [Plain English](https://github.com/artsy/duchamp/pull/120) | A last pass that rewrites comments in plain words | Easier to read | Adopted |
| [Lean reviews](https://github.com/artsy/duchamp/pull/164) | Context upfront, re-reviews of only what changed, lighter model for small changes, fewer inline comments | Faster, cheaper and quieter | Adopted |
| [Merge risk](https://github.com/artsy/duchamp/pull/200) | A low, medium or high rating on impact, rollback and error detection | Tells humans how careful to be before they open the diff | Adopted |
| [LiteLLM gateway](https://github.com/artsy/duchamp/pull/192) | Every review goes through one gateway | Model agnostic, one key per repo | Adopted |
| [Related repos](https://github.com/artsy/duchamp/pull/128) | Reads the repos a change talks to | Checks instead of guessing about the other side | Running in some repos |
| [Security pass](https://github.com/artsy/duchamp/pull/146) | A subagent reads sensitive files only for security | Security doesn’t compete with everything else | Running in some repos |
| [Best practices](https://github.com/artsy/duchamp/pull/148) | Stack-specific skills, starting with React Native | Catches what the model doesn’t know about our stack | Running in mobile repos |
| [Replies](https://github.com/artsy/duchamp/pull/167) | Re-reviews read answers to earlier comments | Stops repeated findings | Running, opt-in |
| [Outcome](https://github.com/artsy/duchamp/pull/168) and [missed findings](https://github.com/artsy/duchamp/pull/169) | Agents check each comment and each human miss at merge | Tells us if a change actually helped | Running |
| [Conversations](https://github.com/artsy/duchamp/pull/201) | Claude answers replies in the thread | Faster back and forth | In progress |
| [Gemini](https://github.com/artsy/duchamp/pull/189) | A second review from another model | Expensive, and added nothing over Opus | Dropped |
| [Opus 5](https://github.com/artsy/duchamp/pull/108) and [a filter pass](https://github.com/artsy/duchamp/pull/110) | A newer model, then a second pass to filter it | Chattier, and the filter repeated it | [Dropped](https://github.com/artsy/duchamp/pull/112) |
| [Personal review styles](https://github.com/artsy/duchamp/pull/113) | Each author picks their own review tone | Needed a team discussion first | [Dropped](https://github.com/artsy/duchamp/pull/115) |
| [Codex](https://github.com/artsy/duchamp/pull/154) | A second review from OpenAI’s model | Claude’s reviews were better | [Dropped](https://github.com/artsy/duchamp/pull/194) |
| [Fable](https://github.com/artsy/duchamp/pull/175) | A stronger model for risky changes | Too slow and costly for little gain | [Dropped](https://github.com/artsy/duchamp/pull/182) |

## What I learned, and what’s next

The more we invest in AI reviews, the better they get, especially as the models get better. I’m very happy we invested in them early. With more pull requests coming and the pace we’re moving at, we needed a way to keep up. Our reviewer now runs about 3,000 reviews a month. I expect that number to at least double in the next six months.

It doesn’t fully replace human code reviews. But in my opinion, it’s a must for any organization that wants to ship fast and iterate. Some of what it raises, I don’t think even the best engineers would raise consistently, all day, across many repos.

What’s next for me is finding a safe way for the reviewer to learn from past mistakes, so our PR reviews keep improving themselves. On top of that, I’m very excited about our merge risk/blast radius experiment. I’m hoping it helps us ship more often by keeping human review for when it matters most.

We’re looking forward to learning from others working on this too. If you’ve been improving your own AI reviews, we’d love to hear how.
