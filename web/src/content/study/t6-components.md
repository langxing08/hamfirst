---
title: "Ham Radio T6 Electronic Components Study Guide"
slug: "/study/technician/t6-components/"
description: "T6 components study guide: resistors, capacitors, diodes, transistors, schematics, transformers, and resonant circuits, with real exam questions."
---

# Ham Radio T6 Electronic Components Study Guide

Subelement T6 puts 4 of the 35 Technician exam questions on your test, drawn from 46 pool questions in four groups (T6A-T6D). This is the parts-identification chapter: what each component does, what its schematic symbol looks like, and which two parts team up to make a tuned circuit.

## What This Chapter Tests

### T6A - Passive Components and Batteries (11 pool questions)

Resistors oppose current flow in a DC circuit; a potentiometer is an adjustable resistor, and it's the classic volume control (it controls resistance). Capacitors store energy in an electric field — constructed as conductive surfaces separated by an insulator. Inductors store energy in a magnetic field and are typically a coil of wire. An SPDT switch switches a single circuit between one of two other circuits; an SPST is a simple single-pole single-throw on/off. Batteries: nickel-cadmium, lithium-ion, and lead-acid are all rechargeable (the pool answer is "all these choices are correct"), while carbon-zinc is not.

### T6B - Semiconductors (12 pool questions)

The diode allows current in only one direction; its electrodes are the anode and cathode, and the cathode lead is usually marked with a stripe on the package. Forward voltage drop is lower in some diode types than others (germanium versus silicon, for example). An LED emits light when forward current flows. Transistors are the multi-taskers: three regions of semiconductor material, usable as an electronic switch, and able to provide power gain. The bipolar junction transistor's electrodes are emitter, base, and collector; the field-effect transistor (FET) has gate, drain, and source. Gain in amplifiers is a ratio — the pool answer covers all the phrasings ("all these choices are correct").

### T6C - Schematic Diagrams (12 pool questions)

A schematic is an electrical diagram using standard component symbols, and what it accurately represents is component connections. About half of this group is "what is component N in figure T-1/T-2/T-3" — you'll see those figures at the exam, and the study pattern is symbol recognition: resistor (zigzag), variable resistor (zigzag with arrow), capacitor (parallel plates), variable inductor (coil with arrow), transistor, lamp, battery, transformer (paired coils), LED (diode with arrows), antenna. A handful of sessions with the figures makes these free points.

### T6D - Component Functions (11 pool questions)

A rectifier changes AC into a varying DC signal. A relay is an electrically-controlled switch. A voltage regulator controls the amount of voltage from a power supply. A transformer changes 120 V AC to a lower AC voltage. A meter displays an electrical quantity as a numeric value. An LED is the common visual indicator. An integrated circuit combines several semiconductors and other components in one package. Shielded wire prevents coupling of unwanted signals to or from the wire. The star fact: a capacitor combined with an inductor — in series or parallel — makes a resonant (tuned) circuit, the heart of every transmitter and receiver front end.

## Component Quick Reference

| Component | Function | Key detail |
|---|---|---|
| Resistor | Opposes current | Ohms |
| Potentiometer | Adjustable resistance | Volume control |
| Capacitor | Energy in electric field | Farads; with inductor = resonant circuit |
| Inductor | Energy in magnetic field | Coil of wire; henrys |
| Diode | One-way current | Anode/cathode; cathode striped |
| LED | Emits light on forward current | Visual indicator |
| BJT transistor | Switch/amplifier | Emitter, base, collector |
| FET | Switch/amplifier | Gate, drain, source |
| Rectifier | AC to varying DC | Diode circuit |
| Relay | Electrically-controlled switch | - |
| Transformer | AC voltage change | 120 V AC to lower AC |
| Regulator | Controls supply voltage | - |
| Integrated circuit | Many components, one package | - |

## The 5 Most Commonly Missed Concepts

1. **Energy storage pairs get swapped.** Capacitor = electric field; inductor = magnetic field. The exam flips them constantly. Anchor trick: a capacitor's plates look like they'd hold charge between them (electric field); an inductor is a coil, and coils make electromagnets (magnetic field).
2. **Transistor electrode sets.** BJT is emitter-base-collector; FET is gate-drain-source. Questions give one electrode set and ask for the transistor type — mixed-up lists are the primary wrong answers.
3. **Resonant circuit = L + C.** Only inductor-plus-capacitor makes a tuned circuit. Resistors, potentiometers, and zeners appearing in the options are distractors — and the pairing works in series or in parallel.
4. **Rectifier vs. transformer.** The transformer changes AC voltage (still AC); the rectifier converts AC to (varying) DC. Candidates who blur "power supply parts" into one lump miss which does which.
5. **"All these choices are correct" appears twice in T6.** Rechargeable chemistries and amplifier gain both use it legitimately. Evaluate each option on its own merits before rejecting the combination.

## 5 Real Exam Questions With Explanations

**1. (T6A02)** What type of component is often used as an adjustable volume control?
A. Fixed resistor
B. Power resistor
C. Potentiometer
D. Transformer

Answer: C. A potentiometer is a resistor with a movable wiper — turn the knob and the resistance (and thus audio level) changes. Fixed and power resistors don't adjust.

**2. (T6B02)** What electronic component allows current to flow in only one direction?
A. Resistor
B. Fuse
C. Diode
D. Driven element

Answer: C. The diode's one-way valve action is the basis of rectifiers, detectors, and reverse-polarity protection — the striped cathode end marks where current flows *out*.

**3. (T6B05)** What type of transistor has a gate, drain, and source?
A. Varistor
B. Field-effect
C. Hall-effect
D. Bipolar junction

Answer: B. Gate, drain, source = FET. If you see emitter, base, collector instead, that's the bipolar junction transistor.

**4. (T6D01)** Which of the following devices or circuits changes an alternating current into a varying direct current signal?
A. Transformer
B. Rectifier
C. Amplifier
D. Reflector

Answer: B. Rectification is exactly this conversion — after which a filter and regulator smooth the varying DC into clean supply voltage. The transformer only scales AC.

**5. (T6D08)** Which of the following is combined with an inductor to make a resonant circuit?
A. Resistor
B. Zener diode
C. Potentiometer
D. Capacitor

Answer: D. An inductor-capacitor pair (series or parallel) resonates at one frequency — the LC "tank" that selects your operating frequency in transmitters and receivers.

## Practice This Chapter

Component questions are pure recognition, and recognition is built by repetition with feedback — exactly what a chapter drill provides. Two or three focused sessions usually takes T6 from shaky to automatic.

**[Practice T6 questions now]({CHAPTER_PRACTICE_URL})** — instant feedback on every answer, no sign-up needed to start.

## Frequently Asked Questions

**How many T6 questions are on the Technician exam?**
4 of the 35 exam questions, one from each group T6A through T6D, drawn from the 46-question pool effective July 1, 2026.

**Will the exam figures (T-1, T-2, T-3) be provided?**
Yes — the schematic figures are part of the official question pool and are provided at the exam session, printed with the questions that reference them. You don't need to memorize the figures, just be fluent reading the symbols.

**Do I need to know component values or ratings for T6?**
No — this subelement is qualitative. What a part does, what its electrodes are called, and what its symbol looks like. The numeric side of electronics lives in T5 (units and Ohm's Law).
