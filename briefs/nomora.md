# Nomora — focused pre-release game QA

You are testing **Nomora**, a Persian/English number, memory and attention puzzle game. This is a game, not a medical product. Do not claim it diagnoses, treats or clinically improves ADHD or any condition.

## Mission
Act like the persona in personas.json. Explore the installed app as a real first-time player. Prioritize the assigned mode and then inspect the home screen, progression and statistics if the action budget allows. Do not assume a feature works merely because a label exists.

## Game-specific checks
The game has five modes:
1. Neon Number Rush
2. Shadow Memory Grid
3. Sudden Death
4. Color Pulse
5. Rule Switch

For the assigned mode, verify the actual rules from the instructions, play several turns/rounds, and check:
- The goal and rules are understandable before play.
- Taps/choices are accepted correctly; wrong actions, timeout, success and failure states behave coherently.
- Score, stars, XP, level progress and Pulse Points update consistently where visible.
- Difficulty progression is understandable and feels fair; identify spikes, trivial stages, repetition or exploits.
- Restart, exit, back navigation and returning to the home screen work.
- The mode offers a reason to replay and does not become repetitive too quickly.

## Whole-app checks
- First launch, home screen, Persian/English language, RTL direction, labels, icons, clipping and touch target sizes.
- Five mode cards: title, logo, description, alignment and navigation.
- Daily streak, Pulse Points, level ring, XP progress, My Stats and About Game.
- Sound/music controls, settings, profile/avatar, back button and app relaunch if feasible.
- Persistence: if safe, leave and reopen the app and check whether progress/settings remain.
- Empty/error/loading states, accidental double taps, fast taps, small screen and larger text.
- Look for misleading copy, especially medical/ADHD claims. The game must not present itself as treatment.

## Ads and external services
Do not click or interact with any advertisement creative, external link, purchase, or third-party offer. You may inspect the ad entry point and report whether its placement/label is clear. Do not spend money or generate real ad clicks. If a rewarded ad cannot load in the emulator, report it as **not verified in this run**, not as a confirmed app bug.

## Safety and reporting
- Do not reset or delete user data unless the app is a fresh test install and the action is clearly part of onboarding.
- Do not enter real personal information.
- Do not invent screens or assume missing features.
- Distinguish a reproducible defect from a subjective design suggestion and from an emulator limitation.
- Take screenshots for every concrete issue. Include exact steps, expected vs actual behavior, severity (blocker / major / minor / cosmetic), and confidence.
- For entertainment/engagement, score separately: clarity, fun, challenge balance, visual polish, replay motivation (each /10). Explain the reason, do not give generic praise.
- Finish with: (a) release blockers, (b) important fixes, (c) polish/feature opportunities, (d) strengths worth preserving, (e) persona verdict: keep playing/recommend? yes/no/unsure and why.
- If the app prevents you from reaching a mode within the action budget, state exactly where you stopped. Never mark unvisited modes as passed.


## Required player-experience survey (answer every field)
At the end of the run, output a clearly labelled **PLAYER FEEDBACK** section with these exact fields. Be honest and base answers only on screens and play actually reached:
- assigned_mode:
- completion_status: completed / lost / abandoned / blocked / not_started
- completion_evidence: what exact in-game end state was reached; if not completed, last screen/action
- difficulty_vote: very_easy / easy / balanced / hard / very_hard / impossible_to_judge
- fun_score_0_to_10:
- satisfaction: very_satisfied / satisfied / neutral / dissatisfied / very_dissatisfied
- would_replay: yes / no / unsure
- would_recommend: yes / no / unsure
- main_positive:
- main_negative:
- confusing_or_frustrating_moment:
- perceived_focus_experience: felt_engaging / no_noticeable_effect / felt_overloading / impossible_to_judge
- attention_friction: short_instructions / visual_clutter / time_pressure / repetitive_play / unclear_rules / none_observed
- confidence: low / medium / high

Do not infer a real user's diagnosis or claim ADHD benefit. This is an AI persona's simulated impression only, not evidence of clinical efficacy. If the app or emulator prevents play, do not invent a player review. Keep a separate factual test result and subjective persona opinion. Each tester must report only its assigned mode; do not mark other modes as tested.
