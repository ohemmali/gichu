/*
 * Card icon and related details.
 */
(function() {

const HEIGHT = SF.HEIGHT * 0.27;
const WIDTH = Math.floor(HEIGHT / SF.CARD_SIZE_RATIO);
const HHEIGHT = 2 * HEIGHT;  // Highlighting.
const HWIDTH = 2 * WIDTH;
const PIN_HEIGHT = 60;
const hide_ai_cards = false;

let highlight_image = null;
const PIN_IMG_SIZE = 50;
let pin_image = null;

Gichu.IconCard = class {
  tier = null;
  context = null;
  card_num = null;
  image = null;
  pinned = false;
  trading = false;
  x = null;
  y = null;
  oldx = null;
  oldy = null;
	blank_slot = null;  // -1 to +1.
  constructor(tier, context, card_num, blank_slot) {
    this.tier = tier;
    this.context = context;
    this.card_num = card_num;
    if (card_num == SF.BLANK) {
      this.image = SM.blankcard;
			this.blank_slot = blank_slot;
    } else {
      this.image = SM.cards[card_num];
    }

    if (!highlight_image) {
      highlight_image = document.createElement('canvas');
      highlight_image.width = HWIDTH;
      highlight_image.height = HHEIGHT;
      let ctx = highlight_image.getContext('2d');
      //let color_stops = [0, 'rgba(0,0,0,0.75)', 1, 'rgba(0,0,0,0)'];
      //let color_stops = [0, 'rgba(255,255,255,0.75)', 1, 'rgba(255,255,255,0)'];
      //SU.circleRad(ctx, HWIDTH / 2, HHEIGHT / 2, HWIDTH / 2, color_stops);
	    SU.rectCorner(
	        ctx, 18, HWIDTH/2-WIDTH/2-10, HHEIGHT/2-HEIGHT/2-10, WIDTH+20, HEIGHT+20, 'rgba(200,200,200,0.35)',
	        /*'rgb(0,0,0)', 2*/);

      pin_image = document.createElement('canvas');
      pin_image.width = PIN_IMG_SIZE;
      pin_image.height = PIN_IMG_SIZE;
      ctx = pin_image.getContext('2d');
      ctx.save();
      ctx.scale(-1, 1);
      SU.text(
          ctx, '📌', -PIN_IMG_SIZE / 2, 40, '25pt sans-serif', '#888', 'center');
      ctx.restore();
    }
  }

  SetPosition(my_index, total_cards) {
    let x = SF.HALF_WIDTH + (my_index - (total_cards - 1) / 2) * 50;
//    this.y = SF.HEIGHT * 0.73;
    let y = SF.HEIGHT * 0.84;
    if (this.pinned) {
      y -= PIN_HEIGHT;
    }
		this.SetXY(x, y);
  }

  SetXY(x, y) {
		if (this.trading) {
			this.oldx = x;
			this.oldy = y;
			return;
		}
    this.x = x;
    this.y = y;
  }

  // Returns true if the {x, y} is within this icon.
  InBounds(x, y) {
    return Math.abs(x - this.x) < WIDTH / 2 &&
        Math.abs(y - this.y) < HEIGHT / 2;
    // This version also allows the space over the card, which is troublesome
    // when pinning.
    // return Math.abs(x-this.x) < WIDTH/2 && (this.y-y < HEIGHT/2 + PIN_HEIGHT
    // && this.y-y > -HEIGHT/2);// Math.abs(y-this.y) < HEIGHT/2;
  }

  mouseIsOver() {
    return this.InBounds(SG.mx, SG.my);
  }

  update(selected) {
		let table = S$.player_tables[this.tier.player_name];
    if (this.card_num === SF.BLANK) {
      if (!S$.picked_up[table]) {
        return;
      }
    }

    let y = this.y;
    if (selected && !this.pinned && !this.trading) y -= PIN_HEIGHT;
    if (selected) {
      this.context.drawImage(
          highlight_image, this.x - HWIDTH / 2, y - HHEIGHT / 2);
    }
		let hide_cards = this.tier.ai && !this.tier.ai.is_debug_bot;
		let image = hide_cards ? SM.botcard : this.image;
    this.context.drawImage(
        image, this.x - WIDTH / 2, y - HEIGHT / 2, WIDTH, HEIGHT);
    if (this.pinned) {
      this.context.drawImage(
          pin_image, this.x - PIN_IMG_SIZE / 2 - 10, y - 30 - HEIGHT / 2);
    }
    if (this.card_num === SF.BLANK) {
			let symbol = this.blank_slot === -1 ? SF.SYMBOL_ARROW_LEFT : this.blank_slot === 1 ? SF.SYMBOL_ARROW_RIGHT : SF.SYMBOL_ARROW_UP;
			let hint = this.blank_slot === -1 ? '(even)' : this.blank_slot === 1 ? '(odd)' : '(partner)';
      SU.text(this.context, symbol, this.x, this.y+18, '50pt sans-serif', '#444', 'center');
      SU.text(this.context, hint, this.x, this.y+58, '20pt sans-serif', '#444', 'center');
    }		

    // Check if the card is playable.
    if (this.tier.legal_play_cards &&
        !this.tier.legal_play_cards.has(this.card_num) &&
        this.card_num !== SF.BLANK &&
		    !hide_cards) {
			let image = S$.active_table === table ? SM.disabledcard : SM.partdisabledcard;
      this.context.drawImage(
          image, this.x - WIDTH / 2, y - HEIGHT / 2, WIDTH, HEIGHT);
    }
  }

  // Card is clicked.
  DoClick() {
    if (this.trading) {
      if (S$.ready_trades[S$.player_tables[this.tier.player_name]]) {
        SU.message('Unlock first');
        return;
      }

      this.x = this.oldx;
      this.y = this.oldy;
      this.trading = false;

      // Swap in a card if selected.
      for (let icon of this.tier.trade_icons) {
        icon.TryTradeClick(/*skip_warn=*/ true);
      }
      return;
    }
		this.tier.renderer.ClearAlertTrigger();

    this.pinned = !this.pinned;
    if (this.pinned) {
      this.y -= PIN_HEIGHT;
    } else {
      this.y += PIN_HEIGHT;
    }
  }

  TryTradeClick(skip_warn) {
    if (this.card_num !== SF.BLANK || S$.game_stage !== SF.GAME_STAGE_TRADE) {
      return;
    }
    if (!this.mouseIsOver()) {
      return;
    }
    if (!S$.picked_up[S$.player_tables[this.tier.player_name]]) {
      SU.message('Pick up first');
      return;
    }
    if (S$.ready_trades[S$.player_tables[this.tier.player_name]]) {
      SU.message('Unlock first');
      return;
    }
    let pinned = [];
    for (let icon of this.tier.card_icons) {
      if (icon.pinned) {
        pinned.push(icon);
      }
    }
    if (pinned.length != 1) {
      if (!skip_warn) {
        SU.message('Select only one card');
      }
      return;
    }
    let icon = pinned[0];
    icon.pinned = false;
    icon.oldx = icon.x;
    icon.oldy = icon.y + PIN_HEIGHT;
    icon.SetXY(this.x, this.y);
    icon.trading = true;
  }
};
})();
