// Runs the computer opponent of the game named in the query string off the page's main thread
const game = /^\?(surj|sholl|dryft|whyrl|tyd)$/.exec(location.search)[1];
importScripts('hex.js', `../${game}/rules.js`, `../${game}/ai.js`, 'search.js');
onmessage = e => postMessage({ id: e.data.id, move: Search.choose(e.data.state, e.data.level, 0, e.data.now) });
