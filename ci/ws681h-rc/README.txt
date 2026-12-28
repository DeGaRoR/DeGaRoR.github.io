REDS job ws681h-rc on claude/scratch-deform-ws681h-rc 8d4fea48ed (Deform's tools) - TWO commands, two workers, each in its OWN fresh detached worktree at this commit:
 A (W4 or W5 only):    bash ci/ws681h-rc/run_a.sh        -> push ci/deform-ws681h-rc-a/ to claude/ci-results-deform-ws681h-rc-a
 B (any node worker):  bash ci_tools/deform-ws681a/run_hrc.sh -> push ci/deform-ws681h-rc/ to claude/ci-results-deform-ws681h-rc
Never commit anything under flyDiy/. Push summary.txt after each step if you can. Timing rows (careful seconds) are not a speed verdict on the cloud.
