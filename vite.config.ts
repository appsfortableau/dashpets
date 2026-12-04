import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  build: {
    rollupOptions: {
      input: {
        main: './index.html', // Main HTML file
        config: './config.html', // Additional HTML file
        desktop: './desktop.html', // Tauri desktop pets
        settings: './settings.html', // Tauri desktop settings window
        notch: './notch.html', // Tauri desktop notch decorations
        chat: './chat.html', // Tauri desktop chat window
      },
    },
  },
});
