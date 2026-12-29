# Ten questions

They show whether the answers of the AI tool are right, and whether they are better with the context than without it.

1. **Find ten with the person**, about 45 minutes, once. Take real ones from tickets and chats, not ones a page answers word for word:

   | How many | About |
   |---|---|
   | 2 | How something works |
   | 2 | What a change would break |
   | 2 | Business rules |
   | 2 | What has to change for a new wish |
   | 1 | The architecture |
   | 1 | What somebody new always asks |

2. **Write what must be in each answer:** three to five short points that stand in the code, such as a class, a table, another application. The person checks each.
3. **Save them** in `.ctx/questions.md`. Points are separated by `;`, other words for the same point by ` or `:

   | Id | Question | Must be in the answer | Status |
   |---|---|---|---|
   | Q-01 | Who may cancel an order that is paid? | OrderService; paid; supervisor or team lead | Ana Silva 2027-01-31 |

4. **Ask before you run them:** each question is two AI runs and costs money. Try one or two first: `node .ctx/ctx.mjs evaluate --ask "claude -p" Q-01`, or `--ask "copilot -p {question}"`.
   The tool must be allowed to read files and to run the kit without asking, and nothing more: `claude -p --allowedTools "Read Grep Glob Bash(node .ctx/ctx.mjs:*)"`.
5. **Read the answers with the person.** A point can be right in other words, and a wrong sentence can stand next to a right word.

It works in copies of the last commit, where nobody can read the agreed answers. The copy without the context has no Git history either, because the pages are in it.
Repeat it when the kit was updated or the pages changed a lot.
