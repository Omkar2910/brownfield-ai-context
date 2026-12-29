# Sources

Published work behind the design. Read December 2026. Most are papers on public benchmarks, so test on your own code before you rely on a number.

| # | Used for | Source |
| --- | --- | --- |
| 1 | Asking about unclear points raised success. Models rarely ask without a fixed step | [arXiv 2603.26233](https://arxiv.org/abs/2603.26233) |
| 2 | Code links and change history find different files (22% overlap) | [arXiv 2606.21187](https://arxiv.org/abs/2606.21187) |
| 3 | Context files that are always loaded, written by AI or by people: in general no gain, over 20% more cost. So the kit looks up lines and loads little | [arXiv 2602.11988](https://arxiv.org/abs/2602.11988) |
| 4 | Context files made no difference to results by themselves. A change in process did | [arXiv 2607.27250](https://arxiv.org/abs/2607.27250) |
| 5 | Skills written by people help, two or three at a time. Skills the AI writes for itself do not | [arXiv 2602.12670](https://arxiv.org/abs/2602.12670) |
| 6 | Strong models do as well with a simple setup, at about half the cost | [arXiv 2609.20804](https://arxiv.org/abs/2609.20804) |
| 7 | Written rules to verify are mostly skipped. A hard stop helps, and can be gamed | [arXiv 2612.31933](https://arxiv.org/abs/2612.31933) |
| 8 | Tests chosen from the change cut broken features from 6.1% to 1.8% | [arXiv 2603.17973](https://arxiv.org/abs/2603.17973) |
| 9 | When a separate evaluator is worth it, and removing parts as models improve | [Anthropic, harness design](https://www.anthropic.com/research/harness-design-long-running-apps) |
| 10 | Fewer tokens in one place does not mean lower cost overall | [arXiv 2607.12161](https://arxiv.org/abs/2607.12161) |
| 11 | Most failures on large repos: broken callers, partial changes, missed files | [arXiv 2609.33382](https://arxiv.org/abs/2609.33382) |
| 12 | Changes across repos: inconsistent sides are the most common failure | [arXiv 2611.01484](https://arxiv.org/abs/2611.01484) |
| 13 | AI tools follow stale commands in context files | [arXiv 2611.09802](https://arxiv.org/abs/2611.09802) |
| 14 | Why AI pull requests get rejected: failing pipelines and duplicates | [arXiv 2601.15195](https://arxiv.org/abs/2601.15195) |
| 15 | Short instruction files, tests first, review in a fresh session | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) |
