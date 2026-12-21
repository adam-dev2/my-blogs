---
title: "Building My Own Skydive A Desktop AI Assistant"
slug: "building-my-own-skydive-a-desktop-ai-assistant"
createdAt: "2026-12-18"
updatedAt: "2026-12-25"
---


I've been experimenting with the idea of building my own version of Skydive, an AI assistant that can actually understand what's happening on your desktop and eventually interact with it.

The idea is pretty simple: instead of constantly switching between applications, copying context, and explaining things to an AI, what if it could just see what you're working on and help you get things done?

So that's what I'm trying to build.

For the first version, I focused on screen understanding. I'm using Electron and React to build the desktop application, with a global shortcut (`Ctrl + Shift + Space`) to capture the screen, process it through a vision-language model, and display the response in a floating overlay.

I'm currently experimenting with Qwen3-VL through Ollama for local inference, alongside hosted model APIs. I also added a fallback to the local model when the hosted API hits its rate limits.

It's a pretty basic implementation right now, but it gives me a starting point.

The next step is making it actually do things. I'm working towards a manual task-input workflow where instructions get translated into structured actions that the desktop client can execute. After that, I want to introduce speech-to-text and eventually explore real-time screen streaming.

There's a lot I want to experiment with here, especially around streaming, image compression, codecs, frame processing, inference latency, and keeping the entire perception-to-action loop responsive.

I don't just want to build another AI wrapper. I want to understand the engineering behind making desktop AI assistants actually work.

This is still a work in progress, and I'll be documenting the experiments, challenges, and architectural decisions as I go.

Let's see how far I can take this.
