---
layout: epic
title: "Getting CI Under 2 Minutes: Compounding Small Wins with AI"
date: 2026-12-26
author: mounir
categories: [ai, ci, performance, engineering]
---

> **Author’s note:** This article reflects my own experiences and opinions. AI helped me edit and organize the writing.

<!-- -->

> This article is written so you can hand it to your own coding agent as a starting point for speeding up your CI. Changes in public repos link to the pull request with the details.

## Motivation

I work a lot in [Eigen](https://github.com/artsy/eigen), our React Native app, and most of that work now goes through agents. An agent pushes, waits for CI and the AI review, reads the result, fixes and pushes again. So every minute of CI is paid again on every round.

In [my last article](https://artsy.github.io/blog/2026/12/23/how-we-run-ai-code-reviews-at-artsy/), I wrote about how we got those reviews down to about 2 minutes. CI in Eigen took more than 3, so the agents were now mostly waiting for our tests.

Yes! you guessed it right! I was already thinking how I can get other CI jobs under 2 minutes too, so it’s no longer the thing holding anyone up. This is how we got there in Eigen, and what happened when we took it to our other repos.

<!-- more -->

## Diagnosis

A CI run is a set of jobs, and many of them run side by side. You only wait for the slowest one. So the first question was where the time goes.

**Type checks were slow.** Agents rely heavily on them to make sure they are writing valid code, on the machine where they are running and in CI. Checking the whole app from scratch took close to half a minute.

**Every pull request ran every test.** Even if you only changed one button, you had to wait for the whole app to be tested. This was the slowest job of all.

**Almost every test looked related to every change.** Jest, our test runner, can tell which tests are related to a change by following imports. But for a change to the artist screen, it pointed to 759 of our 864 test files. I asked Claude to find out why. Most components import a `navigate` function. That function imported the list of routes, and the list of routes imported every screen in the app. As far as Jest could tell, everything depended on everything. Props to Opus for figuring that one out.

**Some steps did work nobody needed.** Our secret scanner read about 4,300 files on every pull request, which took 2.6 minutes. And every job unpacked the same packages into `node_modules`.

## Solution

We had great success compounding gains from previous slow tasks. So we tried the same philosophy here: One small gain, one pull request at a time.

**Type checks.** TypeScript 7 comes with a much faster native compiler. [My first attempt](https://github.com/artsy/eigen/pull/13743) to move to it got stuck, because ESLint didn’t support it yet. But that’s a problem of the past now. Type checks became about 4.5 times faster. TS 7.1 is also coming soon, and I believe that will also help further. We could have also considered [tsrs](https://github.com/oxc-project/tsrs) here but since this wasn’t the bottleneck, we were happy with what we got.

**Tests.** A teammate had already [made our Jest job almost twice as fast](https://github.com/artsy/eigen/pull/14405), by using all the cores we were paying for, and then [brought the same change to Metaphysics](https://github.com/artsy/metaphysics/pull/8077), our API gateway. The next step was to [run only the related tests](https://github.com/artsy/eigen/pull/14667) on pull requests. On its own, that saved about 8%. It only paid off once we [took the screens out of that import chain](https://github.com/artsy/eigen/pull/14701). The same change to the artist screen now runs 2 test files.

![Before, any component imported navigate, which imported the route list, which imported every screen, so 759 of 864 test files ran. After, the route list only holds paths and options, and 2 test files run](/images/2026-12-26-getting-ci-under-2-minutes/import-chain.png)

> [!WARNING]
> There is an important tradeoff here that we are fine with: If a test depends on some code without importing it, it won’t fail until the full suite runs on main. We are fine with it, because we don’t do that often, and main [tells us on Slack when it breaks](https://github.com/artsy/eigen/pull/14700).

**Everything else.** The secret scanner now [reads only the files you changed](https://github.com/artsy/eigen/pull/14668), and a nightly job still reads them all. The packages are [unpacked once and cached](https://github.com/artsy/eigen/pull/14702).

All together, **a typical pull request in Eigen went from 3.2 to 1.7 minutes.**

## Generalizing it

Then we thought: how about we bring the same changes to our other repos?

[**Force**](https://github.com/artsy/force), our website, had exactly the same import problem. It came down to [one line](https://github.com/artsy/force/pull/18051):

```ts
// Before: anything that uses this file pulls in every app
const routes = require("routes").getAppRoutes()

// After: the app registers its routes once, at start-up
let appRoutesGetter = () => []

export function registerAppRoutes(getter) {
  appRoutesGetter = getter
}
```

An import like this is easy to add back by accident, so [a test and a lint rule](https://github.com/artsy/force/pull/18060) now fail if it returns. A similar issue existed also in our partners app!

[**Metaphysics**](https://github.com/artsy/metaphysics) was slow for a different reason: 588 of its 695 test files each rebuilt the same GraphQL schema. Now [each worker builds it once and shares it](https://github.com/artsy/metaphysics/pull/8254).

### Making a skill out of it

As you can tell, the steps were the same every time. Maybe they can’t be covered by a codemod, but could be definitely done by an agent. So we moved them into `speed-up-ci`, a skill any engineer at Artsy x Artnet can point at their own project. It does the following:

1. **Measure** real runs and find the job everyone is waiting for.
2. **Pick one change**, starting with the slowest step.
3. **Open one small pull request** with a before and after table.
4. **Check again after merging.**

It also lists the usual causes, how to track down an import issue like the one we had in Eigen. The skill lives in a private repo, but this article covers most of what’s in it.

### The full list

If you want to try this on your own repo, each row can be measured and undone on its own. Some were already in place before this work. The ones from our public repos link to an example pull request.

| Change | What it does | How it helped |
| --- | --- | --- |
| [Use all the cores](https://github.com/artsy/eigen/pull/14405) | Several test workers per machine instead of one | Eigen’s test job: 351s to 183s, on fewer machines |
| [Build expensive setup once per worker](https://github.com/artsy/metaphysics/pull/8254) | Shares it between test files that can safely share | Full suite on a laptop: 111s to 38s |
| [Split tests by past run time](https://github.com/artsy/metaphysics/pull/8255) | Machines finish at about the same time | With the row above, CI tests: 3m44s to 1m33s |
| [Cut the import that links everything](https://github.com/artsy/eigen/pull/14701) | Jest stops treating every test as related | Tests related to a typical commit: 88% to under 1% in Eigen, 68% to 1% in Force |
| [Run only related tests on pull requests](https://github.com/artsy/eigen/pull/14667) | Skips tests the change can’t affect | With the row above, test job: 3.1 to 1.7 min in Eigen, 2.6 to 1.1 in Force |
| [Cache `node_modules`](https://github.com/artsy/eigen/pull/14702) | Restores the installed packages instead of unpacking them again | About 10s per job in Eigen |
| [Cache Jest’s transforms](https://github.com/artsy/eigen/pull/14405) | Reuses already compiled files between runs | Tests start on real work sooner |
| [Compile tests with swc instead of Babel](https://github.com/artsy/force/pull/10598) | Uses `@swc/jest`, a faster compiler written in Rust | Force already uses it. It made no difference in our partners app, so measure first |
| [Bundle with Rspack instead of Webpack](https://github.com/artsy/force/pull/14945) | A faster bundler written in Rust, which also minifies with swc | Faster builds in Force and our partners app |
| [Scan only changed files for secrets](https://github.com/artsy/eigen/pull/14668) | A nightly job still scans everything | 2.6 min to 22s |
| [Type-check with TypeScript 7](https://github.com/artsy/eigen/pull/14687) | Uses the new native compiler | On a warm run on a laptop: 5.7s to 0.9s in Metaphysics |
| [Lint and format with Biome](https://github.com/artsy/force/pull/15017) | One fast tool instead of ESLint and Prettier | Linting is no longer something we wait for |
| Run tests on a lighter build | Skips production work like minification and source maps | Tests don’t wait for the production build |
| Give each branch its own Docker build cache | One branch’s lockfile change doesn’t clear everyone’s cache | Fewer builds from scratch |
| [Skip setup until it’s needed](https://github.com/artsy/eigen/pull/14706) | Installs tools only when the job will use them | Less waiting before the real work |
| Find and debug the slow tests | Identify if any tests are slowing down the suite and make them faster | In our case, one test file went from 149s to 60s on its own |

## Results

Here is where the four repos ended up:

![Median CI time in minutes for JavaScript and TypeScript pull requests, before and after: Metaphysics 3.7 to 1.6, Eigen 3.2 to 1.7, Force 3.1 to 2.7, partners app 1.6 to 1.2](/images/2026-12-26-getting-ci-under-2-minutes/ci-before-after.png)

Before, fewer than 1 in 10 of these runs finished in under 2 minutes. Now about 2 in 3 do. The partners app’s typical pull request was already there, but one in four took 3 minutes or more. Now three in four finish in under 1.7. Force isn’t there yet, because its Docker build takes longer than its tests.

**At our current pace, that adds up to more than 1,000 hours of waiting saved a year across all four repos.** That counts every CI run, including backend changes in our partners app.

## Lessons

- Small wins compound
- Find what you’re really waiting for
- Agents are good at digging into where time is spent
- If you don’t keep an eye on CI speed, it degrades eventually

## What’s next

Getting CI under 2 minutes will keep our agents busy and more productive for a while but eventually, with the amount of code and tests they are generating, we will need to revisit this again.

What I worry about is the amount of tests being added, and which ones actually make sense to be there. I also like to imagine a world with little to no CI, because agents already ran it locally. Definitely not soon, but one day, when they get good enough.
