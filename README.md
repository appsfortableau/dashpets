# DashPets

**DashPets** transforms your data into a cute, interactive world filled with pets. With DashPets, you can filter, interact, and have fun while keeping your dashboard lively and engaging.

## Features
- Generate pets based on category data.
- Assign size to pets based on measures.
- Hatch pets into eggs if their target isn't reached.
- Fully interactive: hover, move, and tooltip animations.
- A standalone **desktop version**: the pets live on your screen. See [Desktop mode](#desktop-mode).

## Desktop mode

A windowless desktop app (built with [Tauri](https://tauri.app)): the pets walk around on your real screen, talk in speech balloons and react to you. Everywhere except over a pet your clicks go straight through to whatever is underneath. Run it with `yarn dev:desktop` (see [Running the Desktop Version](#running-the-desktop-version)).

Everything is reached from the **right-click menu on a pet** or the **tray (menu bar) icon**, plus a **Settings** window.

### Pets and scenes
- **Add and remove pets.** Everyday animals (dogs, cats, Vizzy, guinea pig, rat, shark) plus a submenu of animals for each scene.
- **Scenarios** swap the whole cast and scene in one go: Single pet, Dogs/cats & Vizzy, Only Vizzy, Aquarium, Safari, Farm, Winter, Beach, Prehistoric, **Halloween**, **Christmas**, **Easter**, and **Seasonal**, which picks the scene that fits today's date. Your choice is remembered.
- **Scene decorations** are pixel-art props drawn behind the pets: palm trees and shells, coral and bubbles, acacia trees, pines, fences, gravestones and cobwebs, Christmas trees and blinking lights, Easter eggs and tulips. Winter has snow that builds into a snowstorm and back. Switch them off under **Scenarios → Background decorations** or in Settings.
- **Around the MacBook notch** the scenes continue (jungle vines and a parrot, palm fronds, bubbles, icicles, spiders, lights and so on). This only shows on Macs with a notch.

### Playing with the pets
- **Click** a pet to poke it, **double-click** for a trick, **rub the cursor** back and forth over it to pet it, **drag** it and let go to toss it.
- **Drop a treat** or **throw a ball** from the menu; nearby pets run after it, and the pet that catches the ball brings it to your cursor.
- **Follow cursor** makes all the pets run around the screen after your pointer (they keep a little distance so they never block your clicks).
- **Play as a pet.** Right-click a pet and choose *Play as…*: it gets a highlight and you steer it with **WASD / arrow keys**, **Shift** to run, **Space** to jump, **T** for a trick and **B** to speak. **Esc** stops. The keyboard only works while DashPets has focus; click your pet to take it back after switching apps.
- Pets **nap after 2 minutes** without cursor movement and wake up with a yawn and a "Welcome back!", and they are sleepier at night.

### Discode mode, music and sound
- **Discode mode** (menu or Settings) multiplies the pets' energy by 10, drops a pixel disco ball from the top of the screen with sweeping light beams and colour pulses, and makes the pets dance. The pulses are slow on purpose and switch off if macOS *Reduce motion* is on.
- **8-bit music** with a track picker: *Adventure* and *Battle* (originals), plus *Für Elise*, *Ode to Joy* and *Hall of the Mountain King* (public-domain classics). Volume in Settings. The music runs faster in Discode mode.
- **Sound effects and pet voices** (bark, meow, blub, chirp and more) for pokes, tricks, treats, hatching and so on. Off until you tick **Sound** in Settings.

### Companion (Tamagotchi)
Turn on **Companion mode** and Vizzy hatches from an egg and grows through baby, teen and adult. Its fullness, happiness, energy and cleanliness fall in real time (at half speed while the app is closed, for at most 8 hours). Right-click it to **feed, play, clean up, give medicine or put it to sleep**; hover to see its needs as bars. It leaves messes, gets sick when neglected, and if it is miserable for hours it **runs away for 20 minutes** and comes back hungry and offended. It never dies. Settings has a faster *needs speed* so you can watch the whole cycle in minutes.

### Clippy mode
**Helpful tips** make a pet comment on the app you are using ("It looks like you're building a dashboard. Would you like help?"). Click it after an offer to chat about it, dismiss it, or stop tips for that app. **Gentle reminders** nudge you to drink water, stretch and rest your eyes. It stays quiet during calls and while you are away, and it is off by default. It reads only the **name** of the app in front, never what is inside it.

### AI chat
Right-click a pet and choose **Chat with…** to talk to it in its own chat window; the pet shows a thinking bubble and speaks the start of its answer. In Settings choose a provider (**OpenAI-compatible**, which also covers other services via a base URL, or **Anthropic**), your **API key** and a **model**, and add an *About you and your dashboards* text the pets should know. Requests go straight from the app to your provider. The key is stored **unencrypted** in the app's local storage on your Mac.

### Settings window
Pet size, energy, speech balloons, Discode mode, music and volume, background decorations, sleep when idle, sound, companion mode and speed, Clippy tips and reminders, and the AI chat details. Menu and settings always show the same state.

### Platform status
Built and tried on **macOS** first. The frontmost-app tips and the notch decorations are macOS-only. A Windows version, with a proper installer, is planned but not done or tested yet. Only the primary monitor is used for now.

## Getting Started

### Prerequisites
- **Node.js** (>=18.x)
- **Yarn** package manager

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/dashpets.git
   cd dashpets
   ```

2. Install dependencies:
   ```bash
   yarn install
   ```

### Running the Development Server
To start a local development server:
```bash
yarn dev
```
This will run a Vite-powered development server for fast builds and hot module replacement.

### Building for Production
To create a production-ready build:
```bash
yarn build
```
This will:
1. Use TypeScript to type-check and transpile the source code.
2. Use Vite to bundle and optimize the assets for the `dist` folder.

The output will be stored in the `dist/` directory.

### Running the Desktop Version
The desktop version is a windowless [Tauri](https://tauri.app) app: the pets walk around on your screen, and you can right-click one for a menu (add pets, scenarios, follow cursor, settings, quit).

It needs [Rust](https://rustup.rs) 1.92 or newer on top of the prerequisites above (`rustup update stable` if yours is older). Then:
```bash
yarn dev:desktop
```
The first run compiles the Rust side and takes a few minutes. To quit, use the tray (menu bar) icon or right-click a pet and choose **Quit DashPets**. The app has no Dock icon, so Cmd+Q won't work.

Stop it before switching git branches, or the file watcher can crash on the files being rewritten.

See [Desktop mode](#desktop-mode) for everything it can do.

### License
This project is protected under the MIT License. See [LICENSE](LICENSE) for details.

## Contributing
Feedback and ideas are welcome! Use the GitHub **issues** and **pull requests** (PR) system to submit:
- Bug reports
- Feature suggestions
- Code contributions

Make sure to follow the [Contributing Guidelines](CONTRIBUTING.md) (add one if needed) when submitting a PR.

## Acknowledgments
- Built using [Vite](https://vitejs.dev).
