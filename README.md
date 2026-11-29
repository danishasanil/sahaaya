# Sahaaya — Voice-First Digital Accessibility Assistant

**Your Voice. Your Phone. Your Freedom.**

Sahaaya is a multilingual, voice-first conversational smartphone assistant designed to make everyday digital interactions simpler and more accessible, particularly for elderly users and people who find conventional smartphone navigation or typing difficult.

It allows users to interact through natural spoken instructions in **English, Hindi (हिन्दी), and Kannada (ಕನ್ನಡ)**, helping them navigate everyday tasks through a conversational interface.

The project currently runs as a browser-based prototype, demonstrating voice interaction, simulated smartphone applications, browser-based actions, and accessible form filling.

---

## 1. Problem Statement

Smartphones provide access to essential services, communication, and information. However, conventional interfaces can be difficult to navigate for people who:

- Find typing and navigating multiple applications challenging.
- Are unfamiliar with smartphone interfaces.
- Prefer speaking rather than typing.
- Face language or accessibility barriers.
- Need assistance with everyday digital tasks.

Sahaaya explores a simpler approach: **interact with your smartphone through natural conversation instead of navigating multiple screens manually.**

## 2. Our Solution

Sahaaya provides a voice-first conversational interface that understands user intentions and helps carry out supported tasks.

Users can:

- Give instructions using natural language.
- Ask follow-up questions and correct previous requests.
- Switch between supported languages.
- Access browser-based services.
- Interact with simulated smartphone applications.
- Complete an accessible public-service application demonstration.

Sahaaya uses deterministic, browser-based intent recognition and task management. It does not require paid AI APIs, external LLM services, or API keys.

## 3. Features

| Feature | Description | Implementation |
|---|---|---|
| Voice Assistant | Voice input and spoken responses | Browser Speech APIs |
| Multilingual Interaction | English, Hindi, and Kannada | Implemented |
| Conversational Context | Follow-ups, corrections, and task switching | Deterministic conversation engine |
| WhatsApp | Prepare messages and open prefilled drafts | Real browser destination; sending requires user action |
| YouTube | Search for videos | Real YouTube search |
| Google Search | Search information on the web | Real Google Search |
| Google Maps | Search locations and directions | Browser-based Maps integration |
| Calendar | Create, edit, and delete events | Local demo calendar |
| Calculator | Perform mathematical calculations | Custom calculation engine |
| Welfare Application | Complete and review a nine-field application | Interactive simulation |
| Screen Reading | Read supported screen content aloud | Browser-based functionality |
| Smartphone Simulator | Explore 11 simulated smartphone applications | Interactive Demo Mode |
| Accessibility Controls | Text scaling and slower speech | Implemented |
| Execution Modes | Switch between Demo Mode and Real Browser Mode | Implemented |

### Simulated Smartphone Applications

The interactive smartphone interface includes:

1. WhatsApp
2. YouTube
3. Google Chrome
4. Google Maps
5. Spotify
6. Calculator
7. Calendar
8. Phone
9. Messages (SMS)
10. Camera
11. Settings

These applications demonstrate smartphone workflows inside Sahaaya's simulated interface. They do not provide unrestricted access to the actual device applications.

---

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Application logic and type safety |
| Vite | Development server and production build |
| HTML and CSS | Application structure and styling |
| Tailwind CSS | Styling utilities |
| Web Speech API | Speech recognition and speech synthesis |
| Browser Geolocation API | Location access with user permission |
| LocalStorage | Local calendar event storage |
| Docker | Application containerization |
| Nginx | Production web server |

**Runtime dependencies:** Sahaaya does not require paid APIs, Gemini API calls, external LLM services, or secret API keys for its core functionality.

---

## 5. Architecture

Sahaaya follows a modular architecture that separates speech processing, intent recognition, conversation management, and task execution.

### Conversation Flow

```mermaid
flowchart TD
    A[User Voice or Text Input] --> B[Speech Processing]
    B --> C[Intent and Context Understanding]
    C --> D[Conversation Task Manager]
    D --> E{Supported Action?}
    E -->|Yes| F[Task Execution]
    E -->|No| G[Clarification or Capability Explanation]
    F --> H[Browser Action or Demo Simulation]
    G --> I[Assistant Response]
    H --> I
    I --> J[Spoken and Text Response]
```

### Important Modules

