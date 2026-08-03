/*
Gichu!
Contact: jeffhoy@ or ohemmali@
*/

/*

Game engine and globals.

Global shorthands:
 SU: Gichu.Utils
 SC: Gichu.Canvas
 SF: Gichu.Final
 SM: Gichu.Media
 S$: game data
 SG: Gichu global
 */

/**
 * @namespace Gichu
 */
var Gichu = {};

(function() {
var KEYSDOWN = {};

Gichu.Final = {
	VERSION: 1.02,
  LOAD_TEST_FRAMEWORK: false,
  ENABLE_SHIFT_DEBUGS: true,

  WIDTH: 1280,
  HEIGHT: 800,
  MARGIN_LEFT: 15,
  MARGIN_TOP: 5,
  HALF_WIDTH: null,
  HALF_HEIGHT: null,
  FONT: 'sans-serif',
  FONT_S: '10pt sans-serif',
  FONT_M: '12pt sans-serif',
  FONT_L: '14pt sans-serif',
  FONT_XL: '20pt sans-serif',
  FONT_SB: 'bold 10pt sans-serif',
  FONT_MB: 'bold 12pt sans-serif',
  FONT_LB: 'bold 14pt sans-serif',
  FONT_XLB: 'bold 20pt sans-serif',

  ALLOW_NAVIGATE_AWAY: false,  // Debug override.
  LOCALSTORAGE_UNLOCK_RATIO: 'lock_ratio',
  LOCALSTORAGE_REVERSE_SORT: 'reverse_sort',

  IMAGE_DRAGON: "/media/dragon.png",
  IMAGE_PHOENIX: "/media/phoenix.png",
  IMAGE_WISH: "/media/genie.png",
  IMAGE_DOG: "/media/dog.png",
  IMAGE_ONE: "/media/one.png",
  IMAGE_CHAIR: "/media/chair.png",
  IMAGE_EYES: "/media/eyes.png",
  IMAGE_BROOM: "/media/broom.png",
	
	SOUND_GONG: new Audio('/media/gong.mp3'),  // http://soundbible.com/2062-Metal-Gong-1.html.
	SOUND_BOMB: new Audio('/media/bomb.mp3'),  // http://soundbible.com/1234-Bomb.html.
	SOUND_PASS: new Audio('/media/tick.mp3'),  // http://soundbible.com/2044-Tick.html.
	SOUND_PLAY: new Audio('/media/cards.mp3'),  // http://soundbible.com/1972-Plastic-Bottle-Crush.html.
	SOUND_DOG: new Audio('/media/woof.mp3'),  // http://soundbible.com/75-Dog-Woof.html.
	SOUND_START_TURN: new Audio('/media/start_turn.mp3'),  // https://www.zapsplat.com/music/positive-notification-alert-glassy-plucked-version-2/.
	SOUND_CHIME: new Audio('/media/chime.mp3'),  // http://soundbible.com/1598-Electronic-Chime.html.
	SOUND_ALERT: new Audio('/media/alert.mp3'),  // http://soundbible.com/2158-Text-Message-Alert-1.html.
	
  SYMBOL_PLAY: '▶',
  SYMBOL_X: '✘',
  SYMBOL_CHECK: '✓',
  SYMBOL_LOCK: '🔒',
  SYMBOL_PICKUP: '⇧',
  SYMBOL_TICHU: '冒',
  SYMBOL_GRAND: '大冒',
  SYMBOL_BOMB: '💣',
	SYMBOL_SEE_CARDS: '☀',  // Sun.
	SYMBOL_BOT: '🤖',
	SYMBOL_CLEAR: '🧹',  // Still used internally for dragon.
  SYMBOL_DRAGON_LEFT: '⇽',
  SYMBOL_DRAGON_RIGHT: '⇾',
  SYMBOL_ARROW_UP: '↑',
  SYMBOL_ARROW_LEFT: '←',
  SYMBOL_ARROW_RIGHT: '→',
  SYMBOL_END_GAME: '👏',
  SYMBOL_END_HAND: '■',
	SYMBOL_CLOCK: '⏰',
	SYMBOL_NUMBERS: '🔢',
	SYMBOL_DICE: '🎲',
  SYMBOL_NO_WISH: 'X',
	SYMBOL_UNDO: '↻',
	SYMBOL_MAGNIFY: '🔎',

	// **NOTE** these are also defined in server.js.
  GAME_STAGE_GATHER: 1,
  GAME_STAGE_TRADE: 2,
  GAME_STAGE_PLAY: 3,
  GAME_STAGE_END_HAND: 4,
  GAME_STAGE_END_GAME: 5,

  NUM_CARDS: 56,
  HAND_SIZE: 14,
  SMALL_HAND_SIZE: 8,
  SUIT_SIZE: 13,

  DOG: 52,
  ONE: 53,
  PHOENIX: 54,
  DRAGON: 55,
  BLANK: 56,
  PHOENIX_RANGE: 130,  // 130 - 142 holds specified phonix values: range 0-12
                       // (2-A) in a unique suit.
  PHOENIX_SUIT: 10,    // 130/13.

  // Bridge cards measure 3.5 inches tall and 2.25 inches wide.
  CARD_SIZE_RATIO: 1.5555,  // Height vs. width.

  SHAPE_INVALID: 99,
  SHAPE_SINGLE: 100,
  SHAPE_PAIR: 101,
  SHAPE_CONSEC: 102,
  SHAPE_TRIPS: 103,
  SHAPE_HOUSE: 104,
  SHAPE_STRAIGHT: 105,
  SHAPE_4BOMB: 106,
  SHAPE_FLUSHBOMB: 107,
  SHAPE_DOG: 108,
};
Gichu.Final.HALF_WIDTH = Gichu.Final.WIDTH / 2;
Gichu.Final.HALF_HEIGHT = Gichu.Final.HEIGHT / 2;

Gichu.Global = {
  activeTier: null,
  mx: null,       // mouse x from center
  my: null,       // mouse y from center
  misdown: null,  // mouse clicker is down
  mdownx: null,   // mouse down x.
  mdowny: null,   // mouse down y.
  keys_down: KEYSDOWN,
  scalex: 1,  // Amount of x/y scale due to full screen rendering.
  scaley: 1,
  sb_is_ready: false,  // Button utils have been set up.
	sound_volume: 0.7,
  // key_stayed_down: false, // Indicates that the player is holding down a key.
};
Gichu.THREE = {
	three1: null,
};
Gichu.Canvas = {
  // layers. Try to keep it around 5 layers total. Performance seemed bad at 10
  layer0: null,  // Background.
  layer1: null,  // Icons.
  layer2: null,  // Overlays / pushed tiers.
  layer3: null,  // Buttons.
  layer4: null,  // Dedicated big message overlay layer.
};

Gichu.Media = {
  cards: null,
  cards_small: null,  // Not actuall small. Meant for smaller display.
  blankcard: null,
  botcard: null,
  disabledcard: null,
	partdisabledcard: null,
	known_icons: {},  // Set of icons that are known. May be loading or loaded.
	loaded_icons: {},  // Player name to loaded image map.
  // And button images.
};

Gichu.Engine = function() {
  this.startGame = function() {
    setupCanvas();
    //SU.buildImages();
    // Every game needs to have a seed. It can be reset.
    Math.seedrandom(new Date());
    // Temp S$ for startup.
    S$ = new Gichu.GameData();
    S$$ = {};  // Future S$.
    windowResize();
		loadImages();  // Wait here.
  };
	
	function start() {
    if (SF.LOAD_TEST_FRAMEWORK) {
      // Need to load the test page first to set up the seed.
      new Gichu.TestPage().activate();
      return;
    }
    new Gichu.TableTier().activate();
	}
	
	// Replace the image links with images, and kick off drawing.
	function loadImages() {
		let loaded_images = 0;
		let needed_images = 0;
		for (let obj in SF) {
			if (obj.startsWith("IMAGE_")) {
				needed_images++;
				let image = new Image();
				image.onload = function() {
					loaded_images++;					
					SF[obj] = image;
					if (needed_images === loaded_images) {
						start();
					}
				};
				image.src = SF[obj];
			}
		}
	}

  function setupCanvas() {
    var three1 = document.createElement('canvas');
    three1.setAttribute('style', 'position:absolute;left:0px;top:0px;align: center;display: inline-block;width: '+SF.WIDTH+'px;height: '+SF.HEIGHT+'px;');
    three1.width = SF.WIDTH;
    three1.height = SF.HEIGHT;
		S3.three1 = three1;
    document.getElementById('container').appendChild(three1);
		
    // 2D layers.
    for (var obj in SC) {
      var layer = document.createElement('canvas');
      layer.setAttribute(
          'style',
          'position:absolute;left:0px;top:0px;align: center;display: inline-block;width: ' +
              SF.WIDTH + 'px;height: ' + SF.HEIGHT + 'px;');
      layer.width = SF.WIDTH;
      layer.height = SF.HEIGHT;
      document.getElementById('container').appendChild(layer);
      SC[obj] = layer.getContext('2d');
    }
    SB.setContext(SC.layer3);
  }
};

// Intercept keys
Gichu.Key = {
  SHIFT_CODE_MODIFIER: 10000,
  CTRL_CODE_MODIFIER: 100000,
  BACKSPACE: 8,
  TAB: 9,
  ENTER: 13,
  SHIFT: 16,
  CTRL: 17,
  ALT: 18,
  ESC: 27,
  SPACE: 32,
  PG_UP: 33,
  PG_DOWN: 34,
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  PLUS: 43,
  DEL: 46,
  NUM0: 48,
  NUM1: 49,
  NUM2: 50,
  NUM3: 51,
  NUM4: 52,
  NUM5: 53,
  NUM6: 54,
  NUM7: 55,
  NUM8: 56,
  NUM9: 57,
  EQUAL: 61,
  A: 65,
  B: 66,
  C: 67,
  D: 68,
  E: 69,
  F: 70,
  G: 71,
  H: 72,
  I: 73,
  J: 74,
  K: 75,
  L: 76,
  M: 77,
  N: 78,
  O: 79,
  P: 80,
  Q: 81,
  R: 82,
  S: 83,
  T: 84,
  U: 85,
  V: 86,
  W: 87,
  X: 88,
  Y: 89,
  Z: 90,
  COMMAND: 91,
  EQUAL: 187,
  BACKQUOTE: 192,
  LEFT_BRACKET: 219,
  RIGHT_BRACKET: 221,
  EXCLAIM: 10049,
  ASTERISK: 10056,
  SHIFT0: 10048,
  SHIFT1: 10049,
  SHIFT2: 10050,
  SHIFT3: 10051,
  SHIFT4: 10052,
  SHIFT5: 10053,
  SHIFT6: 10054,
  SHIFT7: 10055,
  SHIFT8: 10056,
  SHIFT9: 10057,
  SHIFTL: 10076,
  SHIFTO: 10079,
  SHIFTP: 10080,
  SHIFTU: 10085,
  SHIFTX: 10088,
  F2: 113
};
// var ARROWDOWN = 0;
var keydown = function(e) {
  var code = (e.keyCode ? e.keyCode : e.which);
  // Track if any keys have been held down. So the user can add navigation keys.
  var key_already_pressed = false;
  for (var key_down in KEYSDOWN) {
    if (KEYSDOWN[key_down]) {
      key_already_pressed = true;
    }
  }
  // var key_already_pressed = KEYSDOWN[code] === true;
  KEYSDOWN[code] = true;
  if (code === Gichu.Key.SHIFT ||/* code === Gichu.Key.CTRL ||*/
      code === Gichu.Key.ALT /*|| code === Gichu.Key.COMMAND*/) {
    return;
  }

  if (e.shiftKey) {
    code += Gichu.Key.SHIFT_CODE_MODIFIER;
  } /*else if (e.ctrlKey || e.metaKey) {
    // metaKey is mac command and sometimes windows window key. Important to
    // block pressing 'r' on a cmd-r page refresh.
    code += Gichu.Key.CTRL_CODE_MODIFIER;
  }*/
  /*
if (code === Gichu.Key.ESC) {
if (SG.activeTier.type !== SF.TIER_OPTSR && SG.activeTier.type !==
SF.TIER_START) { SU.PushTier(new Gichu.OptionsRenderer()); return;
}
} else if (code === Gichu.Key.SHIFTP && SF.ENABLE_SHIFT_DEBUGS) {
(new Gichu.TestPage()).activate();
return;
} else if (code === Gichu.Key.SHIFTL && SF.ENABLE_SHIFT_DEBUGS) {
          SU.PushTier(new Gichu.LoadRenderer());
return;
}
  */
  if (S$ !== null && SG.activeTier !== null) {
    SG.activeTier.handleKey(code, key_already_pressed, e.key);
  }
};

var keyup = function(e) {
  var code = (e.keyCode ? e.keyCode : e.which);
  KEYSDOWN[code] = false;
};

var mousedown = function(event) {
  //    SB.mDown(event.pageX - SF.MARGIN_LEFT, event.pageY - SF.MARGIN_TOP);
  SB.mDown(SG.mx, SG.my);
  SG.mdownx = SG.mx;
  SG.mdowny = SG.my;
  SG.misdown = true;
};
var MouseInBounds = function() {
  return SG.mx >= 0 && SG.mx <= SF.WIDTH && SG.my >= 0 && SG.my <= SF.HEIGHT;
};
var mouseup = function(event) {
  // var hit = SB.mUp(event.pageX - SF.MARGIN_LEFT, event.pageY -
  // SF.MARGIN_TOP);
  var hit = SB.mUp(SG.mx, SG.my);
  if (!hit) {
    if (SG.activeTier && SG.activeTier.HandleClick && MouseInBounds()) {
      if (SG.mx === null) {
        mousemove(event);  // Force setting the mouse position.
      }
      SG.activeTier.HandleClick(SG.mx, SG.my);
    }
  }
  SG.misdown = false;
};
var mousemove = function(event) {
  // These scale the mouse x,y for fullscreen.
  var x = Math.floor((event.pageX - SF.MARGIN_LEFT) / SG.scalex);
  var y = Math.floor((event.pageY - SF.MARGIN_TOP) / SG.scaley);
  var prior_mx = SG.mx;
  var prior_my = SG.my;
  SG.mx = x;
  SG.my = y;
  if (SG.sb_is_ready) {  // Buttons maybe not loaded yet
    SB.mMove(x, y);      // Update buttons.
  }
  if ((prior_mx != SG.mx || prior_my != SG.my) && SG.activeTier &&
      SG.activeTier.MouseMove && MouseInBounds()) {
    SG.activeTier.MouseMove(SG.mx, SG.my);
  }
};
var windowResize = function(event) {
  SU.ResetScreenResize();
  SU.HandleScreenResize();
  // Try to redraw, to remove blurring.
  if (SG.activeTier && SG.activeTier.renderer &&
      SG.activeTier.renderer.render && SG.activeTier.renderer.teardown) {
    SG.activeTier.renderer.teardown();
    SG.activeTier.renderer.render();
  }
};

window.addEventListener('keydown', keydown, false);
window.addEventListener('keyup', keyup, false);
window.addEventListener('mousedown', mousedown, false);
window.addEventListener('mouseup', mouseup, false);
window.addEventListener('mousemove', mousemove, false);
window.addEventListener('resize', windowResize);

var fullscreenChange = function(event) {
  if (SG.activeTier && SG.activeTier.disable_auto_fullscreen) {
    // The window resize from explicit resize will trigger, so don't trigger
    // here. This function is for when the player uses browser options to go
    // fullscreen.
    SG.activeTier.disable_auto_fullscreen = false;
    return;
  }
  windowResize();
  /*
  //if (SU.IsFullscreen()) {
          SU.ResetScreenResize();
          SU.HandleScreenResize();
          //}// else {
//		}
  */
};
window.addEventListener('mozfullscreenchange', fullscreenChange);
window.addEventListener('webkitfullscreenchange', fullscreenChange);
window.addEventListener('fullscreenchange', fullscreenChange);
var navigateAway = function(event) {
	socket.disconnect();
	socket.close();
	/*
  if (S$.game_stage == SF.GAME_STAGE_GATHER ||
      S$.game_stage == SF.GAME_STAGE_PLAY || SF.ALLOW_NAVIGATE_AWAY) {
    delete e['returnValue'];
  } else {
    // Warn on browsing away from the page.
    event.preventDefault();
    event.returnValue = '';
  }
	*/
};
window.addEventListener('beforeunload', navigateAway);
/*
var navigateAwayUnloading = function(event) {
	socket.disconnect();
	socket.close();
}
window.addEventListener('unload', navigateAwayUnloading);
*/
})();

