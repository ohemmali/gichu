// Mock DOM and globals
global.document = {
  addEventListener: function(event, cb) { if (event === 'DOMContentLoaded') cb(); },
  getElementById: function(id) { 
    return { 
      set innerHTML(val) { console.log(val.replace(/<br>/g, '\n')); } 
    }; 
  },
  createElement: function() { return { setAttribute: function(){}, getContext: function(){} }; }
};
global.window = { addEventListener: function(){} };
var document = global.document;
var window = global.window;

global.Audio = function() { return {}; };
var Audio = global.Audio;

global.Gichu = {};
global.SC = {layer1: {}, layer2: {}, layer3: {}};
global.SM = {cards: [], cards_small: []};
global.S$$ = { wish: null };
global.S$ = global.S$$;
global.SG = {};
global.log = function() { console.log(arguments); };
global.error = function() { console.error(arguments); };

// Make sure these are declared as globals 
global.SF = {};
global.SU = {};
global.CardLogic = {};
global.test_results = [];

const fs = require('fs');
const path = require('path');

function loadScript(filename) {
  const filepath = path.resolve(__dirname, filename);
  const code = fs.readFileSync(filepath, 'utf8');
  const script = require('vm').createScript(code, filename);
  script.runInThisContext();
}

loadScript('gameengine.js');
// Ensure SF is a global variable
global.SF = Gichu.Final;
var SF = Gichu.Final;

loadScript('utils.js');
global.SU = Gichu.Utils;
var SU = Gichu.Utils;
global.SU.Clone = function(x) { return JSON.parse(JSON.stringify(x)); };

loadScript('cardlogic.js');

// Override test_results logging
loadScript('unit_tests.js');

// Actually run the tests since they normally rely on DOMContentLoaded
if (typeof runTests === 'function') {
  runTests();
} else if (typeof global.runTests === 'function') {
  global.runTests();
}
// PRINT OUT test_results explicitly to ensure tests are running.
test_results.forEach(r => console.log(r));

// check if there are any failures:
if (test_results.some(r => r.startsWith("FAIL") || r.startsWith("ERROR"))) {
  console.error("\nTest failures detected:");
  test_results.filter(r => r.startsWith("FAIL") || r.startsWith("ERROR")).forEach(r => console.error(r));
  process.exit(1);
} else {
  console.log("\nAll tests passed");
  process.exit(0);
}
