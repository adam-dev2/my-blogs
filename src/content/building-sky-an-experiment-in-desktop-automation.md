---
title: "Building Sky: An Experiment in Desktop Automation"
slug: "building-sky-an-experiment-in-desktop-automation"
createdAt: "2026-12-18"
updatedAt: "2026-12-25"
description: "How I built Sky, an Electron and TypeScript desktop assistant that understands the screen and automates native input on Windows."
tags: "desktop, automation, electron"
---

Sky is a Windows assistant built with Electron and TypeScript. I built it to understand how desktop agents see and act.

## Screen understanding (Run now)

A global hotkey answers one question: *what am I doing right now?*

<img width="1043" height="110" alt="Screen understanding flow" src="/image1.png" />

It handles mixed-DPI monitors and invalid window bounds, and keeps the overlay out of the screenshot.

## Agent loop (Run task)



The planner can't run arbitrary code, only registered tools: `observe`, `window.*`, `input.*` and `screen.*`. CDP support exists but isn't exposed, as I'm focusing on native keyboard and mouse interaction first.

## Architecture

<img width="649" height="654" alt="Agent loop architecture" src="/image2.png" />

Vision and planning providers are separate, so each can be local (Ollama) or hosted (NVIDIA).

## Visual grounding

<img width="1048" height="161" alt="Visual grounding flow" src="/image3.png" />


`screen.readText` extracts text from a higher-resolution capture for `input.type` to reuse. Small or similar-looking controls can still be missed or confused.

## Safety

Sky confirms risky actions, pauses on user input, tracks the target window, and limits task steps.

## What's next

There's no persistent memory, visual caching or live streaming yet. I'm exploring change detection, frame scheduling and buffering, so the agent doesn't reread the whole screen every time.