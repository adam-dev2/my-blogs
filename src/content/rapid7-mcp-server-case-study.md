---
title: "Rapid7 MCP Server: Case Study"
slug: "rapid7-mcp-server-case-study"
createdAt: "2026-12-22"
updatedAt: "2026-12-23"
description: "How I designed a 42-tool MCP server that exposes Rapid7 InsightIDR to LLM agents for SOC investigations."
tags: "security, mcp, case-study"
---

# Rapid7 InsightIDR MCP Server
### Investigation-grade tooling for LLM-driven SOC triage

**Adam** · Backend Engineer — AI Systems & Automation · Dec 2026
*Independent R&D, validated against a live enterprise InsightIDR environment with SOC analyst input*

---

## The problem

SOC investigations are pivot-heavy: an alert leads to an RRN, an RRN to a user, a user to source IPs, an IP to firewall flows, a host to Sysmon process trees and Windows authentication events. Each pivot lives behind a different API, schema, and time-window contract.

Early MCP servers for SIEM/XDR products exposed raw API endpoints. That forces the model to know tenant-specific log-source IDs, guess query shapes, and make dozens of low-level calls before any reasoning happens. Analysts don't investigate by endpoint — they investigate by hypothesis. An investigation agent's tooling should be designed the same way.

## What I built

A TypeScript MCP server (MCP SDK, stdio transport, Zod-typed inputs) that exposes Rapid7 InsightIDR to LLM agents through **42 tools across 10 investigation domains**:

| Domain | Count | Examples |
|---|---|---|
| Alerts | 3 | `search_alerts` (LEQL, term filters, aggregations), `get_alert`, `get_alert_evidence` |
| Investigations | 3 | `get_investigation` (timeline), `get_investigation_alerts`, `search_investigations` |
| Logs & LEQL | 5 | `search_logs`, `get_log_stats`, `logset_knowledge` |
| Threat intel | 2 | `enrich_ioc`, `lookup_ip` |
| Assets | 3 | `search_assets`, `get_asset_activity` (auto-polls), `get_next_asset_activity_page` |
| Detection rules | 2 | `get_detection_rules_with_name`, `get_custom_rules_with_name` |
| Firewall | 8 | blocked/allowed flows, data-transfer anomalies, port summaries, `get_firewall_scope_compromise` |
| Microsoft 365 | 11 | `investigate_user`, `detect_impossible_travel`, `detect_password_spray`, `detect_brute_force`, mass file delete/download |
| Endpoint — Sysmon | 2 | root process creation ancestry, host network activity |
| Windows authentication | 3 | user auth trail, domain users on host, local users on host |

## Design decisions

1. **Composite investigation verbs over raw API wrappers.** `investigate_ip_network_activity` composes blocked traffic, allowed traffic, threat intel, and data-transfer anomalies into one call. `detect_data_exfiltration` joins anomaly detection with port profiling. `get_firewall_scope_compromise` turns one known-bad IP into a lateral-movement blast radius. The agent starts from a hypothesis and drills down.
2. **Pivot-aware tool descriptions.** Every description is written for tool *selection*, not documentation: when to use it, when not to ("Do NOT use this when you already have an alert ID"), and what to pass next ("use the hostname from Sysmon Event ID 1"; "use `process.username` or `parent_process.username`"). The tool taxonomy and descriptions encode how SOC analysts actually pivot — shaped by working directly with analysts during design.
3. **Tenant-agnostic log-set resolution.** Models shouldn't memorize log-source IDs. Tools declare a log category (firewall, o365, sysmon, assetAuth) and resolve the tenant's IDs automatically (override > configured IDs > discovery via `list_log_sets`), with a `logset_knowledge` reference tool describing what each log set contains.
4. **One time contract everywhere.** All time-windowed tools accept either a human-readable `time_range` or exact epoch `from`/`to` milliseconds, so the agent can reason in incident windows or broad hunts without per-tool syntax drift.
5. **Absorbs vendor API friction.** Asset activity automatically completes Rapid7's async polling before returning and exposes a `nextPageUrl` for continuation; list endpoints use consistent `index`/`size` pagination; raw LEQL stays available where deeper queries are needed.

