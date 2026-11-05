---
title: "Ham Radio T4 Amateur Radio Practices Study Guide"
slug: "/study/technician/t4-practices/"
description: "T4 study guide: station setup, DC power wiring, digital mode connections, transceiver controls, and DMR basics, with real 2026-2030 exam questions."
---

# Ham Radio T4 Amateur Radio Practices Study Guide

Subelement T4 is the smallest chapter on the Technician exam — just 2 of the 35 questions, drawn from 23 pool questions in two groups (T4A-T4B). It's all practical station-building: wiring power, connecting a computer for digital modes, and knowing what the knobs on your radio actually do.

## What This Chapter Tests

### T4A - Station Setup (12 pool questions)

This group covers how the pieces of a station connect. A typical 50-watt output mobile FM transceiver needs a power supply rated around 13.8 volts at 12 amperes. DC power connections use short, heavy-gauge wire to minimize voltage drop when transmitting. In a vehicle, the mobile transceiver's negative power return connects at the 12-volt battery chassis ground. For bonding at RF, flat copper strap is the preferred conductor. An RF power meter belongs in the feed line between the transmitter and the antenna, and when you buy an SWR meter, match it to the frequency and power level you'll measure. Digital modes need a computer-radio interface carrying three signals: receive audio, transmit audio, and transmitter keying — so for FT8, the transceiver's audio input and output connect to the audio output and input of a computer running the FT8 software. A digital mode hotspot lets nearby transceivers reach a digital voice or data network. Battery runtime comes from dividing the ampere-hour rating by the equipment's average current draw. An electronic keyer is a device that assists in manual sending of Morse code.

### T4B - Operating Controls (11 pool questions)

Know what each control does — and what symptom matches which misadjustment. Excessive microphone gain on SSB causes distorted transmitted audio. A slightly off-frequency FM signal sounds distorted on receive, and a weak FM signal gets through when you set the squelch threshold so the receiver audio is on all the time. If the voice pitch of an SSB station answering your CQ seems too high or low, adjust the RIT (Receiver Incremental Tuning) or Clarifier. You can enter a frequency with the keypad or the VFO knob; the scanning function tunes through a range of frequencies checking for activity. Selectable receiver filter bandwidths reduce noise or interference when the bandwidth matches the mode — 2400 Hz gives the best signal-to-noise ratio for SSB reception. Digital voice systems round out the group: a DMR "code plug" is configuration data loaded onto your radio so it can access repeaters and talkgroups; a specific group of stations is selected by entering the group's identification code; and a D-STAR transceiver must have your call sign programmed into it before you transmit.

## The 5 Most Commonly Missed Concepts

1. **Voltage drop, not impedance matching.** The reason for short, heavy DC power wires is to minimize voltage drop when transmitting — transmit current is high, and thin long wires sag the supply voltage. Options about impedance match or radiative losses are distractors.
2. **RIT fixes pitch, not the other station.** When a returning SSB signal sounds too high or low, it's usually a small offset between the two radios. The RIT/Clarifier shifts your receive only — no need to retune your transmit frequency.
3. **The three digital-mode signals.** Receive audio, transmit audio, and PTT keying — exam items keep recombining these three. Remember that the transceiver's audio *input* goes to the computer's audio *output*, and vice versa.
4. **Flat strap for RF bonding.** At radio frequencies, current flows on the conductor's surface, so a wide flat copper strap beats round wire or coax braid for bonding station grounds.
5. **Squelch setting for weak signals.** Intuition says open the squelch to hear more — and that's exactly right: threshold set so audio is on all the time lets weak FM through that a tight squelch would mute.

## 5 Real Exam Questions With Explanations

**1. (T4A03)** Why are short, heavy-gauge wires used for a transceiver’s DC power connection?
A. To minimize voltage drop when transmitting
B. To provide a close match to the power supply output impedance
C. To avoid RF interference
D. To minimize radiative losses in the power cable

Answer: A. A 50-watt radio can pull over 10 amperes on transmit. Short, thick wire keeps resistance — and therefore voltage drop — low enough that the radio stays inside its operating range.

**2. (T4A08)** Which of the following conductors is preferred for bonding at RF?
A. Copper braid removed from coaxial cable
B. Copper-clad steel wire
C. Twisted-pair cable
D. Flat copper strap

Answer: D. RF current rides on the surface of a conductor, so surface area is what matters. Flat copper strap has far more skin than an equivalent round wire.

**3. (T4B01)** What is the effect of excessive microphone gain on SSB transmissions?
A. Frequency instability
B. Distorted transmitted audio
C. Increased SWR
D. Sideband inversion

Answer: B. Overdriving the microphone amplifier clips your audio — the same "talking too loudly" distortion that drops voice peaks on FM. Your signal sounds splattery and harsh to other stations.

**4. (T4B06)** Which of the following controls could be used if the voice pitch of a single-sideband signal returning to your CQ call seems too high or low?
A. The AGC or limiter
B. The bandwidth selection
C. The tone squelch
D. The RIT or Clarifier

Answer: D. RIT shifts your receive frequency a few hundred hertz without moving your transmit frequency — exactly the fix for an off-pitch station calling you.

**5. (T4B07)** What is a DMR “code plug”?
A. An adapter cable used to connect a DMR radio to a computer for internet access
B. Configuration data loaded onto your radio to access repeaters and talkgroups
C. An upgrade to DMR programming software provided by the radio manufacturer to accommodate new radio models
D. A Coder-Decoder (CODEC) that converts analog voice data to DMR digital data and vice versa

Answer: B. A code plug is the radio's whole configuration file — frequencies, color codes, talkgroups, contacts. Despite the name, it's data, not a physical part.

## Practice This Chapter

T4 is only two exam questions, but they're two of the easiest points on the test once you've matched each symptom to its control. A single focused drill usually locks this chapter in.

**[Practice T4 questions now]({CHAPTER_PRACTICE_URL})** — instant feedback on every answer, no sign-up needed to start.

## Frequently Asked Questions

**How many T4 questions are on the Technician exam?**
2 of the 35 exam questions, one each from groups T4A and T4B, drawn from the 23-question pool effective July 1, 2026. It's the smallest subelement on the exam.

**Will I really need to know DMR and D-STAR as a new Technician?**
Only at the level tested here — what a code plug and talkgroup are, and that D-STAR needs your call sign programmed in. You can go years without touching digital voice, or dive in on day one; either way the exam-level facts are these.

**Why does FM sound distorted when slightly off frequency?**
FM demodulators are built to recover audio from a signal centered in the receiver's passband. Tune a kilohertz or two off and the discriminator no longer sees a centered signal, so the recovered audio comes out garbled — a quick nudge of the VFO or the RIT cleans it up.
