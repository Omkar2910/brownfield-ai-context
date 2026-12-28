# One story with a screen and a service

One story, one plan, the same branch name in both repositories. Run the commands of the kit in the folder of the repository they are about.

1. **Look up in both:** `start` with the full request in each. Rules and tables from the service, the nearest screen and its components from the web application, and who else calls the endpoint.
2. **Agree on the contract.** One table, before any code: path, method, field, type, required or not, allowed values, errors with code and text, who may call it, what old callers get. It goes into the plan. The person says yes once, to the whole plan.
3. **Service first.** Table, code, tests. A new field is optional, so that the screens in use today keep working.
4. **Screen second**, against the agreed contract. The service does not have to run: use answers in the form of the contract in the tests.
5. **Prove it together.** The names, types and values that the service returns in its test are the ones the screen reads in its test. Compare them field by field, or generate one from the other when the repository does that already. Each line of the story has a proof on one of the two sides. Can both run here? Then go through it once in the browser.
6. **`check` and `done` in each repository.** Two pull requests that name each other, and the release order: service first.

Only one of the two repositories is open? Do that side, and write down the contract and what the other side has to do, with its owner (`find` shows it).
