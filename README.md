# Drummin’ Free 🥁

**Drummin’ Free** is a real-time, browser-based virtual drum kit that lets users play drums using hand gestures captured through their webcam. The project uses computer vision to track hand movement, detect hits across virtual drum zones, and trigger drum sounds directly in the browser.

This project explores how AI-powered gesture recognition can create more natural, accessible, and playful human-computer interactions.

---

## Overview

Traditional digital drum kits usually require a keyboard, MIDI controller, touchscreen, or physical drum pads. Drummin’ Free removes that barrier by allowing users to play using only their hands and a webcam.

The application detects hand landmarks in real time, maps hand positions to different drum zones, and plays corresponding drum sounds when a hit gesture is detected. It also tracks basic performance metrics such as hit count and tempo, creating an interactive musical experience without needing physical instruments.

---

## Features

* Real-time hand tracking using webcam input
* Gesture-based drum hit detection
* Virtual drum zones mapped to different sounds
* Browser-based audio playback using the Web Audio API
* Live hit count tracking
* BPM/tempo estimation
* Responsive visual drum interface
* No physical drum kit or controller required

---

## Tech Stack

* **Next.js** – Frontend framework
* **TypeScript** – Type-safe development
* **MediaPipe Tasks Vision** – Real-time hand landmark detection
* **Web Audio API** – Synthesized drum sound playback
* **Tailwind CSS** – Styling and responsive UI
* **React** – Interactive user interface

---

## How It Works

Drummin’ Free follows a simple real-time interaction pipeline:

1. The user enables webcam access.
2. The application uses MediaPipe to detect hand landmarks.
3. The system tracks the position and movement of the user’s hands.
4. When a hand moves into a drum zone with a hit-like motion, a drum sound is triggered.
5. The app updates performance stats such as total hits and estimated BPM.

---

## Core Functionality

### Hand Tracking

The application uses MediaPipe’s hand landmark detection model to identify and track hand positions through the webcam. This allows the system to understand where the user’s hands are in relation to the virtual drum layout.

### Drum Zone Detection

The screen is divided into interactive drum zones. Each zone represents a different drum sound, such as a kick, snare, hi-hat, or tom. When a hand enters a zone with enough motion, the app interprets it as a drum hit.

### Gesture-Based Hit Detection

Instead of simply detecting whether a hand is inside a zone, the system checks for movement patterns that resemble a hit. This helps reduce accidental triggers and makes the experience feel more natural.

### Sound Generation

The drum sounds are played directly in the browser using the Web Audio API. This keeps the experience lightweight and removes the need for external audio software.

---

## Project Goals

The goal of Drummin’ Free is to demonstrate how computer vision can be used to build creative and accessible user interfaces. The project focuses on:

* Making music interaction more intuitive
* Exploring gesture-controlled interfaces
* Building real-time AI-powered browser experiences
* Reducing dependency on physical hardware
* Creating a fun and interactive computer vision demo

---


## Installation

Clone the repository:

```bash
git clone https://github.com/tejiri-code/drummin-free.git
```

Navigate into the project folder:

```bash
cd drummin-free
```

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open the app in your browser:

```bash
http://localhost:3000
```

---

## Usage

1. Open the application in a browser.
2. Allow webcam access when prompted.
3. Position yourself clearly in front of the camera.
4. Move your hands over the virtual drum zones.
5. Strike downward or make a hit motion to trigger drum sounds.
6. Watch the hit count and BPM update as you play.

For best results, use the app in a well-lit environment with your hands clearly visible.

---

## Folder Structure

```bash
drummin-free/
├── app/
│   └── page.tsx
├── components/
│   └── DrumApp.tsx
├── public/
├── styles/
├── package.json
└── README.md
```

---

## Challenges

One of the main challenges was making the drum interaction feel responsive and natural. Since webcam-based gesture control can be noisy, the project required logic to reduce accidental hits while still keeping the experience fast enough for musical interaction.

Another challenge was balancing visual feedback, gesture detection, and audio playback in real time inside the browser.

---

## What I Learned

Through this project, I gained practical experience with:

* Real-time computer vision in the browser
* MediaPipe hand tracking
* Gesture-based interaction design
* Web Audio API sound generation
* Building interactive AI-powered user interfaces
* Managing responsiveness and performance in a browser-based application

---

## Future Improvements

* Add more drum sounds and custom sound packs
* Improve hit accuracy using velocity-based gesture detection
* Add recording and playback functionality
* Support multiplayer or duet mode
* Add calibration for different screen sizes and hand positions
* Include accessibility settings for different movement ranges
* Add MIDI export or integration with music software

---

## Author

**Evelyn Edjere**
Software Engineer | MSc Artificial Intelligence Student
Portfolio: https://tejiri-portfolio.vercel.app
GitHub: https://github.com/tejiri-code
LinkedIn: https://www.linkedin.com/in/evelyn-edjere

---

## License

This project is open-source and available under the MIT License.
