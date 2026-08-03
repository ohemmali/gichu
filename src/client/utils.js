// Global namespace on these
function error(a, b, c, d, e, f, g, h, i, j, k) {
  log(a, b, c, d, e, f, g, h, i, j, k);
}

let c = 0;

function log(a, b, c, d, e, f, g, h, i, j, k) {
  var str = a;
  if (b !== undefined) str += ' - ' + b;
  if (c !== undefined) str += ' - ' + c;
  if (d !== undefined) str += ' - ' + d;
  if (e !== undefined) str += ' - ' + e;
  if (f !== undefined) str += ' - ' + f;
  if (g !== undefined) str += ' - ' + g;
  if (h !== undefined) str += ' - ' + h;
  if (i !== undefined) str += ' - ' + i;
  if (j !== undefined) str += ' - ' + j;
  if (k !== undefined) str += ' - ' + k;

  // Grab line number of the 'log' call to show the actual calling function.
  var err = getErrorObject();
  var line = err.stack.split('\n')[3];
  var index = line.lastIndexOf('/');
  line = line.substring(index + 1);
  console.log('(' + line + ' ' + str);
}
function printStack() {
  var err = getErrorObject();
  var lines = err.stack.split('\n')
  for (var i = 3; i < lines.length; i++) {
    var line = lines[i];
    var index = line.lastIndexOf('/');
    console.log(line.substring(index + 1));
  }
}
function getErrorObject() {
  try {
    throw Error('');
  } catch (err) {
    return err;
  }
}

