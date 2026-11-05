---
title: "How to Receive ISS SSTV Images from Space"
slug: "/study/iss-sstv/"
description: "Receive picture transmissions from the International Space Station with a $30 handheld and a free app: the frequency, the gear, pass timing, decoding, and how to earn an ARISS certificate — no license required."
---

# How to Receive ISS SSTV Images from Space

The International Space Station periodically transmits pictures down to Earth using Slow Scan TV (SSTV), and you can receive them with a cheap handheld radio and a free phone app. No license needed — receiving amateur signals is legal for anyone in the United States and most countries; a license is only required to transmit. [FACT-CHECK: reception rules for readers outside the US vary slightly] This guide covers the frequency, the gear, pass timing, decoding, and what to do with your image.

## What ISS SSTV actually is

SSTV is an old ham technique for sending still pictures over voice channels: the image is encoded as audio tones, transmitted one horizontal line at a time, and rebuilt by decoder software on the receiving end. It is slow — a single frame takes roughly two minutes — which is why it fits inside a normal voice channel and works with the simplest equipment.

Several times a year, the volunteer team behind Amateur Radio on the International Space Station (ARISS) switches on an SSTV transmitter aboard the station — historically the Russian segment, callsign RSØISS — and sends a series of about 12 commemorative images over several days, one image at a time in a repeating cycle: roughly 2 minutes transmitting, 2 minutes paused, next image. [FACT-CHECK: cycle timing and image count vary slightly per event] Anyone on Earth within the station's radio footprint during a pass can receive them.

The images themselves are the prize: crew photos, space milestones, student artwork, anniversary collages. It is a genuine "signal from space hitting your antenna" moment, which makes it one of the best gateways into ham radio there is.

## Frequency and mode: check each event's announcement

Two configurations have been used, and this is the single most common way people miss the event entirely — so read this part twice:

- **The classic setup:** 145.800 MHz FM, using the PD120 or PD180 SSTV mode. This ran for years and most guides online still assume it.
- **Recent events:** some 2025–2026 events transmitted on **437.550 MHz FM using Robot36 mode** instead, with larger Doppler shift to account for. [FACT-CHECK: which frequency the next event will use — ARISS decides per event]

The authoritative source is the ARISS announcement for the specific event — on ariss.org's "Upcoming SSTV events" page and in ARISS/AMSAT news releases. Never assume; a 30-second check of the current announcement tells you the frequency, mode, start time, and stop time in UTC.

A note on Doppler: the station moves fast enough that the signal drifts a few kHz during a pass — around ±3.5 kHz at 145.8 MHz and three times that up at 437.55 MHz. [FACT-CHECK: exact Doppler figures] On wide FM with a decent pass you can often ignore it; if decodes fail on a UHF event, retune slightly in steps during the pass (start high, end low).

## Gear at three budgets

| Setup | Rough cost | Notes |
|-------|-----------|-------|
| Cheap VHF handheld + phone app | $25–60 radio, $0–3 app | The cheapest reliable route for 145.8 MHz events |
| RTL-SDR dongle + computer | $25–40 | Flexible, sees UHF events well, slightly steeper learning curve |
| A ham handheld you already own | $0 | If you're licensed or have gear, you need nothing new |

[FACT-CHECK: street prices fluctuate; check current listings]

**The cheapest route** is a basic VHF/UHF handheld (the same $25–60 radios entry-level hams buy for repeaters) feeding a free SSTV decoder app on your phone. You connect the radio's speaker to the phone's microphone — many people just hold the phone's mic near the radio speaker and it decodes fine, no cable required. The stock "duck" antenna that ships with these radios works for high passes during an active event; a $15–20 after-market whip noticeably improves marginal passes.

**The RTL-SDR route** costs about the same but runs the decode on a laptop with free software, shows you the signal on a waterfall so you can see the SSTV frame as it arrives, and tunes anywhere — including the 437.55 MHz events some handhelds handle poorly. The tradeoff is software setup: drivers, an SDR program, and an SSTV decoder running alongside.

**If you already own a radio**, you need nothing but decoder software. Any VHF-capable handheld or mobile rig covers 145.8 MHz; UHF coverage handles the alternate frequency.

One antenna truth regardless of rig: SSTV from the ISS needs no special antenna for high passes, but a pass below roughly 25–30° elevation gives you a weak, Doppler-smeared signal that decodes badly. Wait for the high ones.

## Knowing when to listen

The ISS orbits Earth roughly every 90 minutes, so you get several passes a day — but each pass lasts only 6–10 minutes at best, and only passes over your location count. Your job is to pick the high-elevation passes during an active event window.

