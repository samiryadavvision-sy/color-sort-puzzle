# Color Sort Puzzle

**Color Sort Puzzle** is a 100% offline, ad-free, mobile-first color-sorting puzzle game built with React, TypeScript, HTML5 Canvas 2D, and Web Audio API synthesis.

## Game Modes & Skins

1. **Classic Sort**
   - **Glossy Marbles**: Clear glass tubes with shiny 3D marbles on a deep blue backdrop.
   - **Candy Pop**: Rounded candy jars with swirl-striped candy balls on a pastel pink and mint backdrop.
2. **Water Sort**
   - **Neon Lab**: Glowing neon test tubes with rising micro-bubbles and smooth liquid pouring.
   - **Fresh Juice**: Fruity juice glasses with wavy liquid surfaces on a bright citrus backdrop.
3. **Mystery Sort**
   - **Royal Gems**: Faceted gemstones hidden beneath "?" tiles on rich purple velvet.
   - **Galaxy Orbs**: Ringed cosmic planet orbs over an animated starfield.
4. **Time Rush**
   - **Arcade Neon**: Neon-outlined tubes and synthwave grid with a countdown timer and combo bonuses.
   - **Gold Rush**: Gold-rimmed tubes with minted coin-style balls.

## Configuration (`src/config.ts`)

Edit `src/config.ts` to customize:
- `GAME_NAME`, `APP_VERSION`, `PRIVACY_URL`, and `SAVE_KEY`
- `ITEM_COLORS` (12 colors + color-blind symbols)
- `DIFFICULTY_TABLE` (color counts and empty tubes from Level 1 to 1000)
- `COIN_PRICES` (rewards, skin prices, and power-up costs)