| Module | Responsibility |
|---|---|
| `App.tsx` | Application state, mode switching, and conversation routing |
| `speechSessionController.ts` | Speech recognition and synthesis lifecycle |
| `commandIntentEngine.ts` | Natural-language intent recognition |
| `conversationTaskManager.ts` | Conversation context, follow-ups, and task management |
| `platformCapabilities.ts` | Browser and platform capability detection |
| `platformExecutor.ts` | Browser-based action execution |
| `demoExecutionEngine.ts` | Simulated smartphone task execution |
| `demoAppRegistry.ts` | Simulated application registry |
| `calculatorEngine.ts` | Safe mathematical expression evaluation |
| `calendarEngine.ts` | Calendar date parsing and event management |
| `applicationLogic.ts` | Welfare application validation and form handling |
| `translations.ts` | English, Hindi, and Kannada translations |

### Project Structure

```text
sahaaya/
│
├── Dockerfile
├── docker-compose.yml
├── nginx.conf
├── .dockerignore
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── README.md
│
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   │
│   ├── components/
│   ├── hooks/
│   ├── i18n/
│   ├── screens/
│   ├── types/
│   └── utils/
│
└── tests/
    └── sahaaya.test.ts
```

---

## 6. Accessibility and User Experience

Sahaaya is designed with simplicity and accessibility in mind.

- **Multilingual Interface:** English, Hindi, and Kannada support.
- **Text Scaling:** A, A+, and A++ options for improved readability.
- **Slower Speech:** Adjustable speech rate for users who prefer slower responses.
- **Large Touch Targets:** Controls designed for easier interaction.
- **Text Input Fallback:** Users can type when microphone access is unavailable.
- **Voice Feedback:** Spoken responses and conversation transcripts.
- **Confirmation-Based Actions:** Important actions require user confirmation.
- **Clear Status Indicators:** Visual feedback for listening, processing, executing, and speaking states.

### Design System

| Colour | Hex Code |
|---|---|
| Deep Plum | `#493451` |
| Dusty Lavender | `#A995C8` |
| Warm Sand | `#F7F1E8` |
| Soft Ivory | `#FFFCF7` |
| Muted Terracotta | `#D98570` |
| Muted Teal | `#648F83` |

---

## 7. Execution Modes

Sahaaya provides two execution modes.

### Interactive Demo Mode

The default mode demonstrates smartphone workflows inside an interactive simulated device interface.

Examples include:

- Preparing a WhatsApp message.
- Searching for YouTube videos.
- Exploring Maps.
- Scheduling calendar events.
- Using the calculator.
- Navigating simulated smartphone applications.

Simulated actions are clearly identified and are not presented as real-world operations.

### Real Browser Mode

This mode opens supported external destinations in the user's browser.

Supported destinations include:

- Google Search
- YouTube
- Google Maps
- WhatsApp Web
- Spotify Web

For example, Sahaaya can prepare a WhatsApp message and open a prefilled draft. The user must select the recipient and manually press Send.

Location access is requested only when needed and requires user permission.

---

## 8. Getting Started

### Prerequisites

For local development:

- Node.js 20 or later
- npm
- Git

For Docker deployment:

- Docker Desktop (Windows/macOS) or Docker Engine with Docker Compose (Linux).

**No API keys, paid subscriptions, or `.env` configuration are required for the core application.**

### Clone the Repository

```bash
git clone <repository-url>

cd sahaaya
```

### Install Dependencies

```bash
npm install
```

### Start the Development Server

```bash
npm run dev
```

Open the local development URL displayed in your terminal.

The configured development port is `3000`.

### Type Checking, Tests, and Production Build

Run the following commands:

```bash
# TypeScript validation
npx tsc --noEmit

# Automated test suite
npx tsx tests/sahaaya.test.ts

# Production build
npm run build
```

If the project provides an additional lint script, run it using the corresponding command in `package.json`.

---

## 9. Running with Docker

Sahaaya includes Docker configuration for building and running the application without requiring Node.js or npm to be installed directly on the host machine.

### Prerequisites

1. Install Docker Desktop.
2. Start Docker Desktop.
3. Ensure the Docker Engine is running.
4. Install Git.

### Step 1: Clone the Repository

```bash
git clone <repository-url>

cd sahaaya
```

### Step 2: Build and Start the Application

```bash
docker compose up --build
```

Docker automatically:

1. Uses the Node.js 20 Alpine image to build the application.
2. Installs the project dependencies inside the build container.
3. Generates the production build.
4. Uses Nginx 1.27 Alpine to serve the generated application.
5. Exposes the application on port `3000`.

### Step 3: Open Sahaaya

Open your browser:

**http://localhost:3000**

Use `localhost` rather than an unencrypted LAN IP address when testing microphone and geolocation functionality.

### Step 4: Stop the Application

Press `Ctrl + C` in the terminal, then run:

```bash
docker compose down
```

### Run in the Background (Optional)

```bash
docker compose up --build -d
```

