// Local PostCSS config so the docs project doesn't inherit the parent's
// Tailwind config (which would cause "Invalid PostCSS Plugin" when run from docs/).
const config = {
  plugins: [],
};
export default config;
