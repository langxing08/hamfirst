---
title: "Ham Radio T9 Antennas and Feed Lines Study Guide"
slug: "/study/technician/t9-antennas/"
description: "T9 antennas and feed lines study guide: dipole patterns, gain, coax impedance, SWR, tuners, and connectors, with real 2026-2030 exam questions."
---

# Ham Radio T9 Antennas and Feed Lines Study Guide

Subelement T9 puts 2 of the 35 Technician exam questions on your test, drawn from 23 pool questions in two groups (T9A-T9B). It's a small chapter with outsized real-world value — your antenna and feed line decide more of your station's performance than your radio does.

## What This Chapter Tests

### T9A - Antennas (11 pool questions)

A beam antenna concentrates signals in one direction, and the Yagi offers the greatest gain of the antenna types in the pool. Antenna gain is the increase in signal strength in a specified direction compared to a reference antenna — gain doesn't create power, it redirects it. Antenna polarization is described by the orientation of the electric field. The half-wave dipole radiates strongest broadside to the antenna, not off the ends. Resonance moves with length: shortening a dipole increases its resonant frequency, and loading — electrically lengthening an antenna by inserting inductors in the radiating elements — is how short antennas pretend to be long ones. Practical VHF facts: a 19-inch vertical on 2 meters is a resonant quarter wave; a 5/8-wavelength whip has more gain than a 1/4-wave for mobile use; the rubber duck on a handheld has low efficiency compared to a full-sized quarter-wave; and using a handheld inside a vehicle without an external antenna means the vehicle's shielding reduces your signal. Two easy wins for a new licensee follow directly from those facts: swapping the rubber duck for a longer after-market whip, and adding an external magnetic-mount antenna for the car, are the cheapest signal improvements you can buy.

### T9B - Feed Lines (12 pool questions)

Coax is the most common amateur feed line because it's easy to use and requires few special installation considerations, and the standard impedance is 50 ohms. SWR is a measure of how well a load is matched to a transmission line. An antenna tuner (coupler) matches the antenna system impedance to the transceiver's output impedance — it doesn't fix the antenna, it fixes the match the radio sees. Loss facts: loss in coax increases as frequency increases, RG-213 has less loss than RG-58 at a given frequency, and air-insulated hardline has the lowest loss of all. Sources of feed line loss include several culprits ("all these choices are correct"), and erratic SWR changes point to a loose connection in the antenna or feed line. Connectors: PL-259s are common at HF and VHF; the Type N connector is the suitable choice above 400 MHz; and outdoor connectors should all be taped for weather protection.

## The 5 Most Commonly Missed Concepts

1. **Dipole radiation direction.** Strongest broadside — perpendicular to the wire — with a null off the ends. Intuition says signals fly off the wire's tips; physics says the opposite, and the exam checks it directly.
2. **Shortening raises frequency.** Shorter antenna = higher resonant frequency (wavelength and physical length go together). Lengthening or adding loading coils lowers it — that's why loading coils let compact antennas act longer, not shorter.
3. **An antenna tuner tunes the match, not the antenna.** It sits at the radio and matches impedance so the transmitter sees 50 ohms. The antenna itself is unchanged, and feed line losses remain.
4. **The loss hierarchy.** Hardline (air dielectric) beats RG-213 beats RG-58, and every coax loses more as frequency climbs. Candidates remember "bigger cable, less loss" but forget the frequency dependence.
5. **Connectors by frequency.** PL-259 is fine through VHF, but above 400 MHz the Type N is the right answer — it's also the weatherproof-friendly choice. Mixing these two up is the classic T9B miss.

## 5 Real Exam Questions With Explanations

**1. (T9A05)** Which of the following increases the resonant frequency of a dipole antenna?
A. Lengthening it
B. Inserting coils in series with radiating wires
C. Shortening it
D. Adding capacitive loading to the ends of the radiating wires

Answer: C. Resonant frequency is inversely related to length — shorter antenna, higher frequency. Lengthening it or adding loading either way moves resonance downward.

**2. (T9A10)** In which direction does a half-wave dipole antenna radiate the strongest signal?
A. Equally in all directions
B. Off the ends of the antenna
C. In the direction of the feed line
D. Broadside to the antenna

Answer: D. A dipole's pattern looks like a figure-8 seen from above: strongest perpendicular to the wire, weakest off the ends. Orient your antenna broadside to the stations you want.

**3. (T9B02)** What is the most common impedance of coaxial cables used in amateur radio?
A. 8 ohms
B. 50 ohms
C. 600 ohms
D. 12 ohms

Answer: B. Amateur gear is built around 50-ohm coax (RG-8, RG-58, RG-213, LM-400). The 75-ohm cable in the options is what cable TV uses.

**4. (T9B04)** What is the major function of an antenna tuner (antenna coupler)?
A. It matches the antenna system impedance to the transceiver's output impedance
B. It helps a receiver automatically tune in weak stations
C. It allows an antenna to be used on both transmit and receive
D. It automatically selects the proper antenna for the frequency band being used

Answer: A. The tuner is an impedance-matching device between the antenna system and the radio. Your SWR at the antenna doesn't change — the radio just sees a good match.

**5. (T9B11)** Which of the following types of feed line has the lowest loss?
A. 50-ohm flexible coax
B. Multi-conductor unbalanced cable
C. Air-insulated hardline
D. 75-ohm flexible coax

Answer: C. Air is a near-lossless dielectric, so air-insulated hardline beats any flexible coax — which is why it's the choice for long runs and VHF/UHF installations where every fraction of a dB counts.

## Practice This Chapter

Antenna questions are visual — patterns, directions, lengths — and they respond fast to drill. Two sessions on this chapter's 23 questions usually takes it to 100%.

**[Practice T9 questions now]({CHAPTER_PRACTICE_URL})** — instant feedback on every answer, no sign-up needed to start.

Building a dipole? The {TOOL_URL:dipole calculator} works out the wire lengths for your target frequency using the same quarter-wave math behind the 19-inch 2-meter vertical.

## Frequently Asked Questions

**How many T9 questions are on the Technician exam?**
2 of the 35 exam questions, one each from groups T9A and T9B, drawn from the 23-question pool effective July 1, 2026.

**Why is a 19-inch antenna resonant on 2 meters?**
A quarter wave at 146 MHz is about 19 inches (using the 300/MHz formula, a full wave is roughly 78 inches, and a quarter of that is about 19.5 inches). That quarter-wave vertical is the standard mobile and handheld antenna.

**Do I need an antenna tuner as a new Technician?**
Usually not. Tuners matter mostly for HF antennas used on multiple bands. A resonant VHF/UHF antenna — a vertical, a dipole, or a J-pole — matched with good 50-ohm coax needs no tuner at all. Where a tuner earns its shelf space is when you upgrade and start feeding one HF wire antenna on several bands it wasn't cut for.
