# reds_walk - where did a pinned digest move? (REDS, 7 Dec)

A gate that pins identity digests (ENGCONFIG row 1, POD's base, SKIS section 1, DMGFABRIC's base, STOL's builds) goes red
when an accepted merge moves the core. `digest_walk.js` finds every first-parent commit of master where a printed digest
table changes, and which rows. At each commit the core is ASSEMBLED from src/core (build.js's MANIFEST.core order), so an
unbuilt merge is read right; `FLYDIY_STALE_OK=1` lets the load door take it.

    git worktree add --detach ../wt-walk <FROM>            # a second tree the walker checks out (-f) commit by commit
    SEED=<sha,sha> WALK_OUT=walk_out node flyDiy/tools/reds_walk/digest_walk.js ../wt-walk <FROM> <TO> <tag> -- <print cmd>

The print command runs in `<wt-walk>/flyDiy` and prints one line per row: `  '<key>': '<digest...>',`. Use an ABSOLUTE
path to the print scripts here (the walked tree is an older commit without this folder):
- ENGCONFIG: `node tools/_engconfig_check.js --pin` (the gate's own)
- POD: `node <abs>/pod_print.js` (runs --bless in the walked tree, prints tools/_pod_base.json)
- SKIS: `node <abs>/skis_print.js` (--bless, prints fixtures/skis/base.json builds)
- DMGFABRIC: `node <abs>/dmgfabric_print.js` (the gate's own bit lines; 600 s a read)
- STOL builds: `node <abs>/twinf_print.js` (twinFloats + rufus through the load door: yt0, joined spec, def, flown)

SEED = the likely steps: each one and its parent are read first, the bisection runs only between them. Each read is
cached in WALK_OUT/<tag>/<sha>.txt (a re-run resumes). The output names each CHANGE commit, the rows it moved (old -> new)
and the FINAL table. Equal ends of an interval are taken as no change inside it (a move and its exact undo is missed).
