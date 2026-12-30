module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [],
    // Metro splits the web version where something is imported later; Jest has to be told how
    env: { test: { plugins: ['@babel/plugin-transform-dynamic-import'] } },
  };
};
