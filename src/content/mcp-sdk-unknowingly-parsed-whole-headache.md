---
title: "MCP-SDK unknowingly parsed whole headache"
slug: "mcp-sdk-unknowingly-parsed-whole-headache"
createdAt: "2026-08-03"
updatedAt: "2026-08-03"
description: "What the MCP SDK actually does for you: how JSON-RPC messages are framed, parsed, validated, and answered over stdio."
tags: "mcp, sdk, json-rpc"
---

If this modelcontextprotocol sdk isn't existed then i should be doing all of this before sending a message to mcp-server either vise too

1. Read STDIN
2. Detect message boundaries
3. parse JSON
4. Validate JSON-RPC
5. Check methods -> Intialize || tools/list || tools/call
6. buidl the valid response
7. serialise JSON
8. write to STDOUT
