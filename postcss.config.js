/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

export default config; // Use module.exports = config; if your file ends in .js without "type": "module" in package.json
