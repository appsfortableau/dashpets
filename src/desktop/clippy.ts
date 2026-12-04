// The Clippy side of the companion: a pet that comments on the app you are using and sends gentle
// reminders. It only knows the NAME of the frontmost app (no permission needed), never its contents.
export type Category = 'tableau' | 'spreadsheet' | 'writing' | 'slides' | 'mail' | 'chat' | 'browser' | 'code' | 'design' | 'music' | 'call';
export type Quip = { text: string, offer?: boolean }; // offer: clicking the pet then offers help

const APPS: [Category, RegExp][] = [
  ['call', /zoom|facetime|meet|webex|skype|teams.*call|huddle/i],
  ['tableau', /tableau/i],
  ['spreadsheet', /excel|numbers|sheets|calc/i],
  ['writing', /\bword\b|pages|docs|notion|obsidian|bear|notes|textedit|scrivener/i],
  ['slides', /powerpoint|keynote|slides/i],
  ['mail', /\bmail\b|outlook|spark|gmail|superhuman/i],
  ['chat', /slack|teams|discord|messages|whatsapp|telegram|signal/i],
  ['browser', /safari|chrome|firefox|arc|edge|brave|opera/i],
  ['code', /xcode|code|cursor|terminal|iterm|warp|intellij|webstorm|pycharm|sublime|vim|zed|android studio/i],
  ['design', /figma|sketch|photoshop|illustrator|affinity|canva|pixelmator/i],
  ['music', /spotify|music|tidal|podcasts|sonos/i],
];

export const categoryOf = (app: string): Category | null => APPS.find(([, re]) => re.test(app))?.[0] ?? null;

const QUIPS: Record<Exclude<Category, 'call'>, Quip[]> = {
  tableau: [
    { text: "It looks like you're building a dashboard. Would you like help?", offer: true },
    { text: 'Ooh, charts! 📊 Want to talk about this dashboard?', offer: true },
    { text: 'Pro tip: fewer colours, more insight.' },
  ],
  spreadsheet: [
    { text: "It looks like you're working on a spreadsheet. Want a hand?", offer: true },
    { text: 'Pivot tables are basically magic. ✨' },
  ],
  writing: [
    { text: "It looks like you're writing something. Would you like help?", offer: true },
    { text: 'Writing! I only know "woof", but I believe in you.' },
  ],
  slides: [
    { text: "It looks like you're making a presentation. Need ideas?", offer: true },
    { text: 'Remember: one idea per slide! 🎤' },
  ],
  mail: [
    { text: "It looks like you're writing an email. Would you like help?", offer: true },
    { text: 'Inbox zero is a myth, but I admire the effort. 📬' },
  ],
  chat: [{ text: 'Chatting with the team? Say hi from me! 👋' }, { text: 'So many messages… I just want a treat. 🍖' }],
  browser: [
    { text: "It looks like you're browsing. Want me to help look something up?", offer: true },
    { text: 'Did you find any cute animals yet? 🐾' },
  ],
  code: [
    { text: "It looks like you're coding. Have you tried turning it off and on again?", offer: true },
    { text: 'Ship it! 🚀 …after the tests pass.' },
  ],
  design: [{ text: 'Pixel-perfect! I do love pixels. 🎨' }, { text: "That's pretty. Can I be in the mockup?" }],
  music: [{ text: 'Nice tune! 🎵 Can I dance?' }, { text: '♪ ♫ ♪' }],
};

export const pickQuip = (category: Category): Quip | null =>
  category === 'call' ? null : QUIPS[category][Math.floor(Math.random() * QUIPS[category].length)];

// Gentle reminders, only while you are at the keyboard.
export const REMINDERS = [
  { id: 'water', everyMinutes: 50, text: 'Time for a sip of water! 💧' },
  { id: 'stretch', everyMinutes: 75, text: 'Stretch your legs? 🧍' },
  { id: 'eyes', everyMinutes: 30, text: 'Rest your eyes: look at something far away for 20 seconds. 👀' },
] as const;