(function() {
	
/*
 * Renders any input text. For things like confirmation buttons.
 * Takes a single key as response, and sends it back to the callback.
 */

  Gichu.TextDisplay = class {
    title = null;
		text = null;
		keys = null; // List of valid keys.
		key_text = true;
		callback = null;
		icon = null;
	  constructor(title, text, key_text, keys, callback, icon) {
	    // Note this only works for simple keys. If going to complex keys,
	    // may need to take some inputs or have the caller check on return.
	    this.title = title;
	    this.text = text;
	    this.key_text = key_text;
	    this.keys = keys;
	    this.callback = callback;
	    this.icon = icon;
	  }

	  activate() {
	    var context = SC.layer2;
      SU.rect(context, 0, 0, SF.WIDTH, SF.HEIGHT, 'rgba(0,0,0,0.7)');
      SU.rectCorner(
          context, 8, 100, 100, SF.WIDTH - 200, SF.HEIGHT - 200,
          'rgb(50,50,50)', 'rgb(0,0,0)', 2);

      SU.text(
          context, this.title, 127, 110, SF.FONT_XLB,
          '#FFF');  // start under for measure, then do over
      var measure = context.measureText(this.title);
      SU.rectCorner(
          context, 4, 120, 80, measure.width + 20, 40, 'rgb(100,100,100)',
          'rgb(0,0,0)', 2);
      SU.text(context, this.title, 127, 110, SF.FONT_XLB, '#FFF');

      SU.wrapText(context, this.text, 120, 160, 670, 25, SF.FONT_L, '#AAA');

	    if (this.icon) {
	      SU.circle(
	          context, SF.WIDTH - 175, 90, 50, 'rgb(100,100,100)', '#000', 5);
	      SU.text(
	          context, this.icon, SF.WIDTH - 175, 115, 'bold 50pt ' + SF.FONT,
	          '#FFF', 'center');
	    }

	    let buttx = SU.InitIconImage('✘');
	    SB.add(SF.HALF_WIDTH - 100, SF.HEIGHT*0.75, buttx, this.Decline.bind(this));
	    let butty = SU.InitIconImage('✓');
	    SB.add(SF.HALF_WIDTH + 100, SF.HEIGHT*0.75, butty, this.Accept.bind(this));

	    SG.activeTier = this;
	  }

	  handleKey(key) {
	    for (var i = 0; i < this.keys.length; i++) {
	      if (this.keys[i] === key) {
	        this.teardown(key);
	        return;
	      }
	    }
	    error('unrecognized key pressed in 7textr: ' + key);
	  }

	  Decline() {
	    this.teardown(false);
	  }

	  Accept() {
	    this.teardown(true);
	  }

	  teardown(key) {
	    SU.PopTier();
	    if (this.callback) {
	      this.callback(key);
	    }
	  }
  }


// Saves the state of the current tier.
var stack_images = [];
var stack_buttons = [];
var stack_tier = [];
var stack_callbacks = [];
var stack_candochar = [];
var x;  // Used for randoms.

Gichu.Utils = {

  addProps: function(o1, o2) {
    for (var p in o2) {
      o1[p] = o2[p];
    }
  },
  // Generates a new "random" number based on the seed and offset, result value
  // 0.0 < 1.0
  r: function(seed, offset) {
    if (offset === undefined /* || seed === -1*/) {
      error('bad su.r');
      printStack();
    }
    // The 'sin' method has drawbacks but the solution here doesn't
    // need sequential uncorrelated - just something uncorrelated with
    // the input seeds. The multiplication here breaks up any potential
    // correlations between the seed and offset.
    // https://stackoverflow.com/a/19303725/1791917
    // x = Math.sin(seed + offset + seed * offset/* + S$.game_seed*/) * 10000;
    // return x - Math.floor(x);
    return Math.random();
  },

  // array of [line1, line2, timeout, intervalFunc]
  messages: [],
  off: 55,
  message: function(line1, line2) {
    if (!line2) {
      line2 = '';
    }
    if (line1.length > 33) {
      line1 = line1.substring(0, 30) + '...';
    }
    if (line2.length > 33) {
      line2 = line2.substring(0, 30) + '...';
    }
    var message = {line1: line1, line2: line2, timeout: 25, interval: null};

    // find a free display
    for (var i = 0; i < 10; i++) {
      if (SU.messages[i] === undefined) {
        SU.messages[i] = message;
        SU.messageStart(i);
        break;
      }
    }
    let message_text = line1;
    if (line2 != '') {
      message_text += '\n' + line2;
    }
  },
  messageStart: function(index) {
    SU.messageFader(index);
    var func = function() {
      SU.messageFader(index);
    };
    var message = SU.messages[index];
    message.interval = window.setInterval(func.bind(this), 100);
  },
  messageFader: function(index) {
    var context = SC.layer4;
    context.clearRect(SF.WIDTH - 261, 724 - index * SU.off, 304, 55);
    var message = SU.messages[index];

    if (message.timeout > 0) {
      // Background for better readability
      if (message.timeout / 15 > 1) {
        context.globalAlpha = 1;
      } else {
        context.globalAlpha = message.timeout / 15;
      }
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.fillRect(SF.WIDTH - 260, 726 - index * SU.off, 250, 51);

      context.font = SF.FONT_L;
      context.strokeStyle = '#FFF';
      context.lineWidth = 1;
      context.fillStyle = '#FFF';
      context.textAlign = 'left';
      // context.fill();
      context.fillText(message.line1, SF.WIDTH - 250, 745 - index * SU.off);
      context.fillText(message.line2, SF.WIDTH - 250, 769 - index * SU.off);

      context.globalAlpha = 1;
      message.timeout--;
    } else if (message.timeout <= 0) {  // execute on 0 to clear
      window.clearInterval(message.interval);
      delete SU.messages[index];
    }
  },
  event_message_interval: null,
  ShowEventMessage: function(message, times_called, image, table_tier) {
    // Note this wips out an existing message. Having some way to preserve both
    // would be nice.
    if (!times_called) times_called = 0;
    const size = 1000;
    const max_times = 45;
    let context = SC.layer4;
    context.clearRect(
        SF.HALF_WIDTH - size / 2, SF.HALF_HEIGHT - size / 2, size, size);
    if (times_called === 0) {
      window.clearInterval(this.event_message_interval);
      // First time. Set up.
			if (message.sound) {
				table_tier.playSound(SF[message.sound]);
			}
			if (!message.image && !message.large && !message.small) {
				// Sound only.
				return;
			}
      image = document.createElement('canvas');
      image.width = size;
      image.height = size;
      let ctx = image.getContext('2d');
      let color_stops = [0, 'rgba(255,255,255,0.6)', 1, 'rgba(255,255,255,0)'];
      SU.circleRad(ctx, size / 2, size / 2, size / 2, color_stops);
			if (message.image) {
				let image = SF[message.image];
				ctx.drawImage(image, 0, 0, image.width, image.height, size/2-size/8, size/4, size/4, size/4);
			}
			if (message.image === "IMAGE_DRAGON") {
				// Special case of drawing the dragon pass direction.
				let tableoff = (S$.player_tables[message.small] - S$.player_tables[SG.activeTier.player_name] + 4) % 4;
				if (tableoff >= 0) {
					let arrow = '⇩';
					if (tableoff === 1) arrow = '⇦';
					if (tableoff === 2) arrow = '⇧';
					if (tableoff === 3) arrow = '⇨';
					SU.text(
	          ctx, arrow, size / 2, size * 0.45, '100pt sans-serif', '#444',
	          'center');
				}
			}
			if (message.large) {
				SU.text(
          ctx, message.large, size / 2, size * 0.4, '150pt sans-serif', '#444',
          'center');
			}
      // SU.text(ctx, message.small, size/2, size*0.4, "50pt sans-serif",
      // '#258', 'center');
			if (message.small) {
	      SU.text(
	          ctx, message.small, size / 2+3, size * 0.6+3, '80pt sans-serif', '#FFF',
	          'center');
        SU.text(						
	          ctx, message.small, size / 2, size * 0.6, '80pt sans-serif', '#000',
	          'center');
			}
    }
    context.globalAlpha =
        times_called <= 10 ? 1 : (max_times - times_called) / (max_times - 10);
    context.drawImage(
        image, SF.HALF_WIDTH - size / 2, SF.HALF_HEIGHT - size / 2);
    context.globalAlpha = 1;
    if (times_called < max_times) {
      let callback =
          function() {
        this.ShowEventMessage(message, times_called + 1, image, table_tier);
      };
			this.event_message_interval =
              window.setTimeout(callback.bind(this), 50);
    }
  },

	// Shows a confirmation window with the provided title, text, keys and callback. 
	ConfirmWindow: function(title, text, callback, icon) {
		let tier = new Gichu.TextDisplay(title, text, [SF.CONFIRM_KEY_DISPLAY+": Confirm", "X: Cancel"], [SF.CONFIRM_KEY_VALUE, Gichu.Key.X], callback, icon);
		SU.PushTier(tier);
	},


  PIx2: (Math.PI * 2) - 0.0001,
  circleRad: function(context, x, y, rad, colorStops, stroke, strokeWidth) {
    context.beginPath();
    context.arc(x, y, rad, 0, PIx2, false);
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (colorStops !== null) {
      grd = context.createRadialGradient(x, y, 0, x, y, rad);
      for (var n = 0; n < colorStops.length; n += 2) {
        grd.addColorStop(colorStops[n], colorStops[n + 1]);
      }
      context.fillStyle = grd;
      context.fill();
    }
  },
  regularPolygon: function(
      context, x, y, sides, radius, fill, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y - radius);
    for (var i = 1; i < sides; i++) {
      var dx = Math.sin(i * PIx2 / sides) * radius;
      var dy = 0 - Math.cos(i * PIx2 / sides) * radius;
      context.lineTo(x + dx, y + dy);
    }
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    context.fillStyle = fill;
    context.fill();
  },
  regularPolygonGrad: function(
      context, x, y, sides, radius, colorStops, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y - radius);
    for (var i = 1; i < sides; i++) {
      var dx = Math.sin(i * PIx2 / sides) * radius;
      var dy = 0 - Math.cos(i * PIx2 / sides) * radius;
      context.lineTo(x + dx, y + dy);
    }
    context.closePath();

    var grd;
    if (colorStops !== null) {
      grd = context.createRadialGradient(x, y, 0, x, y, radius);
      for (var n = 0; n < colorStops.length; n += 2) {
        grd.addColorStop(colorStops[n], colorStops[n + 1]);
      }
      context.fillStyle = grd;
      context.fill();
    }

    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
  },
  regularPolygonRad: function(
      context, x, y, sides, radius, colorStops, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y - radius);
    for (var i = 1; i < sides; i++) {
      var dx = Math.sin(i * PIx2 / sides) * radius;
      var dy = 0 - Math.cos(i * PIx2 / sides) * radius;
      context.lineTo(x + dx, y + dy);
    }
    context.closePath();

    var grd;
    if (colorStops !== null) {
      grd = context.createRadialGradient(x, y, 0, x, y, radius);
      for (var n = 0; n < colorStops.length; n += 2) {
        grd.addColorStop(colorStops[n], colorStops[n + 1]);
      }
      context.fillStyle = grd;
      context.fill();
    }
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (colorStops !== null) {
      grd = context.createRadialGradient(x, y, 0, x, y, radius);
      for (var n = 0; n < colorStops.length; n += 2) {
        grd.addColorStop(colorStops[n], colorStops[n + 1]);
      }
      context.fillStyle = grd;
      context.fill();
    }
  },
  line: function(context, x, y, x2, y2, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x2, y2);
    // context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
  },
  quadratic: function(context, x, y, x2, y2, x3, y3, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x2, y2, x3, y3);
    // context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
  },
  circle: function(context, x, y, rad, fill, stroke, strokeWidth) {
    context.beginPath();
    context.arc(x, y, rad, 0, PIx2, false);
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
  },
  triangle: function(context, x, y, x2, y2, x3, y3, fill, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x2, y2);
    context.lineTo(x3, y3);
    context.lineTo(x, y);
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
  },
  quadangle: function(
      context, x, y, x2, y2, x3, y3, x4, y4, fill, stroke, strokeWidth) {
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x2, y2);
    context.lineTo(x3, y3);
    context.lineTo(x4, y4);
    context.lineTo(x, y);
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
  },
  rect: function(context, x, y, width, height, fill, stroke, strokeWidth) {
    context.beginPath();
    context.rect(x, y, width, height);
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
  },
  rectGrad: function(
      context, x, y, width, height, x1, y1, x2, y2, colorStops, stroke,
      strokeWidth) {
    context.beginPath();
    context.rect(x, y, width, height);
    context.closePath();

    grd = context.createLinearGradient(x1, y1, x2, y2);
    for (var n = 0; n < colorStops.length; n += 2) {
      grd.addColorStop(colorStops[n], colorStops[n + 1]);
    }
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    context.fillStyle = grd;
    context.fill();
  },
  fillRadGrad: function(context, x1, y1, rad, colorStops) {
    var grd = context.createRadialGradient(x1, y1, 0, x1, y1, rad);
    for (var n = 0; n < colorStops.length; n += 2) {
      grd.addColorStop(colorStops[n], colorStops[n + 1]);
    }
    context.fillStyle = grd;
    context.fill();
  },
  rectRad: function(
      context, x, y, width, height, x1, y1, rad, colorStops, stroke,
      strokeWidth) {
    context.beginPath();
    context.rect(x, y, width, height);
    context.closePath();
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (colorStops !== null) {
      grd = context.createRadialGradient(x1, y1, 0, x1, y1, rad);
      for (var n = 0; n < colorStops.length; n += 2) {
        grd.addColorStop(colorStops[n], colorStops[n + 1]);
      }
      context.fillStyle = grd;
      context.fill();
    }
  },
  ellipse: function(
      context, centerx, ccentery, radx, rady, fill, stroke, strokeWidth) {
    context.save();  // save state
    context.beginPath();

    context.translate(centerx - radx, ccentery - rady);
    context.scale(radx, rady);
    context.arc(1, 1, 1, 0, PIx2, false);
    context.restore();  // restore to original state

    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
  },
  ClearAllLayers: function() {
    for (let layer_name in Gichu.Canvas) {
      let layer = Gichu.Canvas[layer_name];
      // layer.setTransform(1, 0, 0, 1, 0, 0);
      // layer.globalcompositeoperation = "source-over";
      // SU.rect(layer, 0, 0, SF.HEIGHT, SF.WIDTH, "#000");
      layer.clearRect(0, 0, SF.HEIGHT, SF.WIDTH);
    }
  },

  Stringify: function(obj, with_limit /*optional*/) {
    // debug version
    // var cache = [];
    var cache = new Set();
    var num_objs = 0;
    var str = JSON.stringify(obj, function(key, value) {
      if (typeof value === 'object' && value !== null) {
        // error("NEW   ", JSON.stringify(value))
        // error("NEW   ", key)
        if (cache.has(value)) {
          // if (cache.indexOf(value) !== -1) {
          // Circular reference found, discard key
          error('debug: cyclic object', key, value);
          // error("debug: cyclic object",key,JSON.stringify(value));
          for (var x in value) {
            error('field: ', x);
          }
          return;
        }
        // cache.push(value);
        cache.add(value);
        if (with_limit) {
          ++num_objs;
          if (num_objs >= 500) {
            if (num_objs === 500) {
              error('limiting at 500 objects');
            }
            return;
          }
        }
      }
      return value;
    });
    cache = null;
    return str;
    // faster non-debug version:
    // var str = JSON.stringify(data);
  },
  S: function(obj) {
    return SU.Stringify(obj, /*with_limit=*/ true);
  },
  S1: function(obj) {
    return SU.Stringify(obj, /*with_limit=*/ false);
  },
  formatDataForExport: function(data) {
    let Set_toJSON =
        function(key, value) {
      if (typeof value === 'object' && value instanceof Set) {
        return [...value];
      }
      return value;
    }
    // This doesn't really need to be base 64, but with potential for all the
    // special chars it's a convenient storage format.
    var str = window.btoa(encodeURIComponent(SU.Stringify(data)));
    return '[' + str + ']';
  },

  //      localStorage[save_field] = SU.formatDataForExport(S$);

  displayBorderNodark: function(title, ctx) {
    SU.rectCorner(
        ctx, 8, 50, 50, SF.WIDTH - 100, SF.HEIGHT - 150, 'rgb(50,50,50)',
        'rgb(0,0,0)', 2);

    SU.text(
        ctx, title, 77, 60, SF.FONT_XLB,
        '#FFF');  // start under for measure, then do over
    var measure = ctx.measureText(title);
    SU.rectCorner(
        ctx, 4, 70, 30, measure.width + 20, 40, 'rgb(100,100,100)',
        'rgb(0,0,0)', 2);
    SU.text(ctx, title, 77, 60, SF.FONT_XLB, '#FFF');
  },
  displayBorder: function(title, ctx) {
    SU.rect(ctx, 0, 0, SF.WIDTH, SF.HEIGHT, 'rgba(0,0,0,0.7)');
    SU.displayBorderNodark(title, ctx);
  },
  rectCorner: function(
      ctx, corner, x, y, width, height, fill, stroke, strokeWidth,
      /*optional*/ fill_rotation) {
    var r = corner;
    var w = width;
    var h = height;

    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.arc(w - r, r, r, Math.PI * 3 / 2, 0);
    ctx.lineTo(w, h - r);
    ctx.arc(w - r, h - r, r, 0, Math.PI / 2);
    ctx.lineTo(r, h);
    ctx.arc(r, h - r, r, Math.PI / 2, Math.PI);
    ctx.lineTo(0, r);
    ctx.arc(r, r, r, Math.PI, Math.PI * 3 / 2);
    ctx.closePath();
    ctx.restore();
    if (fill) {
      if (fill_rotation) {
        ctx.save();
        ctx.rotate(fill_rotation);
      }
      ctx.fillStyle = fill;
      ctx.fill();
      if (fill_rotation) {
        ctx.restore();
      }
    }
    if (stroke) {
      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  },
  rectCornerGrad: function(
      ctx, corner, x, y, width, height, colorStops, stroke, strokeWidth,
      horizontal) {
    var r = corner;
    var w = width;
    var h = height;

    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.arc(w - r, r, r, Math.PI * 3 / 2, 0);
    ctx.lineTo(w, h - r);
    ctx.arc(w - r, h - r, r, 0, Math.PI / 2);
    ctx.lineTo(r, h);
    ctx.arc(r, h - r, r, Math.PI / 2, Math.PI);
    ctx.lineTo(0, r);
    ctx.arc(r, r, r, Math.PI, Math.PI * 3 / 2);
    ctx.closePath();
    ctx.restore();
    var grd;
    if (horizontal) {
      grd = ctx.createLinearGradient(x, y, x + width, y);
    } else {
      grd = ctx.createLinearGradient(x, y, x, y + height);
    }
    for (var n = 0; n < colorStops.length; n += 2) {
      grd.addColorStop(colorStops[n], colorStops[n + 1]);
    }
    ctx.fillStyle = grd;
    ctx.fill();

    if (stroke) {
      ctx.lineWidth = strokeWidth;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  },

  text: function(context, text, x, y, font, color, align, stroke, strokeWidth) {
    var origalign = context.textAlign;
    if (align) {
      context.textAlign = align;
    } else {
      context.textAlign = 'left';
    }
    context.font = font;
    context.fillStyle = color;
    if (stroke) {
      context.lineWidth = strokeWidth;
      context.strokeStyle = stroke;
      context.strokeText(text, x, y);
      context.fillText(text, x, y);
    } else {
      context.fillText(text, x, y);
    }
    context.textAlign = origalign;
  },
  wrapText: function(
      context, text, x, y, maxWidth, lineHeight, font, color, align) {
    context.font = font;
    context.fillStyle = color;
    if (align) {
      context.textAlign = align;
    } else {
      context.textAlign = 'left';
    }
    var yoff = 0;

    var lines = text.split('\n');

    for (var row = 0; row < lines.length; row++) {
      var line = '';
      var words = lines[row].split(' ');
      for (var n = 0; n < words.length; n++) {
        var testLine = line + words[n] + ' ';
        var metrics = context.measureText(testLine);
        var testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
          context.fillText(line, x, y + yoff);
          line = words[n] + ' ';
          yoff += lineHeight;
        } else {
          line = testLine;
        }
      }
      context.fillText(line, x, y + yoff);
      yoff += lineHeight;
    }
    return yoff;
  },
  // Deep copies an object. Just the object, not the template.
  Clone: function(obj) {
    return JSON.parse(JSON.stringify(obj));
  },
  // Faster alternative with limitations.
  FastClone: function(obj) {
    if (null == obj || 'object' != typeof obj) return obj;
    if (obj instanceof Array) {
      var copy = [];
      for (var i = 0, len = obj.length; i < len; i++) {
        copy[i] = SU.FastClone(obj[i]);
      }
      return copy;
    }
    if (obj instanceof Object) {
      var copy = {};
      for (var attr in obj) {
        if (obj.hasOwnProperty(attr)) copy[attr] = SU.FastClone(obj[attr]);
      }
      return copy;
    }
    error('Bad FastClone: ', Stringify(obj));
  },

  PushTier: function(new_tier, optional_callback) {
		SC.layer4.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);  // Clear fading overlay if any.
    let images_copy = {};
    stack_images.push(images_copy);
    for (let layer_name in Gichu.Canvas) {
      let layer = Gichu.Canvas[layer_name];
      let img = document.createElement('canvas');
      img.width = layer.canvas.width;
      img.height = layer.canvas.height;
      var ctx = img.getContext('2d');
      ctx.drawImage(layer.canvas, 0, 0);
      images_copy[layer_name] = ctx;
      //				layer.clearRect(0, 0, SF.WIDTH,
      //SF.HEIGHT);
    }

    stack_buttons.push(SB.get());
    stack_tier.push(SG.activeTier);
    stack_callbacks.push(optional_callback);  // Can be undefined.
    stack_candochar.push(SG.allow_char_key);

    SB.clear();
    new_tier.activate();
  },
  PopTier: function() {
    let images_copy = stack_images.pop();
    if (!images_copy) {
      return;
    }

    for (let layer_name in images_copy) {
      let layer = Gichu.Canvas[layer_name];
      if (layer) {  // Fade layer may have been removed.
        layer.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
        layer.save();
        layer.setTransform(1, 0, 0, 1, 0, 0);
        layer.drawImage(images_copy[layer_name].canvas, 0, 0);
        layer.restore();
      }
    }

    SG.allow_char_key = stack_candochar.pop();
    SB.put(stack_buttons.pop());
    SG.activeTier = stack_tier.pop();
    let callback = stack_callbacks.pop();
    if (callback) {
      callback();
    }
    if (!SG.activeTier) {
      return;
    }
    if (SG.activeTier.CheckForRefresh) {
      SG.activeTier.CheckForRefresh();
    }
    if (SG.activeTier.PopCallback) {
      SG.activeTier.PopCallback();
    }
    // Don't activate the existing tier. Just let it pick up where it left off.
  },

  // Artifact and hero character fill pattern.
  GetFillPattern: function(size, seed, r, g, b, /*optional*/ max_brightness) {
    if (!max_brightness) {
      max_brightness = 150;
    }
    var stampi = document.createElement('canvas');
    stampi.width = size;
    stampi.height = size;
    var stampc = stampi.getContext('2d');
    SU.rect(stampc, 0, 0, size, size, 'rgb(' + r + ',' + g + ',' + b + ')');
    var times = Math.floor(SU.r(seed, 12.1) * 9) + 5;
    for (var i = 0; i < times; i++) {
      var option = Math.floor(SU.r(seed, 12.2 + i) * 3);
      switch (option) {
        case 0:
          SU.circle(
              stampc, SU.r(seed, 17.2 + i) * size, SU.r(seed, 17.3 + i) * size,
              SU.r(seed, 17.4 + i) * size / 2,
              'rgb(' + r + ',' + g + ',' + b + ')');
          break;
        case 1:
          SU.line(
              stampc, SU.r(seed, 18.2 + i) * size, SU.r(seed, 18.3 + i) * size,
              SU.r(seed, 18.4 + i) * size, SU.r(seed, 18.5 + i) * size,
              'rgb(' + r + ',' + g + ',' + b + ')', SU.r(seed, 18.4 + i) * 5);
          break;
        case 2:
          SU.regularPolygon(
              stampc, SU.r(seed, 18.2 + i) * size / 2,
              SU.r(seed, 18.3 + i) * size / 2,
              Math.floor(SU.r(seed, 18.4 + i) * 9) + 3,
              SU.r(seed, 18.5 + i) * 10, 'rgb(' + r + ',' + g + ',' + b + ')',
              null, 0);
          break;
      }
      r +=
          Math.floor(SU.r(seed, 9.5 + i) * max_brightness) - max_brightness / 2;
      g +=
          Math.floor(SU.r(seed, 9.6 + i) * max_brightness) - max_brightness / 2;
      b +=
          Math.floor(SU.r(seed, 9.7 + i) * max_brightness) - max_brightness / 2;
      r = fixColor(r);
      g = fixColor(g);
      b = fixColor(b);
    }
    // Overlay the image on itself, for varity.
    stampc.translate(size / 2, size / 2);
    stampc.rotate(Math.PI / 2);
    stampc.globalAlpha = 0.75;
    stampc.drawImage(stampi, -size / 3, -size / 3, size, size);
    stampc.rotate(Math.PI / 2);
    stampc.globalAlpha = 0.5;
    stampc.drawImage(stampi, -size / 4, -size / 4, size, size);
    stampc.rotate(Math.PI / 2);
    stampc.globalAlpha = 0.25;
    stampc.drawImage(stampi, -size / 5, -size / 6, size, size);

    stampc.globalAlpha = 0.35;
    stampc.drawImage(stampi, -size / 2, -size / 2, size / 2, size / 2);
    stampc.drawImage(stampi, 0, -size / 2, size / 2, size / 2);
    stampc.drawImage(stampi, -size / 2, 0, size / 2, size / 2);
    stampc.drawImage(stampi, 0, 0, size / 2, size / 2);

    return stampi;
  },

  // Switch the browser to fullscreen.
  GoFullscreen() {
    // let container = document.getElementById("container");
    let container = document.getElementsByTagName('BODY')[0];
    if (container.requestFullScreen) {
      container.requestFullScreen();
    } else if (container.webkitRequestFullScreen) {
      container.webkitRequestFullScreen();
    } else if (container.mozRequestFullScreen) {
      container.mozRequestFullScreen();
    }
  },

  // Switch back to base canvas to prepare for a resize. Update layers.
  ResetScreenResize: function() {
    // Opposite of above. Could make these into utilities.
    let old_width = SC.layer2.canvas.width;    // window.outerWidth;
    let old_height = SC.layer2.canvas.height;  // window.outerHeight;
    let new_width = SF.WIDTH;
    let new_height = SF.HEIGHT;

    let container = document.getElementById('container');
    container.style.width = new_width + 'px';
    container.style.height = SF.HEIGHT + 'px';
    container.style.border = '0px';

    SG.scalex = 1;
    SG.scaley = 1;

    // TODO: put this in the same loop below? Build an array first? Or just
    // combine them?
    for (let context_key in S3) {
      S3[context_key].width = new_width;
      S3[context_key].height = new_height;
    }

    for (let context_key in SC) {
      let orig_canvas = SC[context_key].canvas;

      let temp_canvas = document.createElement('canvas');
      temp_canvas.width = new_width;
      temp_canvas.height = new_height;
      let temp_context = temp_canvas.getContext('2d');
      // Undo the scaling of the prior.
      temp_context.save();
      temp_context.scale(new_width / old_width, new_height / old_height);
      temp_context.drawImage(orig_canvas, 0, 0);
      temp_context.restore();

      orig_canvas.width = new_width;
      orig_canvas.height = new_height;
      let context = orig_canvas.getContext('2d');
      context.drawImage(temp_canvas, 0, 0);
      context.scale(SG.scalex, SG.scaley);
      //	        orig_canvas.setAttribute('style',
      //'position:absolute;left:0px;top:0px;align: center;display:
      //inline-block;width: '+orig_canvas.width+'px;height:
      //'+orig_canvas.height+'px;');
    }

    SF.TEXT_HEIGHT = new_height;
  },

  // Browser switched sizes or went to fullscreen. Update layers for the new
  // size.
  HandleScreenResize: function() {
    let old_width = SF.WIDTH;
    let old_height = SF.HEIGHT;
    let new_width = window.innerWidth;
    let show_text = true;
    if (localStorage[SF.LOCALSTORAGE_HIDE_HOTKEYS]) {
      show_text = false;
      new_width = window.innerWidth;
    }
    let new_height = window.innerHeight;

    let container = document.getElementById('container');
    container.style.width = window.innerWidth + 'px';
    container.style.height = window.innerHeight + 'px';
    container.style.left = '0px';
    container.style.top = '0px';
    container.style.border = '0px';

    // Maintain a 1000/800 aspect ratio on the main window.
    // Pad the left and right or top and bottom as needed.
    if (!localStorage[SF.LOCALSTORAGE_UNLOCK_RATIO]) {
      let target_ratio = SF.WIDTH / SF.HEIGHT;
      let current_ratio = (window.innerWidth) / window.innerHeight;
      if (target_ratio <= current_ratio) {
        // Horizontal padding.
        new_width = Math.round(window.innerHeight * target_ratio);
        container.style.width = new_width + 'px';
        container.style.left =
            Math.round((window.innerWidth - new_width) / 2) + 'px';
      } else {
        // Vertical padding.
        new_height = Math.round((window.innerWidth) / target_ratio);
        container.style.height = new_height + 'px';
        container.style.top =
            Math.round((window.innerHeight - new_height) / 2) + 'px';
      }
    }
    SG.scalex = new_width / old_width;
    SG.scaley = new_height / old_height;

		for (let context_key in S3) {
			S3[context_key].width = new_width;
			S3[context_key].height = new_height;
		}


    //			window.innerWidth

    // SF.WIDTH
    // width: 100%;
    // height: 100%;
    // Don't forget to reset the mouse
    // Move windowResize to a utility and condense.

    // Resize the canvases, preserving the original data.
    for (let context_key in SC) {
      let orig_canvas = SC[context_key].canvas;

      let temp_canvas = document.createElement('canvas');
      temp_canvas.width = new_width;
      temp_canvas.height = new_height;
      let temp_context = temp_canvas.getContext('2d');
      temp_context.scale(SG.scalex, SG.scaley);
      temp_context.drawImage(orig_canvas, 0, 0);

      orig_canvas.width = new_width;
      orig_canvas.height = new_height;
      let context = orig_canvas.getContext('2d');
      context.drawImage(temp_canvas, 0, 0);
      context.scale(SG.scalex, SG.scaley);
      orig_canvas.setAttribute(
          'style',
          'position:absolute;left:0px;top:0px;align: center;display: inline-block;width: ' +
              orig_canvas.width + 'px;height: ' + orig_canvas.height + 'px;');
    }

    // Leave SF.HEIGHT, WIDTH, etc to the original. These will draw scaled.
    SF.TEXT_HEIGHT = new_height;

    let element = document.getElementById('container');
    let position = element.getBoundingClientRect();
    SF.MARGIN_LEFT = position.left;
    SF.MARGIN_TOP = position.top;

    if (SG.activeTier && SG.activeTier.renderer &&
        SG.activeTier.renderer.FullRedraw) {
			SG.activeTier.renderer.table3d.Setup();
      SG.activeTier.renderer.FullRedraw();
    }
  },

  // In full screen mode.
  IsFullscreen: function() {
    return document.fullScreen || document.mozFullScreen ||
        document.webkitIsFullScreen;
  },

  // Builds a pattern.
  BuildGraphicStamp: function(seed, r, g, b, /*optional*/scale) {
    let sizex = Math.floor(SU.r(seed, 8.4) * 110) + 35;
    let sizey = Math.floor(SU.r(seed, 8.5) * 110) + 35;
		if (scale) {
			sizex = Math.floor(sizex*scale);
			sizey = Math.floor(sizey*scale);
		}
    let stamp = document.createElement('canvas');
    stamp.width = sizex;
    stamp.height = sizey;
    let size = Math.max(sizex, sizey);
    let context = stamp.getContext('2d');

    // Random symbol.
    let s = 0;
    let size2 = size * 1.3;
    let off = (size2 - size) / 2;
    for (let x = 0; x < Math.round(SU.r(seed, s++) * 3) + 1; x++) {
      context.beginPath();
      context.moveTo(SU.r(seed, s++) * size2, SU.r(seed, s++) * size2);
      for (let i = 0; i < Math.round(SU.r(seed, s++) * 5) + 2; i++) {
        // context.lineTo(SU.r(seed, s++)*size, SU.r(seed, s++)*size);
        let type = Math.floor(SU.r(seed++, 51.81) * 4);
        switch (type) {
          case 0:
            context.arcTo(
                SU.r(seed++, 1.82) * size2 - off,
                SU.r(seed++, 2.83) * size2 - off,
                SU.r(seed++, 3.84) * size2 - off,
                SU.r(seed++, 4.85) * size2 - off, SU.r(seed++, 5.86) * PIx2);
            break;
          case 1:
            context.bezierCurveTo(
                SU.r(seed++, 1.87) * size2 - off,
                SU.r(seed++, 2.88) * size2 - off,
                SU.r(seed++, 3.89) * size2 - off,
                SU.r(seed++, 4.90) * size2 - off,
                SU.r(seed++, 5.91) * size2 - off,
                SU.r(seed++, 6.92) * size2 - off);
            break;
          case 2:
            context.quadraticCurveTo(
                SU.r(seed++, 9.95) * size2 - off,
                SU.r(seed++, 10.96) * size2 - off,
                SU.r(seed++, 11.97) * size2 - off,
                SU.r(seed++, 12.97) * size2 - off);
            break;
          case 3:
            context.lineTo(
                SU.r(seed++, 9.95) * size2 - off,
                SU.r(seed++, 10.96) * size2 - off);
            break;
            /*
    case 4:
            SU.regularPolygon(context, SU.r(seed++, 9.95) * size2,
    SU.r(seed++, 10.96) * size2, Math.round(SU.r(seed++, 82.31)*4)+3,
    SU.r(seed++, 11.97) * size2/3, 'rgb('+r+','+g+','+b+')');
            //SU.circle(context, SU.r(seed++, 9.95) * size2, SU.r(seed++, 10.96)
    * size2, SU.r(seed++, 11.97) * size2/2, 'rgb('+r+','+g+','+b+')'); break;
            */
          default:
            error('drawicontypeerror');
        }
      }
      context.closePath();
      context.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      context.fill();
    }

    context.save();
    context.scale(-1, -1);
    context.drawImage(stamp, -size, -size);
    context.scale(-1, 1);
    context.drawImage(stamp, size, -size);
    context.scale(1, -1);
    context.drawImage(stamp, -size, -size);
    context.restore();

    // SU.rect(context, 0, 0, size, size, 'rgb('+r+','+g+','+b+')');
    return context.createPattern(stamp, 'repeat');
  },

  // Common helper to generate an image based on a unicode symbol.
  InitIconImage: function(symbol) {
    let img = document.createElement('canvas');
    img.width = 50;
    img.height = 50;
    let ctx = img.getContext('2d');
    SU.text(ctx, symbol, 25, 38, 'bold 30pt ' + SF.FONT, '#FFF', 'center');
    return img;
  },

  buildImages: function() {
    // Checkmark.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_CHECK, 37, 65, 'bold 60pt serif', '#FFF', 'center');
    SM.buttCheck = img;

    // Play.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_PLAY, 37, 68, 'bold 60pt serif', '#FFF', 'center');
    SM.buttPlay = img;

    // X.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_X, 37, 65, 'bold 60pt serif', '#FFF', 'center');
    SM.buttX = img;

    // Three lines for config.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.line(ctx, 10, 17, 64, 17, '#FFF', 5);
    SU.line(ctx, 10, 37, 64, 37, '#FFF', 5);
    SU.line(ctx, 10, 57, 64, 57, '#FFF', 5);
    SM.buttGear = img;
		
		// Spectate icon.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_SEE_CARDS, 37, 65, 'bold 60pt serif', '#FF0', 'center');
    SM.buttSeeAll = img;

		// Add Bot.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_BOT, 37, 65, 'bold 60pt serif', '#FF0', 'center');
    SM.buttBot = img;

		// Dice.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_DICE, 37, 65, 'bold 60pt serif', '#FF0', 'center');
    SM.buttDice = img;
		
		// Magnifying glass.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_MAGNIFY, 37, 65, 'bold 60pt serif', '#FF0', 'center');
    SM.buttMagnify = img;

		// Clock.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_CLOCK, 37, 65, 'bold 60pt serif', '#FF0', 'center');
    SM.buttClock = img;

    // Lock.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_LOCK, 37, 65, 'bold 60pt serif', '#FFF', 'center');
    SM.buttLock = img;

    // PickUp.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_PICKUP, 37, 65, 'bold 60pt serif', '#FFF', 'center');
    SM.buttPickup = img;

    // Bomb
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(ctx, SF.SYMBOL_BOMB, 37, 55, 'bold 40pt serif', '#FFF', 'center');
    SM.buttBomb = img;

    // One no wish.
    img = document.createElement('canvas');
    img.width = 74;
    img.height = 74;
    ctx = img.getContext('2d');
    SU.text(
        ctx, SF.SYMBOL_NO_WISH, 37, 55, 'bold 40pt serif', '#888', 'center');
    SM.buttNoWish = img;

    SM.buttCards = [];
    for (let i = 0; i < SF.SUIT_SIZE; i++) {
      img = document.createElement('canvas');
      img.width = 74;
      img.height = 74;
      ctx = img.getContext('2d');
      SU.text(
          ctx, cardStr(i), 37, 55, 'bold 40pt sans-serif', '#888', 'center');
      SM.buttCards.push(img);
    }
    this.drawCards();
  },

  drawSymbolCard: function(width, height, ctx, symbol, color, draw_mid) {
    let font = '40pt sans-serif';
		if (isString(symbol)) {
	    ctx.save();
	    ctx.translate(width / 2, height / 2);
	    SU.text(ctx, symbol, -width * 0.30, -height * 0.31, font, color, 'center')
	    SU.text(ctx, symbol, width * 0.30, -height * 0.31, font, color, 'center')
		
	    SU.text(ctx, symbol, -width * 0.30, height * 0.44, font, color, 'center')
	    SU.text(ctx, symbol, width * 0.30, height * 0.44, font, color, 'center')
			/*
	    ctx.rotate(Math.PI);
	    SU.text(ctx, symbol, -width * 0.33, -height * 0.33, font, color, 'center')
	    SU.text(ctx, symbol, width * 0.33, -height * 0.33, font, color, 'center')
			*/
	    ctx.restore();
		} else {
			let size = width*0.3;
			let buffer = 6;
			ctx.drawImage(symbol, 0, 0, symbol.width, symbol.height, buffer, buffer, size, size);
			ctx.drawImage(symbol, 0, 0, symbol.width, symbol.height, width-size-buffer, buffer, size, size);
			ctx.drawImage(symbol, 0, 0, symbol.width, symbol.height, buffer, height-size-buffer, size, size);
			ctx.drawImage(symbol, 0, 0, symbol.width, symbol.height, width-size-buffer, height-size-buffer, size, size);
		}
    if (draw_mid) {
			if (isString(symbol)) {
	      SU.text(
	          ctx, symbol, width / 2, height * 0.68, '105pt sans-serif', '#CCC',
	          'center')
			} else {
				let size = width * 0.9;
				ctx.drawImage(symbol, 0, 0, symbol.width, symbol.height, width/2-size/2, height/2-size/2, size, size);
			}
    }
		// Add an underline for 9s and 6s for easier reading.
		if (symbol === "9" || symbol === "6") {
			this.drawSymbolCard(width, height, ctx, "_", color, draw_mid);
		}		
  },

  drawPointsStar: function(width, height, ctx, symbol, big) {
    let font = big ? '15pt sans-serif' : '11pt sans-serif';
    ctx.save();
    ctx.translate(width / 2, height / 2);
    SU.text(ctx, symbol, 0, -height * 0.39, font, '#444', 'center')
    ctx.scale(1, -1);
    SU.text(ctx, symbol, 0, -height * 0.39, font, '#444', 'center')
    ctx.restore();
  },

  // Add letters to the card. Number of letters = card value.
  addCardChars: function(width, height, ctx, card_num, suit_char, suit_color) {
    const font = '18pt sans-serif';
    // Need to define the order that these get drawn.
    // There are 3 columns. Middle column is offset higher a little.
    const order = [
      // Column, row.
      [1, 1],
      [1, 2],
      [1, 0],
      [1, 3],
      [0, 3],
      [2, 3],
      [0, 2],
      [2, 4],
      [2, 2],
      [0, 4],
      [0, 1],
      [2, 5],
      [2, 1],
      [0, 5],
    ];
    for (let i = 0; i < card_num; i++) {
      let place = order[i];
      let x = width / 2 + (place[0] - 1) * width / 6;
      let y = height / 2 + (place[1] - 2) * height / 9;
      if (place[0] == 1) {
        // Shift middle column down.
        y += height * 0.16;
      }
      y -= height * 0.10;  // Printing offset.
      SU.text(ctx, suit_char, x, y, font, suit_color, 'center');
    }
  },

  drawSmallCard: function(width, height, ctx, symbol, color) {
    let font = '130pt sans-serif';
		if (isString(symbol)) {
	    SU.text(ctx, symbol, width / 2, height * 0.73, font, color, 'center');
		} else {
			ctx.drawImage(symbol, 0, 0, symbol.width, symbol.height, 0, height/2-width/2, width, width);
		}
  },

  drawCards: function() {
    SM.cards = [];
    SM.cards3 = [];
    const height = 256;
    const width = Math.floor(height / SF.CARD_SIZE_RATIO);
    for (let i = 0; i < SF.NUM_CARDS; i++) {
      let img = document.createElement('canvas');
      img.width = width;
      img.height = height;
      let ctx = img.getContext('2d');
      SU.rectCorner(ctx, 13, 1, 1, width - 2, height - 2, '#FFF', '#444', 2);

      let card_suit = cardSuit(i);
      let card_str = cardStr(i);
      let card_num = cardNum(i);
      let card_color = suitColor(card_suit);
      let suit_char = suitChar(card_suit);

      if (i === SF.DOG) {
        this.drawSymbolCard(
            width, height, ctx, SF.IMAGE_DOG, '#888', /*draw_mid=*/ true);
      } else if (i == SF.ONE) {
        this.drawSymbolCard(
            width, height, ctx, SF.IMAGE_ONE, '#444', /*draw_mid=*/ true);
      } else if (i == SF.DRAGON) {
        this.drawSymbolCard(
            width, height, ctx, SF.IMAGE_DRAGON, '#888', /*draw_mid=*/ true);
      } else if (i == SF.PHOENIX) {
        this.drawSymbolCard(
            width, height, ctx, SF.IMAGE_PHOENIX, '#888', /*draw_mid=*/ true);
      } else {
        this.drawSymbolCard(
            width, height, ctx, card_str, card_color,
            /*draw_mid=*/ card_num > 10);
      }
      // Add points stars.
      if (i == SF.DRAGON) {
        this.drawPointsStar(width, height, ctx, '←★→', /*big=*/ true);
      } else if (i == SF.PHOENIX) {
        this.drawPointsStar(width, height, ctx, '☆', /*big=*/ true);
      } else if (card_num === 13 || card_num === 10) {
        this.drawPointsStar(width, height, ctx, '★', /*big=*/ true);
      } else if (card_num === 5) {
        this.drawPointsStar(width, height, ctx, '★', /*big=*/ false);
      }
      if (card_num >= 2 && card_num <= 14 && i < SF.DOG) {
        this.addCardChars(width, height, ctx, card_num, suit_char, card_color);
      }
      SM.cards.push(img);
    }

    // Add a blank placeholder card, for trading.
    let img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    let ctx = img.getContext('2d');
    SU.rectCorner(ctx, 13, 1, 1, width - 2, height - 2, '#AAA', '#444', 2);
    SM.blankcard = img;

    // Card to show when bots are playing.
    img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    ctx = img.getContext('2d');
    SU.rectCorner(ctx, 13, 1, 1, width - 2, height - 2, '#FFF', '#444', 2);
    SU.text(ctx, SF.SYMBOL_BOT, width/2, 165, 'bold 80pt serif', 'rgba(0,0,0,0.5)', 'center');
    SM.botcard = img;

    // Disabled card image, for unplayables.
    img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    ctx = img.getContext('2d');
    let colorstops = [
      0, 'rgba(100,100,100,0)', 0.4, 'rgba(100,100,100,0)', 0.5, 'rgba(100,100,100,0.1)', 1,
      'rgba(100,100,100,1)'
    ];
    SU.rectCornerGrad(
        ctx, 13, 1, 1, width - 2, height - 2, colorstops, undefined, undefined,
        /*horizontal=*/ false);
		SM.partdisabledcard = img;

    img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    ctx = img.getContext('2d');
    SU.rectCorner(
			ctx, 13, 1, 1, width - 2, height - 2, 'rgba(100,100,100,0.5)');
		SM.disabledcard = img;		
		
		/*
    img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    ctx = img.getContext('2d');
    // rectCornerGrad: function(ctx, corner, x, y, width, height, colorStops,
    // stroke, strokeWidth, horizontal) {
    let colorstops = [
      0, 'rgba(100,100,100,0)', 0.4, 'rgba(100,100,100,0)', 0.5, 'rgba(100,100,100,0.1)', 1,
      'rgba(100,100,100,1)'
    ];
    SU.rectCornerGrad(
        ctx, 13, 1, 1, width - 2, height - 2, colorstops, undefined, undefined,
        / *horizontal=* / false);
    // SU.rectCorner(ctx, 13, 1, 1, width-2, height-2, 'rgba(200,100,100,0.5)',
    // "#444", 2);
    SM.disabledcard = img;
		*/

    // Back of the cards.
    img = document.createElement('canvas');
    img.width = width;
    img.height = height;
    ctx = img.getContext('2d');
		SU.rectCorner(ctx, 13, 5, 5, width-10, height-10, "#FFF", "#000", 1);
		Math.seedrandom(S$.table_card_name+"x");
		let pattern = this.GetFillPattern(Math.floor(Math.random()*height)+5, Math.random(), Math.floor(Math.random()*256),Math.floor(Math.random()*256),Math.floor(Math.random()*256));
    pattern = ctx.createPattern(pattern, 'repeat');
		SU.rectCorner(ctx, 13, 10, 10, width-20, height-20, pattern, "#000", 1);
		ctx.save();
		ctx.translate(width/2, height/2);
		ctx.rotate(Math.PI/2);
		let font = '20pt sans-serif'
    SU.text(ctx, S$.table_card_name, 3, -width/6+3, font, '#000', 'center');
    SU.text(ctx, S$.table_card_name, 0, -width/6, font, '#FFF', 'center');
		ctx.rotate(Math.PI);
    SU.text(ctx, S$.table_card_name, 3, -width/6+3, font, '#000', 'center');
    SU.text(ctx, S$.table_card_name, 0, -width/6, font, '#FFF', 'center');
		ctx.restore();
    SM.cardback = img;

    // Smaller cards for historical plays.
    SM.cards_small = [];
    for (let i = 0; i < SF.NUM_CARDS; i++) {
      let img = document.createElement('canvas');
      img.width = width;
      img.height = height;
      let ctx = img.getContext('2d');
      SU.rectCorner(ctx, 25, 1, 1, width - 2, height - 2, '#FFF', '#444', 10);

      if (i === SF.DOG) {
        this.drawSmallCard(width, height, ctx, SF.IMAGE_DOG, '#888');
      } else if (i == SF.ONE) {
        this.drawSmallCard(width, height, ctx, SF.IMAGE_ONE, '#444');
      } else if (i == SF.DRAGON) {
        this.drawSmallCard(width, height, ctx, SF.IMAGE_DRAGON, '#888');
      } else if (i == SF.PHOENIX) {
        this.drawSmallCard(width, height, ctx, SF.IMAGE_PHOENIX, '#888');
      } else {
        let card_suit = cardSuit(i);
        let card_str = cardStr(i);
        let card_color = suitColor(card_suit);
        this.drawSmallCard(width, height, ctx, card_str, card_color);
      }
      SM.cards_small.push(img);
    }
  },

	RotateOnCenter: function(x, y, radians) {
		// https://en.wikipedia.org/wiki/Rotation_of_axes.
		let cos = Math.cos(radians);
		let sin = Math.sin(radians);
		return {x: cos*x + sin*y, y: cos*y - sin*x};
	},
	
	// Returns a shallow copy of the map with keys sorted.
	OrderKeys: function(data) {
    let ordered = {};
    Object.keys(data).sort().forEach(function(key) {
      ordered[key] = data[key];
    });
		return ordered;
	},
	
  // Looks up a small card image.
  // Has handling for a casted phoenix.
  SmallCardImage(card) {
    if (card >= SF.PHOENIX_RANGE) {
      card = SF.PHOENIX;
    }
    return SM.cards_small[card];
  }	

};
})();

var SU = Gichu.Utils;
