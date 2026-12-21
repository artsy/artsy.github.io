---
layout: epic
title: "Making Image Processing Faster: Compounding Small Wins with AI"
date: 2026-12-21
author: mounir
categories: [ai, images, performance, engineering]
---

> **Author's note:** This article reflects my own experiences and opinions. AI helped me edit and organize the writing.

## Where we started

As a product based on images, we have a high bar for how we process images and what we show on our platforms.

Getting images to show up right, on high end and low end devices, on different display types and across devices, operating systems and browsers isn’t an easy task. Especially at scale. With an infinite budget, yes maybe, but even so, processing such amounts of data with quality in mind is no joke.

<!-- more -->

At Artsy, this kind of work happens for us at a service that served us well over the years we call internally gemini. It’s basically a Ruby on Rails app with ImageMagick and Sidekiq workers that has been around since 2014 and that is at the core of our image processing work.

Over the years, gemini grew in complexity and a lot of the knowledge around it is only now available in code. Gemini also isn’t the only service that grew in size, so did Artsy! We currently process around 340 thousand images a month, more than 1.7 million sizes, and the queue is serious. That meant that our processing times grew as well! Much more than we would have wanted them to. In client apps, that meant images started to take a while to show up, and we had to build across multiple projects multiple workarounds to improve the UX and make it look faster. Eventually, it became something we stopped questioning and made peace with. Media processing at scale is hard, and without expertise, time and resources, it is simply not possible. Or at least until recently.

## Questioning old constraints

As we have been working on a new feature, also leaning heavily on images, I was about to default to using the same techniques we had before and call it a day, it’s also what my Opus wrote. But hearing the success stories from the community over the last few weeks, like [making React faster instead of forking it](https://x.com/sebmck/status/2134776696666820961), with some updates now up to 270x faster, made me think maybe we can do the same here. What if the previous constraints are not all valid? Spoiler, they were not.

Here is how my journey went and how I set up the ground for myself.

First of all, before making anything better, I needed to make sure I am not making anything worse.

## A harness before anything else

This was one of the old constraints. Proving that a change doesn’t make our images worse always felt too expensive, so the safe choice was to not touch anything. So the first thing I built wasn’t an optimization, it was a way to check.

I called it the harness. Before running anything, I wrote down what “the same image” means for us. Then I measured everything that made sense, how the images look, how long each step takes and how much memory it needs.

- **Real artworks** from production, plus a few images made on purpose to break things, like very smooth gradients, transparent images or photos taken sideways.
- **Old and new, side by side.** Every size and every deep zoom tile made by both versions, then compared.

We also had years of history to learn from. There’s a Slack channel where people raise it whenever an image doesn’t look right. So I pointed an agent at the whole channel. It went through every report, pulled the images people had flagged, and compared them between versions, both by looking at them and with scientific measures. The cases that hurt us before became part of the checks.

Because the bar was set before the run, a result couldn’t be talked into a pass afterwards. If a change didn’t meet it, it didn’t ship, no matter how fast it was.

It also told me something just as useful: whether a change touches image quality at all. Most of them didn’t. They change where and when the work happens, not the pixels. Knowing that upfront meant those changes could move fast, and the careful checking went to the few that really changed how our images are made.

Building it took a few days, with Opus doing most of the heavy lifting. A few years ago, this alone would have been a project. From then on, every risky change went through it before it shipped.

## Letting the models lead the diagnosis

With timings for every step, I could stop guessing. I gave Opus and Fable the code and the numbers and asked: where is the time going, and what can we do about it?

They came back with more ideas than I would have found on my own, and I could actually follow the explanation for each one.

The models brought the ideas, but picking the order was on me. That part was easy: start with whatever eats the most time. Whether anything shipped at all was still up to the harness.

## The changes we made

I’m not an image-processing expert, and Gemini is a Ruby service I hadn’t worked in. So every change had to be easy to understand in one read, for me and for an AI reviewer:

- **Small.** One change per pull request.
- **Reviewed twice.** Every change gets an AI review and a human review.
- **Easy to undo.** Risky changes sit behind a switch that can be turned on or off, so rolling back is just turning it off.
- **Watched.** Staging first, then production, with an eye on how things go after every release.

This paid off before anything even shipped. When we moved deep zoom into its own lane, the review caught that turning the switch on while images were already waiting could have skipped some of them, or processed others twice. We fixed it before merging. In one big change, that would have been easy to miss.

Here are most of the changes we made, each one small on its own:

| Change | What it does |
| --- | --- |
| Timing every step | Shows where the time actually goes. |
| Lighter memory setup for image processing | Much less memory per image, with the same images. |
| Freeing each size’s copy right away | Less memory held during a job. |
| Uploading deep zoom tiles in parallel | Deep zoom finishes faster. |
| Deep zoom in its own lane | Everyday sizes no longer wait behind it. |
| Preparing the original once per image | Instead of once for every size we make. |
| Making each size from the next larger one | Less work per size. Behind a switch until the harness says yes. |
| Decoding thumbnails at a smaller size | Small crops no longer decode the whole original. |
| Bulk imports at low priority | Someone uploading one artwork doesn’t wait behind a big import. |

## Not every good idea paid off

Many ideas were dropped along the way, and that was part of the plan.

Some ideas we chose not to ship at all. A few would have changed image quality a little, while cutting processing a lot. They were probably worth it. But they were tricky to test, they would have needed product buy-in and more people involved, and they would have defeated the purpose of this project: faster, with the same images.

Others were simply too tricky to review, for me and for a few other engineers I asked. If we can’t confidently review a change, we can’t confidently ship it, so I decided against those too.

## What I learned, and what’s next

The biggest thing I learned is that the price of shipping changes like these is much lower than we thought, once you invest some time looking into it with AI. Every constraint we had around understanding a whole system, or around the complexity of making changes safely, deserves a second look. A harness, a way to review and a way to ship small are what let us move fast and safely. Today, Gemini is about three times more efficient, at more than twice the load, with the same images.

The review part was the surprise for me. Trying many ideas and dropping most of them only works with a smart AI reviewer on every change. One that weighs the context and the knowledge in the repo, but also the blast radius and the risks, with the services that talk to it in mind. And the trust that builds from it. Without that, most ideas would have been too expensive to even try.

I’ll write a separate article about our AI reviewer and how we built that trust, so keep an eye on the Artsy engineering blog.

And we’re not alone in this. Across the industry, people are revisiting things they had made peace with, and finding the same. I think the next few years will bring improvements that used to feel out of reach, to services, frameworks and even languages we thought were done improving.

And this was the cheap part. With more investment, the crazier ideas start to look possible too, like moving Gemini to a faster image library, or even rewriting parts of it in Rust.