To stop the background containers:

```bash
docker compose down
```

### Docker Configuration

| File | Purpose |
|---|---|
| `Dockerfile` | Multi-stage application build |
| `docker-compose.yml` | Container orchestration and port mapping |
| `nginx.conf` | Nginx configuration and SPA routing |
| `.dockerignore` | Excludes unnecessary files from the build context |

**Important:** Docker builds and runs the application locally. No external API keys or paid AI services are required.

---

## 10. Browser Compatibility and Limitations

Sahaaya is currently a browser-based prototype. Some capabilities depend on the browser, operating system, and permissions available.

| Capability | Limitation |
|---|---|
| Speech Recognition | Depends on browser support, network availability, and microphone permission |
| Speech Synthesis | Available voices vary by browser and operating system |
| Geolocation | Requires explicit browser permission |
| WhatsApp | Opens a prefilled draft; the user must send it manually |
| Calendar | Stores events in browser LocalStorage; does not create native phone calendar events |
| Alarms | Cannot directly create operating-system alarms |
| Phone Calls | Simulated in Demo Mode; no real cellular calls are placed |
| SMS | Simulated in Demo Mode; no real SMS messages are sent |
| Camera | Simulated in Demo Mode; does not access the device camera |
| Settings | Simulated toggles do not modify actual device settings |
| Welfare Application | Demonstration only; not connected to a government portal |

### Secure Context Requirement

Microphone and geolocation features generally require a secure browser context:

- `http://localhost`
- `https://` websites

Accessing the application through an unencrypted LAN IP address may prevent these browser APIs from working.

If voice recognition is unavailable, users can continue through text input.

### Language Availability

Sahaaya targets English (`en-IN`), Hindi (`hi-IN`), and Kannada (`kn-IN`).

Actual recognition and speech quality depend on the browser's speech engine and available regional language voices. Recognition of mixed-language speech and regional accents may vary.

---

## 11. Privacy and API Dependencies

Sahaaya's core application logic is designed to run without paid AI services.

- No paid LLM API is required.
- No Gemini runtime API calls are required.
- No API keys are required.
- Intent recognition and task management use deterministic application logic.
- Calendar events are stored locally in browser LocalStorage.
- Geolocation is requested only when required and with user permission.
- Browser speech recognition and synthesis depend on the browser's speech services and their respective privacy practices.

Users should understand that browser-provided speech services may process speech differently depending on the browser and operating system.

---

## 12. Testing and Verification

The project includes an automated test suite covering intent recognition, conversation handling, task execution, and other application logic.

Latest reported verification:

| Check | Result |
|---|---|
| Automated test suite | 168/168 scenarios passed |
| TypeScript validation | Passed |
| Lint | No reported errors |
| Production build | Successful |
| Docker build and local application startup | Successfully tested |

Run the automated tests:

```bash
npx tsx tests/sahaaya.test.ts
```

Run TypeScript validation:

```bash
npx tsc --noEmit
```

Create a production build:

```bash
npm run build
```

---

## 13. Future Roadmap

The current project demonstrates the Sahaaya browser experience. Future development could extend it into a more deeply integrated smartphone assistant.

Potential directions include:

1. **Native Android Integration:** Develop an Android application using Kotlin and Jetpack Compose.
2. **Smartphone App Integration:** Use Android Intents for supported native application interactions.
3. **Expanded Language Support:** Improve regional language recognition and conversational understanding.
4. **Improved Offline Capabilities:** Explore local speech and language-processing options.
5. **Accessibility Enhancements:** Expand screen reading and system-wide accessibility capabilities.
6. **Deeper Device Integration:** Explore user-authorized native calendar, alarm, communication, and device-control features.

These are future development possibilities and are not implemented in the current browser prototype.

---

## 14. Contributing

Contributions and suggestions are welcome.

To contribute:

1. Fork this repository.
2. Clone your fork.
3. Create a new feature branch.
4. Make your changes.
5. Run the available tests.
6. Commit and push your changes.
7. Open a Pull Request describing your contribution.

Example:

```bash
git checkout -b feature/your-feature-name

git add .

git commit -m "Add: your feature description"

git push origin feature/your-feature-name
```

---

## 15. License

No license has been specified for this repository yet. Please check the repository for an updated license before reusing or distributing the code.

---

## 16. Acknowledgement

Sahaaya is built around a simple idea:

**Technology should adapt to people, not force people to adapt to technology.**

By exploring voice-first interaction, multilingual accessibility, and simplified smartphone workflows, Sahaaya aims to make everyday digital experiences more approachable and inclusive.

**Sahaaya — Your Voice. Your Phone. Your Freedom.**
