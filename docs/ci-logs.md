# CI logs

Every run of the `ci` workflow publishes its logs to the `ci-logs` branch, so results can be read without opening the Actions tab.

## Layout

```text
runs/
  /            slashes in branch names become underscores
    environment.log    Bun version, runner and commit
    install.log        output of bun install
    check.log          output of the typecheck
    test.log           output of the tests
    summary.json       commit, ref, actor, run URL, timestamp and the outcome of each step
```

Each branch keeps only its latest run. A step that did not run has the outcome `skipped`.

## Notes

- Runs triggered by Dependabot do not publish logs, because their token is read-only.
- Publishing is best effort and never changes the result of a run.
- The branch contains only logs and is safe to delete. The next run recreates it.