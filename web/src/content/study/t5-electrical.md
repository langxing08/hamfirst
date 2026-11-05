---
title: "Ham Radio T5 Electrical Principles Study Guide"
slug: "/study/technician/t5-electrical/"
description: "T5 electrical principles study guide: units, metric conversions, decibels, Ohm's Law, power, and series vs parallel circuits, with real exam questions."
---

# Ham Radio T5 Electrical Principles Study Guide

Subelement T5 is worth 4 of the 35 Technician exam questions, drawn from 50 pool questions in four groups (T5A-T5D). This is the math chapter — but it's middle-school math with three formulas, a metric-prefix ladder, and a two-line decibel cheat. Master it and you also gain the numbers you'll use in the shack every day.

## What This Chapter Tests

### T5A - Current, Voltage, and Units (11 pool questions)

Vocabulary first: current is the flow of electrons, measured in amperes; a difference in voltage causes electron flow; power is the rate at which electrical energy is used, measured in watts; frequency counts complete AC cycles per second, measured in hertz. Alternating current alternates between positive and negative directions. Metals conduct well because they have many free electrons; glass is a good insulator. And resistance opposes all types of current flow — the pool's answer is "all these choices are correct."

### T5B - Metric Conversions and Decibels (13 pool questions)

The biggest single group in T5 is unit shuffling: 1.5 amperes = 1500 milliamperes; 3000 milliamperes = 3 amperes; 1,500,000 hertz = 1500 kHz; 3.525 MHz = 3525 kHz; 28,400 kHz = 28.400 MHz; 2425 MHz = 2.425 GHz; one kilovolt = 1000 volts; one microvolt = one one-millionth of a volt; 500 milliwatts = 0.5 watts; 1,000,000 picofarads = 1 microfarad. Decibels have exactly three facts to memorize: doubling power (5 W to 10 W) is about 3 dB; quadrupling down (12 W to 3 W) is -6 dB; a tenfold increase (20 W to 200 W) is 10 dB.

### T5C - Reactance, Impedance, and Power (12 pool questions)

Capacitance is the ability to store energy in an electric field, measured in farads; inductance is the ability to store energy in a magnetic field, measured in henrys. Impedance — the opposition to AC current flow — is measured in ohms, same as resistance. Abbreviations: kilohertz is kHz, megahertz is MHz. DC power is P = I x E, and the exam runs it both directions: 13.8 V at 10 A delivers 138 watts; 12 V at 2.5 A is 30 watts; 120 watts from a 12-volt supply needs 10 amperes.

### T5D - Ohm's Law and Circuit Types (14 pool questions)

Ohm's Law in its three forms: I = E / R (current), E = I x R (voltage), R = E / I (resistance). Every calculation in this group is one division or multiplication — 90 volts pushing 3 amperes means 30 ohms; 12 volts across 8 ohms draws 1.5 amperes; 2 amperes through a 10-ohm resistor drops 20 volts. Then two structural facts: in a series circuit the current is always the same through all components; in a parallel circuit the voltage is always the same across all components.

## Formula and Value Quick Reference

| Quantity | Formula | Example |
|---|---|---|
| Power (watts) | P = I x E | 13.8 V x 10 A = 138 W |
| Current (amperes) | I = E / R | 120 V / 80 ohms = 1.5 A |
| Voltage (volts) | E = I x R | 2 A x 10 ohms = 20 V |
| Resistance (ohms) | R = E / I | 12 V / 1.5 A = 8 ohms |

| Metric step | Meaning |
|---|---|
| kilo (k) | x 1000 (1 kV = 1000 V) |
| milli (m) | / 1000 (1500 mA = 1.5 A) |
| micro (u) | / 1,000,000 (1 uV = 10^-6 V) |
| pico (p) | / 10^12 (10^6 pF = 1 uF) |

| Power change | Decibels |
|---|---|
| x 2 (5 W to 10 W) | +3 dB |
| / 4 (12 W to 3 W) | -6 dB |
| x 10 (20 W to 200 W) | +10 dB |

