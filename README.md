# DashPets

**DashPets** transforms your data into a cute, interactive world filled with pets. With DashPets, you can filter, interact, and have fun while keeping your dashboard lively and engaging.

## Features
- Generate pets based on category data.
- Assign size to pets based on measures.
- Hatch pets into eggs if their target isn't reached.
- Fully interactive: hover, move, and tooltip animations.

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