// Global vars
var PIx2 = Math.PI * 2;
var SF = Gichu.Final;
var S3 = Gichu.THREE;
var SC = Gichu.Canvas;
var SM = Gichu.Media;
var SG = Gichu.Global;
var S$ = null;
var S$$ = null;  // Copy of S$ with updates to publish.

// KICKOFF
// Export for Closure Compiler
function startGame() {
  (new Gichu.Engine()).startGame();
}
window['GichuStart'] = startGame;

var mod = function(
    a, n) {  // fixed version to work around the javascript modulo bug
  return ((a % n) + n) % n;
};

// need to deal with floating point rounding issues a lot
var round100th = function(val) {
  return Math.round(val * 100) / 100;
};
var round10th = function(val) {
  return Math.round(val * 10) / 10;
};
var round100int = function(val) {
  return Math.round(val / 100) * 100;
};
// Integer rounding with significant digits.
var roundPrecision =
    function(val, digits) {
  return Math.round(Number.parseFloat(val).toPrecision(digits));
}
// Converts an original coordinate (au, but not really) to a parsec coordinate.
// 'pctoau'.
var coordToParsec = function(coord) {
  return round10th(coord / 400);
};
// Rounds to 2 significant digits, if over 100. Useful as a general integer
// rounding.
var round2good = function(val) {
  if (val > 100) {
    return roundPrecision(val, 2);
  }
  return Math.round(val);
};
var capLevel = function(level) {
  if (level < 1) return 1;
  return capMaxLevel(level);
};
var capMaxLevel = function(level) {
  return Math.min(level, SF.MAX_LEVEL)
};
var capMorale = function(morale) {
  if (morale < 0) {
    return 0;
  } else if (morale > 100) {
    return 100;
  } else {
    return morale;
  }
};
var capStat = function(stat) {
  if (stat < 1) {
    return 1;
  } else if (stat > 100) {
    return 100;
  } else {
    return stat;
  }
};
let fixColor =
    function(color) {
  if (color < 0) {
    return 0;
  }
  if (color > 255) {
    return 255;
  }
  return color;
}

