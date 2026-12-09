# Nomora — AI game QA setup

This repository includes the MIT-licensed [mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers) harness, configured for the Nomora Capacitor Android game.

## What it runs
- Six Android AI personas: five Persian-first players assigned to one game mode each, plus one English-speaking general reviewer.
- The workflow builds the app from this repository with Capacitor, installs it on Android emulators, and explores the UI.
- Reports include reproducible defects with screenshots, device-specific layout/accessibility issues, and separate scores for clarity, fun, balance, visual polish and replay motivation.
- Default model is Haiku to reduce cost. AI findings are exploratory and must be reviewed; this does not replace human playtesting or real-device testing.

## One-time GitHub secrets (required)
Open **Settings → Secrets and variables → Actions → New repository secret** in this private repository.

1. Add `ARTIFACT_PASSPHRASE` using the value in the private setup bundle supplied separately in this chat.
2. Add **one** model credential:
   - `ANTHROPIC_API_KEY` (Anthropic API key), or
   - `CLAUDE_CODE_OAUTH_TOKEN` (token from Claude Code's `claude setup-token`), or
   - `LLM_API_KEY` for an Anthropic-compatible provider. For this last option, enter the provider's API base URL and model name in the workflow inputs; choose a model that supports image input.
3. Never put API keys or private keys in repository files, workflow inputs, commits or issues.

The public encryption key is `results_public.pem`. Keep the matching private key from the setup bundle offline and private. Reports, screenshots and build logs are encrypted before upload.

## Run the test
1. Open **Actions → Nomora AI testers → Run workflow**.
2. Keep the default settings for the first run: Android personas `nima,darya,arman,roya,sina,ava`, iOS `none`, app folder `.`, package ID `ir.neonpulse.numberrush`, framework `capacitor`, brief `briefs/nomora.md`, model `haiku`.
3. Start the workflow. It builds a fresh debug APK from the current `main` source and tests it on Android emulators. The signed release APK is not installed by this workflow.
4. When it finishes, download/decrypt the result artifacts on your computer with GitHub CLI and OpenSSL:

```bash
gh auth login
gh run list --repo mateenrp91/Neon-Pulse --workflow "Nomora AI testers" --limit 5
# Replace RUN_ID with the completed run ID:
bash scripts/collect.sh RUN_ID /path/to/nomora-results-private.pem runs/RUN_ID
```

Open `runs/RUN_ID/SUMMARY.md` and each persona's `report.md`. Screenshots are under each persona's results folder.

## Human playtesting

Use [docs/NOMORA_HUMAN_PLAYTEST.md](NOMORA_HUMAN_PLAYTEST.md) to collect consistent feedback from at least 5–10 real players. AI personas are useful for exploratory QA but cannot replace real judgments of fun, motivation and long-term replay value.

## Important limits
- This repository is private: Android jobs consume the GitHub Actions minutes/compute available to your account.
- Model usage is billed by the model provider. Six personas at once can cost more than one. To do a cheaper first pass, run only `nima,roya` first, then run the other personas after reviewing the report.
- The test harness blocks common analytics hosts. It does not certify Tapsell ad delivery or real ad rendering. Test ads on a real device separately; agents are instructed not to click ad creatives.
- The agents can assess usability and perceived fun, but simulated personas are not actual human players. Before publishing, ask at least 5–10 people from your target audience to play and rate the game.
- Emulator findings are not proof of device-wide compatibility. Test the final signed APK on multiple physical Android devices and verify install/update/signature behavior separately.
- Do not interpret gameplay scores as clinical or ADHD efficacy evidence.
