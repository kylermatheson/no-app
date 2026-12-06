module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo adds the Reanimated / Worklets plugin automatically.
    presets: ['babel-preset-expo'],
    // Lets Drizzle's generated migrations import .sql files.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
