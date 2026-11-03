# Working on the cyberdeck clock

At the start of a new task, before reading the handoff or editing files:

1. Check `git status --short --branch`, the current branch, and `origin`.
2. Run `git fetch origin` to check for new GitHub commits. If fetch fails,
   report that freshness could not be verified; do not claim to be up to date.
3. If the current branch is `main` and the working tree is clean, run
   `git merge --ff-only origin/main`. This applies a fast-forward update
   without changing local commits or creating a merge commit.
4. If there are local edits, a different branch, a detached HEAD, or diverging
   commits, preserve the checkout and report its state. Do not automatically
   stash, reset, rebase, switch branches, or force-push to make a pull succeed.
   Continue only with work that does not conflict with those changes.
5. After syncing, reread this file in case the instructions changed, then read
   `PROJECT_CONTEXT.md` for the project handoff, verified setup, and open issues.

The current user's request determines scope. A request to inspect a specific
revision or work offline overrides the startup sync.

- Martin is learning HTML, CSS, and JavaScript. Keep changes easy to explain;
  use plain language, small steps, and useful comments when teaching.
- This is a plain static site. Prefer the existing HTML/CSS/JavaScript setup
  and keep the code proportionate to the workshop exercise.
- The current design is a green RobCo terminal clock. Build on the checked-in
  version unless Martin requests a different direction.
- Inspect `git status` and relevant files before changing them. Preserve edits
  made in other chats or on other machines; do not overwrite them with an old copy.
- Check visual work at 1024 × 600 and on a narrow screen, including reduced
  motion where animation is involved. Report what was actually verified.
- Treat `LEARNING.md` as an explanation of the first simple experiment; it
  predates the current RobCo styling and is not a full description of today's CSS.
- Distinguish measured facts, user reports, and proposals in the context ledger.
  Verify tools and hardware state before changing system configuration.
- Preserve the working Pi installation. Boot/display configuration changes and
  reinstallation are not routine steps for this web project.
- Never put credentials, tokens, passwords, private keys, or Wi-Fi secrets in
  project files, logs shared in chat, or Git commits.
- When finishing substantive work, update the current-state and next-step notes
  in `PROJECT_CONTEXT.md` if the facts have changed.