// Cards are 0-55.
// See SF above for special 52-55.
let cardSuit = function(card_num) {
  if (card_num >= SF.DOG) {
    return 4;  // Also sorts the casted phoenix ahead of other cards.
  }
  return Math.floor(card_num / 13);
};
// Note this doesn't work for phoenix and dog.
let cardNum = function(card_num) {
  if (card_num === SF.ONE) {
    return 1;
  }
  if (card_num === SF.DRAGON) {
    return 99;
  }
  if (card_num === SF.DOG) {
    return -1;
  }
  if (card_num === SF.PHOENIX) {
    return -2;
  }
  return card_num % 13 + 2;
};
let cardStr = function(card_num) {
  let num = cardNum(card_num);
  if (num == 11) {
    return 'J';
  } else if (num == 12) {
    return 'Q';
  } else if (num == 13) {
    return 'K';
  } else if (num == 14) {
    return 'A';
  } else
    return num + '';
};
// Suit colors.
let suitColor = function(suit) {
  switch (suit) {
    case 0:
      return '#59f';
    case 1:
      return '#f33';
    case 2:
      return '#ea1';
    case 3:
      return '#0f9';
    default:
      return '#888';
  }
};
let suitChar = function(suit) {
  switch (suit) {
    case 0:
      return 'b';  // Blue.
    case 1:
      return 'r';  // Red.
    case 2:
      return 'y';  // Yellow.
    case 3:
      return 'g';  // Green.
    default:
      return '-';
  }
}
let isString = function(candidate) {
	return typeof candidate === 'string' || candidate instanceof String;
}
// Table number addition.
let plus1 = function(table) {
	return (table+1)%4;
}
let plus2 = function(table) {
	return (table+2)%4;
}
let plus3 = function(table) {
	return (table+3)%4;
}
