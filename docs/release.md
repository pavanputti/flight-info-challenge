# Releasing Cala

The assistant handles the steps below after the user approves the feature and its release scope. A push alone never publishes to production. Approval is a conversation rule. The command checks the commit and build, and anyone with deployment credentials must still respect the approved scope.

## Prerequisites

Use Node 22, npm, Git, Bash, GitHub CLI with repository and Actions read access, curl, tar and shasum. For publishing, use an authenticated Firebase CLI on PATH or the existing workspace installation under ../work/cli. Keep credentials out of the checkout. Work from the repository root on a clean main branch.

## Procedure

1. Check the diff, outgoing history, tests and remote. Commit only approved files and push main. Record the full SHA of the reviewed commit.
2. Run exactly one mode below with the recorded SHA. The assistant should select the mode from the approval. For documentation and tooling choose check. For approved application delivery choose deploy.
3. After a release, check the affected deep link and user interaction, including narrow screens where relevant. Report any browser or authentication limitations.

```bash
sha=$(git rev-parse HEAD)
bash scripts/release.sh --check "$sha"
```

| Mode | Behavior |
| --- | --- |
| `--check` | Wait for matching main CI, download and validate the build, then stop. |
| `--deploy` | Perform the same checks, publish Firebase Hosting only and compare the live release marker, HTML, bundle and deep links. |
| `--verify` | Compare the already hosted version against the checked artifact without publishing. |

The existing [Angular checks](../.github/workflows/check.yml) workflow packages the tested browser directory after successful tests on main. The [release script](../scripts/release.sh) downloads that same build into a temporary directory. This avoids a second build or a GitHub production credential. The assistant must stay active on an authorized machine through deployment.

## Recovery

- If checks fail, inspect the run, fix the issue and recheck the new SHA. If the artifact has expired after seven days, rerun checks on the same current commit.
- If main moves, stop and review the new changes. Avoid releasing a different commit under the prior approval.
- On an ambiguous CLI error, use verify first. If Firebase authentication has expired, request interactive reauthentication, then recheck main. Do not send credentials in chat.
- For a confirmed regression, report the failing scenario and identify the last good release. Obtain authorization for any rollback outside the approved scope.

Run `bash scripts/test-release.sh` to exercise checks and simulated deployment in a temporary directory. These tests use stand-ins for Git, GitHub, Firebase and HTTP.