## The 5 Most Commonly Missed Concepts

1. **Metric prefix direction.** Going from amperes to milliamperes multiplies by 1000 (1.5 A = 1500 mA); going from milliamperes to amperes divides. Test-takers who blank on direction should anchor on one memorized pair each way: 1 kV = 1000 V and 1000 mA = 1 A.
2. **The pico-to-micro jump.** 1,000,000 picofarads = 1 microfarad trips people because it crosses six places at once. Write it as 10^6 pF = 10^6 x 10^-12 F = 10^-6 F.
3. **3 dB is doubling, not +3x.** The decibel questions recycle the same three anchors. Doubling = 3 dB, halving = 3 dB down, 10x = 10 dB — everything else on the exam is combinations.
4. **Impedance is ohms.** Farads, henrys, and ohms all appear in T5C, and the exam swaps them between questions. Capacitance-farad, inductance-henry, impedance-ohm — lock the pairs.
5. **Series vs parallel symmetry.** Same current through everything = series; same voltage across everything = parallel. Candidates flip them under time pressure; remember current has only one path in series, so it's the shared quantity.

## 5 Real Exam Questions With Explanations

**1. (T5B01)** How many milliamperes is 1.5 amperes?
A. 0.0000015 milliamperes
B. 0.0015 milliamperes
C. 1500 milliamperes
D. 1,500,000 milliamperes

Answer: C. "Milli" means thousandth, so an ampere is 1000 milliamperes. 1.5 x 1000 = 1500 mA. The wrong options are the micro and mega conversions.

**2. (T5C08)** What formula is used to calculate electrical power (P) in a DC circuit?
A. P = I x E
B. P = E / I
C. P = I2 x E
D. P = I / E

Answer: A. Power is current times voltage — watts = amperes x volts. The others are algebraically broken forms planted as distractors.

**3. (T5C09)** How much power is delivered by a voltage of 13.8 volts DC and a current of 10 amperes?
A. 138 watts
B. 0.7 watts
C. 23.8 watts
D. 3.8 watts

Answer: A. Straight multiplication: 13.8 x 10 = 138 watts — which is why a 13.8 V supply for a 100-watt-class radio needs serious current headroom.

**4. (T5D04)** What is the resistance of a circuit in which a current of 3 amperes flows when connected to 90 volts?
A. 3 ohms
B. 30 ohms
C. 1/30 ohm
D. 270 ohms

Answer: B. R = E / I = 90 / 3 = 30 ohms. Option D is the multiplication trap for people who forgot which form of Ohm's Law applies.

**5. (T5D13)** In which type of circuit is the current always the same through all components?
A. Series
B. Parallel
C. Resonant
D. Branch

Answer: A. Series has a single path, so every component carries the same current. Voltage divides among the components — that's the mirror-image fact for parallel circuits.

## Practice This Chapter

The T5 math is easy to understand and easy to fumble under exam pressure. Speed comes from repetition — after a few drills the conversions become reflex and each calculation takes seconds.

**[Practice T5 questions now]({CHAPTER_PRACTICE_URL})** — instant feedback on every answer, no sign-up needed to start.

Want to check your shack math the easy way? The {TOOL_URL:Ohm's Law calculator} runs the same P = I x E and E = I x R math for you.

## Frequently Asked Questions

**How many T5 questions are on the Technician exam?**
4 of the 35 exam questions, one from each group T5A through T5D, drawn from the 50-question pool effective July 1, 2026 — the largest math subelement on the exam.

**Is a calculator allowed on the Technician exam?**
Policies vary by exam session, so check with your VEC — but the T5 numbers are deliberately round. If you know the formulas cold, mental math is enough: every pool answer comes out even.

**Do I need Ohm's Law after the exam?**
Constantly. Sizing a power supply (will 13.8 V at 12 A run my radio?), estimating antenna-system losses, and fusing DC wiring are all the same three formulas. This chapter is the one piece of exam math you'll reuse every week.
