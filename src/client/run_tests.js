var document = {
  addEventListener: function(event, cb) { if (event === 'DOMContentLoaded') cb(); },
  getElementById: function(id) { 
    return { 
      set innerHTML(val) { console.log(val.replace(/<br>/g, '\n')); } 
    }; 
  },
  createElement: function() { return { setAttribute: function(){}, getContext: function(){} }; }
};
var window = { addEventListener: function(){} };

var Gichu = {};
var SC = {layer1: {}, layer2: {}, layer3: {}};
var SM = {cards: [], cards_small: []};
var S$$ = { wish: null };
var S$ = S$$;
var SG = {};
function log() { console.log(arguments); }
function error() { console.error(arguments); }

const fs = require('fs');
eval(fs.readFileSync('gameengine.js', 'utf8'));
var SF = Gichu.Final;
eval(fs.readFileSync('utils.js', 'utf8'));
var SU = Gichu.Utils;
SU.Clone = function(x) { return JSON.parse(JSON.stringify(x)); };
eval(fs.readFileSync('cardlogic.js', 'utf8'));
eval(fs.readFileSync('unit_tests.js', 'utf8'));