1. **Confirm an event is running.** Check ARISS's upcoming-events page or the latest ARISS/AMSAT news release for start/stop times in UTC, the frequency, and the mode. Events typically run 4–6 days, several times a year — there is no fixed calendar, so checking before you plan an evening around it is essential. [FACT-CHECK: cadence and duration vary by event]
2. **Get pass times for your location.** Free tracking sites — Heavens Above and N2YO are the two most used — and free pass-tracker apps give you pass times, maximum elevation, and direction after you enter your location. Pick passes peaking above 40° where possible.
3. **Set up 10 minutes early.** Radio on, frequency set, decoder app running and listening. Signals from the station appear suddenly as it rises above the horizon — often already decodable on the first minute of a good pass.

During an active event, one high pass usually captures a complete image: the 2-minute-on cycle means a 6-minute pass typically catches at least one full frame.

## Decoding: three steps

**Step 1 — get the decoder.** On Windows, MMSSTV is the long-standing free standard, with auto mode detection. On Android, the Robot36 app decodes SSTV from the phone's microphone directly. On iPhone, SSTV decoder apps exist but are less proven; search the App Store and check recent reviews. [FACT-CHECK: current iOS app names and quality]

**Step 2 — feed it audio.** Phone apps: hold the phone's mic to the radio speaker (start the decode before the image starts, not mid-frame). Computer decoders: a simple audio cable from radio to line-in, or the same acoustic trick with a laptop mic. Turn the radio volume to a normal speaking level — overdriving the audio is the number one cause of garbled frames.

**Step 3 — let it run.** The software locks onto the SSTV header, detects the mode (verify it matches the announced one — PD120, PD180, or Robot36), and draws the image line by line in real time. You'll see the picture build top to bottom over about two minutes. A clean pass on a decent radio produces a sharp image; a marginal pass produces slanted, torn frames — normal, fixable by waiting for a better pass.

## You got an image — now what

- **Submit to the ARISS SSTV gallery.** Upload your best received frame at the gallery linked from the event announcement (ariss-usa.org hosts it), in the area designated for that event series. Submissions must be a single unedited frame (GIF/JPG/PNG, within the size limits stated on the gallery page) and generally close about 72 hours after the event ends. [FACT-CHECK: submission rules and deadline per event]
- **Request the certificate.** After submitting, the gallery lets you apply for a commemorative ARISS award certificate for that event — a tangible "I received a picture from space" credential, emailed to you.
- **Share it.** Post your decode with your station setup on social media or your local club's channel — half the images in every ARISS gallery thread come from first-timers with a $30 radio and a phone.

Logging every pass — time, frequency, image quality — is exactly the discipline that makes a good operator later.

## Why this hooks people into getting licensed

Receiving is where it starts; transmitting is where it goes. Once you hold even a Technician license, the ISS becomes two-way: the station's crossband repeater and packet system are active most of the time, and licensed hams work each other through the repeater during passes — plus you can eventually aim for a scheduled ARISS school contact, or the voice repeater's rare crew appearances. The step from "I decoded a picture" to "I made a contact through the ISS" is one exam away.

Ready for that step? Our {URL_SIMULATOR_TECH} drills the full Technician question pool for free with instant feedback, the {URL_HOW_TO_GET_LICENSE} guide walks you from zero to exam day, and our chapter guides start at {URL_STUDY_TECH_T1}. To go deeper on where these frequencies sit in the ham bands, see the band-plan reference at {TOOL_URL:ham-radio/frequencies}. Long-term progress tracking across both Technician and General banks is on the {URL_PRICING} page.

## Frequently Asked Questions

**Do I need a ham license to receive ISS SSTV?**
No. Receiving amateur radio signals — including the ISS downlink — requires no license in the United States and most countries. A license is required only to transmit. [FACT-CHECK: rules outside the US vary] Receiving SSTV is a legal, license-free activity, which is exactly why it's a common first project for people considering the hobby.

**What frequency does the ISS use for SSTV?**
The classic frequency is 145.800 MHz FM with PD120/PD180 modes, but some recent events used 437.550 MHz FM with Robot36 instead. ARISS decides per event, so always check the current event announcement on ariss.org before setting up. [FACT-CHECK: frequency and mode of the next specific event]

**How often do SSTV events happen, and how long do they run?**
Typically several events per year, each running about 4–6 days of continuous transmission in the 2-minutes-on/2-minutes-off cycle. There is no fixed schedule — announcements go out via ARISS news releases and AMSAT bulletins usually a few days to weeks ahead. [FACT-CHECK: cadence and lead time vary by event]

**Can my phone alone receive it?**
No — a phone has no radio that tunes the 2-meter or 70-centimeter bands. The phone's role is decoding: it turns the radio's audio into an image. You need some radio front-end feeding it audio: a handheld, an RTL-SDR, or any existing receiver covering the event frequency.