## End-to-end flow

Alert search or RRN → `get_alert` + `get_alert_evidence` → pivot by user / IP / host → `investigate_user` (M365 logins, IPs, apps, countries) + firewall flow analysis + Sysmon process ancestry + Windows auth trail → `enrich_ioc` / `lookup_ip` → `get_investigation` timeline → evidence-linked investigation report that traces who triggered what and which evidence supports each hop.

## Where it stands

- Serves as the tool layer for an internal AI SOC investigation assistant (local LLM inference with Ollama + Qwen, RAG over Qdrant and MongoDB, BAAI/bge-m3 embeddings).
- Rapid7 released its own official MCP server in Dec 2026 — validation that the category matters. The architectural difference: the official server exposes data fetches; this one composes multi-source investigation chains designed around analyst reasoning, so the agent can reconstruct a full investigation process (trigger → evidence → scenario) instead of returning isolated records.
- Code is internal and not public (tested against an enterprise tenant). Architecture walkthrough available on request.

**Stack:** TypeScript · Node.js · @modelcontextprotocol/sdk · Zod · Rapid7 InsightIDR REST & LEQL APIs
**Next:** additional telemetry domains, tool-level evals to measure agent tool-selection accuracy, and caching for repeated threat-intel lookups.




## Architecture
 
### 1. System overview
Where the MCP server sits.
 
```mermaid
flowchart LR
    A([SOC Analyst]) --> C["MCP clients<br/>Claude Desktop / AI SOC Assistant"]
    C <-->|"MCP over stdio"| S["Rapid7 InsightIDR MCP Server<br/>read-only, no LLM inside"]
    S <-->|"REST + LEQL"| R[("Rapid7 InsightIDR")]
    A -.->|"takes response actions"| R
```

 
### 2. Inside the server
How a tool call is processed.
 
```mermaid
flowchart TB
    IN["Tool call from agent"] --> V["Input validation (Zod)"]
    V --> T["42 tools across 10 domains"]
    T --> P["Primitive tools<br/>alerts, investigations, logs, assets, rules"]
    T --> X["Composite tools<br/>firewall, M365, endpoint, auth"]
    P --> H
    X --> H
    subgraph H["Shared layer"]
        direction LR
        L["Log set resolver"]
        TM["Time contract"]
        PG["Polling and pagination"]
    end
    H --> API[("InsightIDR APIs")]
```

 
### 3. Composite tool: one call, many sources
Example: `investigate_ip_network_activity`.
 
```mermaid
flowchart LR
    Q["investigate_ip_network_activity"] --> B["Blocked traffic"]
    Q --> AL["Allowed traffic"]
    Q --> TI["Threat intel"]
    Q --> AN["Data-transfer anomalies"]
    B --> M["Combined result"]
    AL --> M
    TI --> M
    AN --> M
    M --> LLM["Agent reasons and picks next pivot"]
```

 
### 4. Investigation flow
From alert to evidence-linked report.
 
```mermaid
sequenceDiagram
    actor A as Analyst
    participant L as LLM Agent
    participant M as MCP Server
    participant R as InsightIDR

    A->>L: Investigate this alert
    L->>M: get_alert and get_alert_evidence
    M->>R: Fetch alert and evidence
    R-->>M: Alert data
    M-->>L: Users, IPs, hosts
    loop Pivot until the hypothesis is answered
        L->>M: User, IP or host tool
        M->>R: LEQL / REST queries
        R-->>M: Events
        M-->>L: Grouped findings
    end
    L-->>A: Evidence-linked report
```

 
### 5. Log set resolution
No tenant-specific IDs for the model to memorise.
 
```mermaid
flowchart LR
    T["Tool declares a category<br/>firewall, o365, sysmon, assetAuth"] --> O{"Override given?"}
    O -->|Yes| U["Use resolved IDs"]
    O -->|No| C{"IDs configured?"}
    C -->|Yes| U
    C -->|No| D["Discover via list_log_sets"]
    D --> U
```

 
