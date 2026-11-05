---
title: "Ham Radio T7 Practical Circuits Study Guide"
slug: "/study/technician/t7-safety/"
description: "T7 practical circuits study guide: receivers, mixers, SWR, dummy loads, test instruments, soldering, and RFI fixes, with real 2026-2030 exam questions."
---

# Ham Radio T7 Practical Circuits Study Guide

Subelement T7 carries 4 of the 35 Technician exam questions, drawn from 44 pool questions in four groups (T7A-T7D). This chapter connects the parts from T6 into working equipment, then teaches you to measure and troubleshoot it — SWR, dummy loads, multimeters, and the neighbor's TV.

## What This Chapter Tests

### T7A - Station Equipment and Radio Circuits (11 pool questions)

A transceiver combines a receiver and transmitter in one box. Sensitivity is the ability to detect the presence of a signal; selectivity is the ability to discriminate between multiple signals — don't swap them. A mixer converts a signal from one frequency to another; an oscillator generates a signal at a specific frequency; the VFO circuit sets the receive and transmit frequency. A transverter converts a transceiver's RF input and output to another band; an RF power amplifier added to the output increases transmitted power, and the mode switch on some VHF amplifiers simply sets it for proper operation in the selected mode. Combining speech with an RF carrier is modulation, and the PTT input switches the transceiver from receive to transmit when grounded.

### T7B - Troubleshooting and RFI (11 pool questions)

If told your FM transceiver is over-deviating, talk farther away from the microphone. A broadcast receiver picking up your signal is failing to reject strong signals outside its band — its problem, often fixed by a filter at the affected receiver's antenna input. Interference has many causes (the pool's answer: all these choices are correct), and the neighbor playbook matters: first make sure your own station is functioning properly and doesn't interfere with your own radio or TV; for cable TV interference, check that all feed line coax connectors are installed properly. A band-reject filter at your receiver cuts interference from a nearby commercial FM station. High SWR can cause low RF power output from a solid-state transceiver. Distorted audio through a repeater can have several causes (again "all these choices are correct"), and a clip-on ferrite choke on the microphone cable can cure distorted voice caused by RF feeding back into the transmitter.

### T7C - SWR, Feed Lines, and Dummy Loads (11 pool questions)

A dummy load prevents transmitting signals over the air when making tests — typically a 50-ohm non-inductive resistor on a heat sink. An SWR of 1:1 is a perfect impedance match; 4:1 indicates an impedance mismatch. Solid-state transmitters fold back output power as SWR rises to protect the RF output amplifier transistors. Power lost in a feed line is converted into heat. A directional wattmeter can measure SWR; an antenna analyzer determines whether an antenna is resonant at the desired frequency. Coax care: moisture contamination causes cable failure, UV-resistant jackets matter because sunlight damage lets water in, and foam-dielectric cable has less loss per foot than solid dielectric.

### T7D - Test Instruments and Soldering (11 pool questions)

A voltmeter measures electric potential, connected in parallel with the component; an ammeter measures current, connected in series; an ohmmeter measures resistance by applying a small current and measuring the resulting voltage. Measuring in-circuit resistance requires the circuit to be unpowered, and attempting to measure voltage while on the resistance setting can damage the multimeter. Across a large discharged capacitor an ohmmeter reads increasing resistance with time as the meter's current charges the capacitor. Soldering: never use acid-core solder for electronics (rosin-core only), and a cold tin-lead joint looks rough or lumpy.

## Numbers and Values Quick Reference

| Measurement | Value / rule |
|---|---|
| Perfect SWR | 1:1 |
| SWR 4:1 | Impedance mismatch |
| Solid-state foldback | Protects output transistors as SWR rises |
| Feed line loss | Becomes heat |
| Dummy load | 50-ohm non-inductive resistor on heat sink |
| Voltmeter connection | In parallel |
| Ammeter connection | In series |
| Ohmmeter rule | Circuit not powered |
| Cold solder joint | Rough or lumpy surface |
| Electronics solder | Rosin core, never acid core |

## The 5 Most Commonly Missed Concepts

1. **Sensitivity vs. selectivity.** Sensitivity = detects weak signals (hearing them at all); selectivity = separates signals (telling them apart). The exam swaps the definitions between questions, so read which one is being asked.
2. **SWR 1:1, not zero.** A perfect match reads 1:1 — the ratio of forward to reflected power with nothing reflected. "Zero" and "50:50" are planted wrong answers.
3. **Why transmitters fold back.** It's protection for the output transistors, not a power-saving feature. High SWR means reflected power coming back to the amplifier, and solid-state finals are fragile.
4. **Meter connection modes.** Voltage in parallel, current in series, resistance only with power off. The damage scenario — voltage measured on the resistance setting — is the most-tested single fact in T7D.
5. **The over-deviation fix is behavioral.** Over-deviating on FM means too much audio — and the pool's answer is to talk farther from the microphone, not to adjust a radio setting. Don't overthink it.

## 5 Real Exam Questions With Explanations

**1. (T7A01)** Which term describes the ability of a receiver to detect the presence of a signal?
A. RF gain
B. Sensitivity
C. Selectivity
D. Total Harmonic Distortion

Answer: B. Sensitivity is about weak-signal detection. Selectivity — the neighboring concept — is about rejecting signals next to the one you want.

**2. (T7A03)** Which of the following is used to convert a signal from one frequency to another?
A. Phase splitter
B. Mixer
C. Inverter
D. Amplifier

Answer: B. Mixers multiply two signals to produce sum and difference frequencies — the frequency-conversion step at the heart of every superheterodyne receiver.

**3. (T7B04)** Which of the following might be the cause of low RF power output from a solid-state transceiver?
A. Poor amplifier noise figure
B. Poor amplifier linearity
C. Low SWR
D. High SWR

Answer: D. When SWR climbs, the transceiver folds back power to protect its output transistors — so surprisingly low output often points to an antenna or feed line problem, not the radio.

**4. (T7C04)** What reading on an SWR meter indicates a perfect impedance match between the antenna and the feed line?
A. 50:50
B. Zero
C. 1:1
D. Full Scale

Answer: C. Equal forward and zero reflected power gives a ratio of 1 to 1. Any higher ratio means some power is reflecting back down the line.

**5. (T7D06)** Which of the following can damage a multimeter?
A. Attempting to measure resistance using the voltage setting
B. Failing to connect one of the probes to ground
C. Attempting to measure voltage when using the resistance setting
D. Not allowing it to warm up properly

Answer: C. On the resistance setting the meter is a current source with low internal impedance — placing it across a live voltage circuit can destroy it. Voltage on the volts setting is harmless; it's the mismatch that kills.

## Practice This Chapter

T7 is where troubleshooting intuition starts, and its questions follow a small number of patterns (definition swaps, connection rules, RFI sequences). Drill the chapter and those patterns become recognizable on sight.

**[Practice T7 questions now]({CHAPTER_PRACTICE_URL})** — instant feedback on every answer, no sign-up needed to start.

## Frequently Asked Questions

**How many T7 questions are on the Technician exam?**
4 of the 35 exam questions, one from each group T7A through T7D, drawn from the 44-question pool effective July 1, 2026.

**What SWR should I actually worry about in the shack?**
The pool's perfect match is 1:1, but real antenna systems at 2:1 or below are generally considered healthy. The exam fact to remember is the mechanism: high SWR causes foldback and lost power becomes heat in the feed line.

**Do I need to buy an antenna analyzer to pass or operate?**
No — the exam only asks what an analyzer does (determine if an antenna is resonant at the desired frequency). A basic SWR meter or directional wattmeter covers getting started; analyzers are a convenience purchase later.
