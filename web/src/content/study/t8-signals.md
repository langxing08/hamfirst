---
title: "Ham Radio T8 Signals and Emissions Study Guide"
slug: "/study/technician/t8-signals/"
description: "T8 signals study guide: SSB vs FM bandwidth, satellites and Doppler, contesting, and digital modes like FT8 and APRS, with real 2026-2030 exam questions."
---

# Ham Radio T8 Signals and Emissions Study Guide

Subelement T8 contributes 4 of the 35 Technician exam questions, drawn from 47 pool questions in four groups (T8A-T8D). It's the modes-and-activities chapter: which modulation goes where, how satellites work, and the alphabet soup of digital operating.

## What This Chapter Tests

### T8A - Modulation Modes and Bandwidth (12 pool questions)

Single sideband is a form of amplitude modulation, and SSB is the voice mode of choice for long-distance weak-signal work on VHF and UHF because SSB signals have narrower bandwidth than FM. FM (or PM) is the modulation used for VHF/UHF voice repeaters and VHF packet. Sideband convention: upper sideband on 10-meter HF, VHF, and UHF. Bandwidth numbers to memorize: CW is narrowest at about 150 Hz, SSB voice about 3 kHz, FM voice on VHF repeaters 10-15 kHz, and AM fast-scan TV about 6 MHz. FM's disadvantage versus SSB: only one signal can be received at a time (the capture effect).

### T8B - Amateur Satellites (12 pool questions)

Doppler shift is the observed change in signal frequency caused by relative motion between the satellite and your Earth station. A satellite beacon is a transmission from the satellite containing status information — its telemetry reports the health and status of the satellite, and anyone may receive it. Tracking programs take Keplerian elements as inputs. U/V mode means uplink on 70 centimeters and downlink on 2 meters. LEO means Low Earth Orbit, a period of around 100 minutes. Spin fading comes from rotation of the satellite and its antennas. Uplink etiquette: excessive effective radiated power blocks access by other users, and on a linear transponder your downlink signal strength should be about the same as the beacon. Several items here use "all these choices are correct."

### T8C - Operating Activities (11 pool questions)

Radio direction finding locates sources of noise interference or jamming, and a directional antenna is the tool for a hidden transmitter hunt. Contesting means contacting as many stations as possible in a specified period; good contest practice sends only the minimum information needed for identification and the contest exchange. A grid locator is a letter-number designator assigned to a geographic location. Internet linking: VoIP delivers voice over the internet digitally; IRLP connects amateur systems like repeaters via the internet, with over-the-air access to nodes using DTMF signals; EchoLink lets a station transmit through a repeater without using a radio to initiate, but first you must register your call sign and provide proof of license. A gateway is a station that connects other amateur stations to the internet.

### T8D - Digital and Non-Voice Modes (12 pool questions)

CW is another name for a Morse code transmission. FT8 is a digital mode capable of low signal-to-noise operation; the WSJT-X suite supports a range of activities. PSK means Phase Shift Keying. DMR time-multiplexes two digital voice signals on a single 12.5 kHz repeater channel. APRS carries position, weather, and other data and provides real-time tactical digital communications with station locations on a map. Packet radio, digital modes generally, WSJT activities, and APRS data types all use "all these choices are correct" answers. ARQ is an error correction method where the receiving station detects errors and requests retransmission. NTSC is an analog fast-scan color TV signal, and a mesh network is an amateur data network using commercial Wi-Fi equipment with modified firmware.

## The 5 Most Commonly Missed Concepts

1. **The bandwidth ladder.** CW 150 Hz < SSB 3 kHz < FM 10-15 kHz < fast-scan TV 6 MHz. Candidates mix SSB and FM numbers; anchor on SSB being about a third of a voice channel and FM being several times wider.
2. **USB on 10 meters and up.** The convention on 10-meter HF, VHF, and UHF is upper sideband (lower sideband belongs to the lower HF bands below 10 meters, which is General-class territory).
3. **Doppler is frequency, not orbit.** Doppler shift changes the *frequency* you hear because of relative motion. Options about orbit changes or cross-band modes describe other satellite facts.
4. **Satellite uplink power is a shared resource.** On a linear transponder, running excess ERP doesn't just boost you — it blocks access by other users. The benchmark is matching the beacon on the downlink.
5. **"All these choices are correct" is everywhere in T8.** It's the right answer on tracking programs, satellite modes, digital modes, APRS data, packet contents, and WSJT activities. Don't pattern-match it as always wrong — or always right; verify each option.

## 5 Real Exam Questions With Explanations

**1. (T8A05)** Which of the following signal types has the narrowest bandwidth?
A. FM voice
B. SSB voice
C. CW
D. Slow-scan TV

Answer: C. A CW signal is a carrier keyed on and off — about 150 Hz, versus roughly 3 kHz for SSB and 10-15 kHz for FM voice. That efficiency is why CW works when nothing else does.

**2. (T8A06)** Which sideband is normally used for 10-meter HF, VHF, and UHF single-sideband communications?
A. Upper sideband
B. Lower sideband
C. Suppressed sideband
D. Inverted sideband

Answer: A. USB is the convention at 10 meters and above. Lower sideband is used on the lower HF bands — a fact you'll need when you upgrade to General.

**3. (T8B07)** What is Doppler shift in reference to satellite communications?
A. A change in the satellite orbit
B. A mode where the satellite receives signals on one band and transmits on another
C. An observed change in signal frequency caused by relative motion between the satellite and Earth station
D. A special digital communications mode for some satellites

Answer: C. A LEO satellite moves fast enough that the received frequency drifts several kilohertz during a pass — you tune to compensate, which is why satellite operating means riding the VFO knob.

**4. (T8C05)** What is a grid locator?
A. A letter-number designator assigned to a geographic location
B. A letter-number designator assigned to an azimuth and elevation
C. An instrument for locating faults in power amplifiers
D. An instrument for radio direction finding

Answer: A. Grid locators (like FN31 or CM87) divide the world into letter-number squares — the standard exchange for VHF contesting and many awards.

**5. (T8D02)** What is FT8?
A. A wideband FM voice mode
B. A digital mode capable of low signal-to-noise operation
C. An eight-channel multiplex mode for FM repeaters
D. A digital slow-scan TV mode with forward error correction and automatic color compensation

Answer: B. FT8 decodes signals buried far below what your ear can detect, which is why it dominates weak-signal HF operating today. Expect 15-second transmit cycles and computer control.

## Practice This Chapter

T8 facts are discrete and repeatable — bandwidth numbers, sideband conventions, satellite terms. That makes them perfect for spaced chapter drills: miss one, see why, and it sticks.

**[Practice T8 questions now]({CHAPTER_PRACTICE_URL})** — instant feedback on every answer, no sign-up needed to start.

## Frequently Asked Questions

**How many T8 questions are on the Technician exam?**
4 of the 35 exam questions, one from each group T8A through T8D, drawn from the 47-question pool effective July 1, 2026.

**Do I need to know Morse code for the Technician license?**
No Morse code test has existed since 2007. CW appears in the pool as a mode — knowing its 150 Hz bandwidth and that "CW" means Morse code transmissions is enough.

**Which digital mode should a new Technician try first?**
FT8 needs only a radio, a computer, and an audio interface, and it works even with a modest antenna — though as a Technician your HF digital space is limited, so VHF/UHF packet, APRS, or DMR via a hotspot are also great first steps.
