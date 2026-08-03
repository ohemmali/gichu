/*
 * Player icon and related details.
 */
(function() {

let highlight_image = null;
let TURN_SIZE = 200;
let turn_image = null;
//let trick_owner_image = null;
//let bomb_owner_image = null;
let num_spectators_printed = 0;

const WIDTH = 80;
const HEIGHT = 80;
const IMAGE_BUFFER = 200;
const HWIDTH = WIDTH + 170;  // Highlight width and height.
const HHEIGHT = HEIGHT + 170;

// Note player name may be empty.
Gichu.IconPlayer = class {
  tier = null;
  context = null;
  player_name = null;
  empty_table_num =
      null;  // This isn't a player. It's a placeholder of an empty table.
  image = null;
  x = null;
  y = null;
	rotation = null;
  constructor(tier, context, player_name, empty_table_num) {
    this.tier = tier;
    this.context = context;
    this.player_name = player_name;
    this.empty_table_num = empty_table_num;
    this.SetCoords(0);
    this.DrawImage();
  }
  // Returns a table number relative to the player's seat.
  rotateTable(table_num) {
    if (table_num < 0 || table_num === undefined) {
      return table_num;
    }
    let table = S$.player_tables[this.tier.player_name];
    if (table < 0 || table === undefined) {
      return table_num;
    }
    return (table_num - table + 4) % 4;  // Negative mod workaround.
  }
  SetCoords(/*optional*/print_count) {
    let table = -1;
    if (this.empty_table_num !== undefined) {
      table = this.rotateTable(this.empty_table_num);
    } else {
      table = this.rotateTable(S$.player_tables[this.player_name]);
    }
    // Centered {x, y}.
    this.x = 0;
    this.y = 0;
    const xbuffer = 2;
    const ybuffer = 2;
		this.rotation = 0;
		if (print_count === 0 || !print_count) {
			num_spectators_printed = 0;
		}		
		
		let queue = S$.player_queue[this.player_name];
		if (queue >= 0) table = this.rotateTable(queue);
		
    switch (table) {
      // Clockwise starting bottom for now.
      case 0:
//        this.x = xbuffer + WIDTH / 2;//SF.HALF_WIDTH;
				this.x = SF.HALF_WIDTH;
//        this.y = SF.HEIGHT - ybuffer - HEIGHT / 2;
				if (this.empty_table_num === undefined) {
	        this.y = SF.HEIGHT - ybuffer - HEIGHT / 2-10;
				} else {
					this.y = SF.HEIGHT - ybuffer -60;
				}
				this.rotation = Math.PI;
        break;
      case 1:
        this.x = WIDTH / 2 + xbuffer+20;
        this.y = SF.HEIGHT*0.4;
				if (this.empty_table_num === undefined) {
					this.rotation = Math.PI*3/2;
					this.x = HEIGHT/2 + xbuffer+8;
				}
        break;
      case 2:
        this.x = SF.HALF_WIDTH;
        this.y = ybuffer + HEIGHT / 2+5;
        break;
      case 3:
        this.x = SF.WIDTH - WIDTH / 2 - xbuffer-20;
        this.y = SF.HEIGHT*0.4;
				if (this.empty_table_num === undefined) {
					this.rotation = Math.PI/2;
					this.x = SF.WIDTH-HEIGHT/2 - xbuffer-8;
				}
        break;
      default:  // Spectator.
				if (this.empty_table_num !== undefined) { // Chair
	        this.x = xbuffer + WIDTH / 2;
	        this.y = ybuffer + HEIGHT / 2;
				} else {
	        this.x = xbuffer + WIDTH / 2 + num_spectators_printed%2*WIDTH*1.1 + 100;
	        this.y = ybuffer + HEIGHT / 2 + Math.floor(num_spectators_printed/2)*WIDTH*1.1+8;
					num_spectators_printed++;
				}
				
				/*
        this.x = xbuffer + WIDTH / 2 + num_spectators_printed*0;
        this.y = ybuffer + HEIGHT / 2 + num_spectators_printed*45;
				num_spectators_printed++;
			*/
        break;
    }
		
		if (queue >= 0) {
			let distance = WIDTH+10;
			let xy = SU.RotateOnCenter(distance, 0, -table/4*PIx2);
			this.x += xy.x;
			this.y += xy.y;
		}
  }
  DrawImage() {
    this.image = document.createElement('canvas');
    this.image.width = WIDTH+IMAGE_BUFFER*2;
    this.image.height = HEIGHT+IMAGE_BUFFER*2;
    let ctx = this.image.getContext('2d');
		ctx.translate(IMAGE_BUFFER, IMAGE_BUFFER);
		
    Math.seedrandom(this.player_name)
    let r = Math.floor(Math.random() * 90);
    let g = Math.floor(Math.random() * 90);
    let b = Math.floor(Math.random() * 90);
		let rgb = 'rgb(' + r + ',' + g + ',' + b + ')';
		let rgblight = 'rgb(' + (r+128) + ',' + (g+128) + ',' + (b+128) + ')';

    if (this.empty_table_num !== undefined) {  // Draw chair.
			let size = 100;
	    this.image.height = size;
			ctx.drawImage(SF.IMAGE_CHAIR, 0, 0, SF.IMAGE_CHAIR.width, SF.IMAGE_CHAIR.height, WIDTH/2-size/2, 0, size, size);
      let table_name =
          String.fromCharCode('A'.charCodeAt() + this.empty_table_num);
			if (this.empty_table_num === -1) {
				table_name = "";
			}
			let color = "#A44";
			if (this.empty_table_num === 1) color = "#4A4";
			else if (this.empty_table_num === 2) color = "#44A";
			else if (this.empty_table_num === 3) color = "#299";
      SU.text(
          ctx, table_name, WIDTH / 2 + 5, 42, 'bold 40pt ' + SF.FONT, color,
          'center');
    } else {
			let player_image = null;
			let icon_image = this.GetIconImage();
			if (icon_image) {
				// Pull in an image.
				ctx.save();		
				ctx.translate(WIDTH/2, HEIGHT/2);
	      SU.circle(ctx, 0, 0, WIDTH/2, rgb);
				ctx.globalCompositeOperation="source-atop";
				
				// Center the image if it's not perfectly square, rather than skewing it.
				let offx = 0;
				let offy = 0;
				let size = 0;
				if (icon_image.width > icon_image.height) {
					size = icon_image.height;
					offx = (icon_image.width-icon_image.height)/2;
				} else {
					size = icon_image.width;
					offy = (icon_image.height-icon_image.width)/2;
				}
				ctx.drawImage(icon_image, offx, offy, size, size, -WIDTH/2, -HEIGHT/2, WIDTH, HEIGHT);

	      SU.circle(ctx, 0, 0, WIDTH/2, undefined, rgb, 2);
				ctx.restore();
				// Give the name a box so it's always visible.
			} else {
				ctx.save();		
				ctx.translate(WIDTH/2, HEIGHT/2);
	      let pattern = SU.BuildGraphicStamp(
	          Math.random(), Math.random() * 128+128, Math.random() * 128+128,
	          Math.random() * 128+128, Math.random()*2+0.1);
				ctx.rotate(Math.random() * PIx2);
	      SU.circle(ctx, 0, 0, WIDTH/2, rgblight);
	      SU.circle(ctx, 0, 0, WIDTH/2, pattern);
	      SU.circle(ctx, 0, 0, WIDTH/2, undefined, rgb, 2);
				ctx.restore();
				let draw_name = this.player_name.substring(0, 2);
				if (this.player_name.startsWith(SF.SYMBOL_BOT)) {
					draw_name = SF.SYMBOL_BOT;
				}
	      SU.text(
					ctx, draw_name, WIDTH / 2, HEIGHT*0.67, '30pt sans-serif', rgb, 'center');				
			}
			
			// Start under for measure, then do over.
			let draw_name = this.player_name.startsWith(SF.SYMBOL_BOT) ? this.player_name.substring(2) : this.player_name;
      SU.text(ctx, draw_name, WIDTH / 2, 10, SF.FONT_S, rgblight, 'center');				
      let name_width = ctx.measureText(draw_name).width + 10;
      SU.rectCorner(
				ctx, 4, WIDTH/2-name_width/2, -3, name_width, 18, rgb, rgb, 1);
      SU.text(ctx, draw_name, WIDTH / 2, 10, SF.FONT_S, rgblight, 'center');				
    }
    if (!highlight_image) {
      highlight_image = document.createElement('canvas');
      highlight_image.width = HWIDTH;
      highlight_image.height = HHEIGHT;
      let ctx = highlight_image.getContext('2d');
      let color_stops = [0, 'rgba(255,255,255,0.5)', 1, 'rgba(255,255,255,0)'];
      ctx.save();
      const yscale = 0.5;
      ctx.scale(1, yscale);
      SU.circleRad(
          ctx, HWIDTH / 2, (HHEIGHT / 2) / yscale, HWIDTH / 2, color_stops);
      ctx.restore();
    }

    // Ready symbol.
    // let table_num = this.empty_table_num === undefined ?
    // S$.player_tables[this.player_name] : this.empty_table_num;
    let table_num = S$.player_tables[this.player_name];
		/*
    if (table_num >= 0 && S$.ready_tables[table_num]) {
      SU.text(
          ctx, SF.SYMBOL_PLAY, WIDTH / 2, 54, '43pt sans-serif', '#FFF',
          'center');
    }
		*/

    // Number of cards.
    if (table_num >= 0 &&
        (S$.game_stage === SF.GAME_STAGE_TRADE ||
         S$.game_stage === SF.GAME_STAGE_PLAY)) {
      let num_cards = S$.cards[table_num].length;
			if (num_cards > 0) {
	      if (S$.game_stage === SF.GAME_STAGE_TRADE && !S$.picked_up[table_num]) {
	        num_cards = 8;
	      }
				const height = 22;
				const width = 28;
	      SU.rectCorner(
					ctx, 4, WIDTH/2-width/2, HEIGHT*0.85, width, height, rgb, rgb, 1);
	      SU.text(
					ctx, num_cards, WIDTH/2-1, HEIGHT*1.08, '15pt sans-serif', rgblight, 'center');
			}
    }

		/* removed
    if (table_num >= 0 && S$.game_stage === SF.GAME_STAGE_TRADE) {
      if (S$.ready_trades[table_num]) {
        // Locked in trade.
        SU.text(
            ctx, SF.SYMBOL_LOCK, WIDTH * 0.80, 50, '30pt sans-serif', '#FFF',
            'center');
      } else if (!S$.picked_up[table_num]) {
				
        SU.text(
            ctx, SF.SYMBOL_PICKUP, WIDTH * 0.80, 50, '30pt sans-serif', '#FFF',
            'center');
				
      }
    }
		*/
		
		/*
		// Dragon symbol
		if (table_num >= 0 && S$.dragon_owner === table_num) {
			ctx.drawImage(SF.IMAGE_DRAGON, 0, 0, SF.IMAGE_DRAGON.width, SF.IMAGE_DRAGON.height, WIDTH * 0.80-25, 5, 50, 50);
		}	
		*/	

    // Tichu symbols.
    if (table_num >= 0 && S$.tichu) {
			let symbol_x = 0.5;
			let symbol_y = 50;
      if (S$.tichu[table_num]) {
	      let color_stops = [0, 'rgba(255,255,255,0.7)', 1, 'rgba(255,255,255,0)'];
	      SU.circleRad(ctx, WIDTH * symbol_x, HEIGHT/2-1, HEIGHT/2, color_stops);
        SU.text(
            ctx, SF.SYMBOL_TICHU, WIDTH * symbol_x, symbol_y, '27pt sans-serif', rgb,
            'center');
      }
      if (S$.grand_tichu[table_num]) {
	      let color_stops = [0, 'rgba(255,255,255,0.7)', 1, 'rgba(255,255,255,0)'];
	      SU.circleRad(ctx, WIDTH * symbol_x, HEIGHT/2-1, HEIGHT/2, color_stops);
        SU.text(
            ctx, SF.SYMBOL_GRAND, WIDTH * symbol_x, symbol_y, '23pt sans-serif', rgb,
            'center');
      }
			// Broken or made tichu symbols.
			if (S$.first_out !== null && (S$.tichu[table_num] || S$.grand_tichu[table_num])) {
				let symbol = S$.first_out === table_num ? SF.SYMBOL_CHECK : SF.SYMBOL_X;
				let color = S$.first_out === table_num ? "#FFF" : "#000";
				let x = WIDTH * 0.5;// : WIDTH * 0.5;
        SU.text(ctx, symbol, x, symbol_y+5, '40pt sans-serif', color, 'center');
			}
    }
    if (turn_image === null) {
      turn_image = document.createElement('canvas');
      turn_image.width = TURN_SIZE;
      turn_image.height = TURN_SIZE;
      let ctx = turn_image.getContext('2d');
      ctx.save();
      ctx.globalAlpha = 0.5;
			let x = TURN_SIZE / 2;
			let y = TURN_SIZE*0.5;
			for (let i = -1; i <= 1; i++) {
				let xoff = i*60;
				let color = i === -1 ? "#F88" : i === 0 ? "#8F8" : "#88F"
//				let color = "#AAA";
				SU.text(ctx, SF.SYMBOL_PLAY, x+2+xoff, y+6, '50pt sans-serif', color, 'center');
				SU.text(ctx, SF.SYMBOL_PLAY, x-1+xoff, y-4, '30pt sans-serif', '#444', 'center');
			}
      ctx.restore();
    }
		/*
    if (trick_owner_image === null) {
      trick_owner_image = document.createElement('canvas');
      trick_owner_image.width = TURN_SIZE;
      trick_owner_image.height = TURN_SIZE;
      let ctx = trick_owner_image.getContext('2d');
      ctx.save();
      ctx.globalAlpha = 0.5;
      SU.text(
          ctx, SF.SYMBOL_TRICK_OWNER, TURN_SIZE / 2, TURN_SIZE * 0.72,
          '100pt sans-serif', '#FFF', 'center');
      ctx.restore();
    }
		*/
		/*
    if (bomb_owner_image === null) {
      bomb_owner_image = document.createElement('canvas');
      bomb_owner_image.width = TURN_SIZE;
      bomb_owner_image.height = TURN_SIZE;
      let ctx = bomb_owner_image.getContext('2d');
      ctx.save();
      ctx.globalAlpha = 0.8;
      SU.text(
          ctx, SF.SYMBOL_BOMB, TURN_SIZE / 2, TURN_SIZE * 0.72,
          '60pt sans-serif', '#FFF', 'center');
      ctx.restore();
    }
		*/
		
		// Indicate if waiting in line.
		if (S$.player_queue[this.player_name] >= 0) {
      let color_stops = [0, 'rgba(255,255,255,0.5)', 1, 'rgba(255,255,255,0)'];
      SU.circleRad(
          ctx, WIDTH / 2, HEIGHT/2, WIDTH / 2, color_stops);
      SU.text(
				ctx, SF.SYMBOL_CLOCK, WIDTH / 2, HEIGHT*0.67, '30pt sans-serif', rgb, 'center');				
		}
		
		ctx.restore();
  }

  // Returns true if this is an empty table but there's a player here.
  NeedEmptyTable() {
		if (this.empty_table_num !== undefined && this.empty_table_num === -1) {
			return false;
		}
    return this.empty_table_num !== undefined &&
        S$.table_players[this.empty_table_num];
  }

  // Returns true if the {x, y} is within this icon.
  InBounds(x, y) {
//		let height = this.empty_table_num !== undefined ? HEIGHT*5 : HEIGHT*2;
		let height = this.empty_table_num !== undefined ? HEIGHT*2 : HEIGHT;
				
    return Math.abs(x - this.x) < WIDTH / 2 &&
        Math.abs(y - this.y) < height / 2;
  }

  update(/*optionals*/x_override, y_override, context_override) {
    if (this.NeedEmptyTable()) {
      return false;
    }
		let x = x_override === undefined ? this.x : x_override;
		let y = y_override === undefined ? this.y : y_override;
		let context = context_override === undefined ? this.context : context_override;
		
    if (this.InBounds(SG.mx, SG.my) &&
        this.player_name !== this.tier.player_name) {
      context.drawImage(
          highlight_image, x - HWIDTH / 2, y - HHEIGHT / 2);
    }
		
		context.save();
		context.translate(x, y);
		let offset = this.empty_table_num === undefined ? -IMAGE_BUFFER : 0;  // Not sure why chairs are drawing differently.
    context.drawImage(this.image, -WIDTH / 2+offset, -HEIGHT / 2+offset);
		/*
    // Trick owner indicator.
    if (S$.trick && S$.trick.length > 0) {
      if (CardLogic.LastPlay(S$.trick).table ===
          S$.player_tables[this.player_name]) {
        context.drawImage(
            trick_owner_image, x - TURN_SIZE / 2, y - TURN_SIZE / 2);
      }
    }
		*/
    // Turn indicator.
		if (!context_override) {
			context.rotate(this.rotation);		
		}		
    if (S$.active_table >= 0 &&
        S$.active_table === S$.player_tables[this.player_name] && !context_override) {
//      if (S$.bomb_lock) {
//        context.drawImage(
//            bomb_owner_image, x - TURN_SIZE / 2,
//            y - TURN_SIZE / 2 - 10);
//      } else {
        context.drawImage(
            turn_image, 0 - TURN_SIZE / 2, 0 - TURN_SIZE / 2 + 21);
//      }
    }
		context.restore();
		if (this.tier.IsActivePlayer() && !context_override) {
			// Active player image.
			//for (let x of [SF.WIDTH*0.1, SF.WIDTH*0.3, SF.WIDTH*0.7, SF.WIDTH*0.9]) {
//			let draw_points = this.tier.renderer.show_time_up ? [SF.WIDTH*0.1, SF.WIDTH*0.3, SF.WIDTH*0.7, SF.WIDTH*0.9] :
//				[SF.WIDTH*0.1, SF.WIDTH*0.9];
			context.save();
			context.scale(-1, 1);  // Point arrows left.
			for (let x of [SF.WIDTH*0.1, SF.WIDTH*0.3, SF.WIDTH*0.7, SF.WIDTH*0.9]) {
				let newx = -x - TURN_SIZE / 2
	      context.drawImage(
	          turn_image, newx, SF.HEIGHT-97);
				if (this.tier.renderer.show_time_up) {
		      context.drawImage(
		          turn_image, newx, -63);
				}
			}
			context.restore();
		}
		
		// See all.
		if (this.player_name && S$.player_tables[this.player_name] === -1 && S$.see_all[this.player_name] && !context_override) {
      context.save();
      context.globalAlpha = 0.75;
      let color_stops = [0, 'rgba(0,0,0,0.7)', 1, 'rgba(0,0,0,0)'];
      SU.circleRad(context, x, y, HEIGHT/2, color_stops);
	    context.drawImage(SM.buttSeeAll, x-SM.buttSeeAll.width/2, y-SM.buttSeeAll.height/2+3);
			context.restore();
		}
    return true;
  }

	// Handle a click on this icon. Return true if state needs to be pushed.
  TryClick(force) {
    if (this.NeedEmptyTable()) {
      return false;
    }
    if (!this.InBounds(SG.mx, SG.my) && !force) {
      return false;
    }
    if (this.player_name == this.tier.player_name) {
      // Can't click self, for now.
      return false;
    }
    if (this.empty_table_num !== undefined) {
      // Take over an empty table.
      this.tier.ResetLocalChoices();
      if (S$$.player_tables[this.tier.player_name] !== undefined) {
        delete S$$.table_players[S$$.player_tables[this.tier.player_name]];
      }
      S$$.table_players[this.empty_table_num] = this.tier.player_name;
      S$$.player_tables[this.tier.player_name] = this.empty_table_num;
      S$$.player_tables_last = SU.Clone(S$$.player_tables);
	    S$$.event_message = {sound: "SOUND_PASS", seed: new Date()};
			delete S$$.player_queue[this.tier.player_name];
			if (this.empty_table_num === -1) {
				// Going to spectate.
		    this.tier.card_icons = [];
			} else {
	      //S$$.ready_tables = [false, false, false, false];
//				delete S$$.see_all[this.tier.player_name];
				this.tier.renderer.table3d.DisableSpectateView();
			}
      return true;
    }		
		// Load options for interacting with a player.
		SU.PushTier(new Gichu.PlayerInteractWindow(this.tier, this));

    return false;
  }

  CheckPlayerStateChange(old_state) {
    let new_table = S$.player_tables[this.player_name];
    let old_table = old_state.player_tables[this.player_name];
    if (new_table !== old_table || S$.player_queue[this.player_name] !== old_state.player_queue[this.player_name]) {
      this.tier.SetAllCoords();
      // this.DrawImage();
    }
    // Just redraw players on every state change. This costs a bit of
    // performance, but happens infrequently enough to not really be a problem.
    // And it easier than trying to correctly track all the changes.
    this.DrawImage();
    /*
    if (S$.ready_tables[new_table] != old_state.ready_tables[old_table]) {
            this.DrawImage();
    } else if (new_table >= 0 && S$.cards && (!old_state.cards ||
    S$.cards[new_table].length != old_state.cards[new_table].length)) {
            // Card number changed.
            this.DrawImage();
    } else if (new_table >= 0 && S$.ready_trades[new_table] !==
    old_state.ready_trades[new_table]) {
            // Locked trades changed.
            this.DrawImage();
    } else if (new_table >= 0 && S$.picked_up[new_table] !==
    old_state.picked_up[new_table]) {
            // Picked up changed.
            this.DrawImage();
    } else if (new_table >= 0 && S$.grand_tichu[new_table] !==
    old_state.grand_tichu[new_table]) { this.DrawImage(); } else if (new_table
    >= 0 && S$.tichu[new_table] !== old_state.tichu[new_table]) {
            this.DrawImage();
    }
    */
  }
	
	GetTurnImage() {
		return turn_image;
	}
	
	// Returns the loaded iamge for the player, or null.
	GetIconImage() {
		let url = S$.player_icons[this.player_name];
		if (!url) {
			return null;
		}
		let image = SM.loaded_icons[url];
		if (!image) {
			return null;
		}
		return image;
	}
	
	static LoadIconImages(tier, old_state, new_state) {
		for (let player_name in new_state.player_icons) {
			let url = new_state.player_icons[player_name];
			if (url && !SM.known_icons[url]) {
				SM.known_icons[url] = true;
				let image = new Image();
				image.onload = function() {
					SM.loaded_icons[url] = image;
			    for (let player in tier.player_icons) {
						tier.player_icons[player].DrawImage();
			    }
					tier.renderer.FullRedraw();
				};
				image.src = url;				
			}
		}
	}
	
	static QueueOnTable(target_table, tier) {
		S$$.player_queue[tier.player_name] = target_table;
		S$$.player_tables_last = SU.Clone(S$$.player_tables);
		delete S$$.table_players[S$.player_tables[tier.player_name]]
		S$$.player_tables[tier.player_name] = -1;
    tier.PushState();
	}
	
	static SwapSeats(player1, player2) {
		S$$.player_tables[player1] = S$.player_tables[player2];
				S$$.player_tables[player2] = S$.player_tables[player1];
		S$$.player_tables_last = SU.Clone(S$$.player_tables);
		S$$.table_players[S$$.player_tables[player1]] = player1;
		S$$.table_players[S$$.player_tables[player2]] = player2;
//		delete S$$.see_all[player1];
//		delete S$$.see_all[player2];
		if (S$.player_queue[player2] >= 0) {
			S$$.player_queue[player1] = S$.player_queue[player2];
		} else {
			delete S$$.player_queue[player1];
		}
		if (S$.player_queue[player1] >= 0) {
			S$$.player_queue[player2] = S$.player_queue[player1];
		} else {
			delete S$$.player_queue[player2];
		}
	}
	
	// Hand or game ended. Swap in the queued-up players.
	static SwapInPlayers() {
		// Swap each queued player with the table player, then
		// move the queued players to the other side of the table.
		for (let queued_name in S$.player_queue) {
			let table = S$.player_queue[queued_name];
			let other_name = S$.table_players[table];
			if (other_name) {
				Gichu.IconPlayer.SwapSeats(queued_name, other_name);
			}
		}
		for (let queued_name in S$$.player_queue) {
			S$$.player_queue[queued_name] = plus2(S$$.player_queue[queued_name]);
		}
	}
	
};


// Dialog for creating a bot.
Gichu.PlayerInteractWindow = class {
	context = null;
  teir = null;
	player_icon = null;
	target_name = null;
  constructor(table_tier, player_icon) {
    this.context = SC.layer2;
    this.tier = table_tier;
		this.player_icon = player_icon;
		this.target_name = this.player_icon.player_name;
  }
  activate() {
    SG.activeTier = this;
    this.render();
  }
  render() {
    SU.displayBorder('Actions for '+this.target_name, this.context, '🥾');
    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 150, 80, buttx, this.teardown.bind(this));

		SU.wrapText(this.context, "Action options for interacting with "+this.target_name+".", 100, 100, 600, 20, SF.FONT_L, '#AAA', 'left')
		
		let i_spectate = !(S$$.player_tables[this.tier.player_name] >= 0) && !S$.player_queue[this.tier.player_name];
		let they_spectate = !(S$$.player_tables[this.target_name] >= 0) && !S$.player_queue[this.target_name];
				
		let y = 200;
		if (!they_spectate && this.CanQueueTarget()) {
	    SB.add(100, y, SB.imgText("Queue Behind", 20, 230), this.QueueOnTeamTargeted.bind(this));		
			SU.text(this.context, SF.SYMBOL_CLOCK+" Join "+this.target_name+"'s team and rotate in for "+this.target_name+" after this hand is done.", 360, y+22, 20, SF.FONT_L, '#AAA', 'left')
		}
		y += 50;
		if (!they_spectate && this.CanQueueTeam()) {
	    SB.add(100, y, SB.imgText("Queue Team", 20, 230), this.QueueOnTeamRandom.bind(this));		
			SU.text(this.context, SF.SYMBOL_CLOCK+" Join "+this.target_name+"'s team and queue behind one of the two players, randomly chosen.", 360, y+22, 20, SF.FONT_L, '#AAA', 'left')
		}
		y += 100;
		if (!i_spectate || !they_spectate) {
	    SB.add(100, y, SB.imgText("Swap seats", 20, 230), this.SwapSeatsCommit.bind(this));		
			SU.text(this.context, "Take "+this.target_name+"'s seat and they take yours. WARNING: there is no confirmation on their end.", 360, y+22, 20, SF.FONT_L, '#AAA', 'left')
		}
		y += 50;
		if (!they_spectate) {
	    SB.add(100, y, SB.imgText("Kick to Spectator", 20, 230), this.KickToSpectate.bind(this));		
			SU.text(this.context, "Send "+this.target_name+" to the spectator chair. WARNING: there is no confirmation on their end.", 360, y+22, 20, SF.FONT_L, '#AAA', 'left');
		}
		y += 50;
    SB.add(100, y, SB.imgText("Kick from Room", 20, 230), this.KickFromRoom.bind(this));				
		SU.text(this.context, "Remove "+this.target_name+" from the room entirely. WARNING: there is no confirmation on their end.", 360, y+22, 20, SF.FONT_L, '#AAA', 'left')				
  }
	
	CanQueueTarget() {
		let target_table = S$.player_tables[this.target_name];
		if (!(target_table >= 0)) {
			return false;
		}
		for (let obj in S$.player_queue) {
			if (S$.player_queue[obj] === target_table) {
				// Already has a player queued.
				return false;
			}
		}
		return true;
	}

	CanQueueTargetTeammate() {
		let target_table = S$.player_tables[this.target_name];
		if (!(target_table >= 0)) {
			return false;
		}
		target_table = plus2(target_table);
		for (let obj in S$.player_queue) {
			if (S$.player_queue[obj] === target_table) {
				// Already has a player queued.
				return false;
			}
		}
		return true;
	}
	
	CanQueueTeam() {
		return this.CanQueueTarget() || this.CanQueueTargetTeammate();
	}
	
	QueueOnTeamTargeted() {
		let target_table = S$.player_tables[this.target_name];
		if (!(target_table >= 0)) {
			return;
		}
		Gichu.IconPlayer.QueueOnTable(target_table, this.tier);
		this.teardown();
	}
	
	QueueOnTeamRandom() {
		let options = [];
		let target_table = S$.player_tables[this.target_name];
		if (!(target_table >= 0)) {
			return;
		}
		if (this.CanQueueTarget()) {
			options.push(target_table);
		}
		if (this.CanQueueTargetTeammate()) {
			options.push(plus2(target_table));
		}
		if (options.length === 1) {
			Gichu.IconPlayer.QueueOnTable(options[0], this.tier);
		} else {
			Math.seedrandom(new Date());
			let chosen_table = options[Math.floor(Math.random()*2)];
	    S$$.event_message = {small: SF.SYMBOL_CLOCK+" Team "+this.tier.player_name};
			Gichu.IconPlayer.QueueOnTable(chosen_table, this.tier);
		}
		this.teardown();
	}
	
	SwapSeatsCommit() {
    this.tier.ResetLocalChoices();
		Gichu.IconPlayer.SwapSeats(this.tier.player_name, this.target_name);
		S$$.event_message = {sound: "SOUND_PASS", seed: new Date()};
    this.tier.PushState();
		this.tier.renderer.table3d.DisableSpectateView();
		this.teardown();
	}
	
	KickToSpectate() {
    this.tier.ResetLocalChoices();
    if (S$$.player_tables[this.target_name] !== undefined) {
      delete S$$.table_players[S$$.player_tables[this.target_name]];
    }
    S$$.table_players[-1] = this.target_name;
    S$$.player_tables[this.target_name] = -1;
		S$$.player_tables_last = SU.Clone(S$$.player_tables);
		delete S$$.player_queue[this.target_name];
    S$$.event_message = {sound: "SOUND_PASS", seed: new Date()};
    this.tier.card_icons = [];
    this.tier.PushState();
		this.teardown();
	}
	
	KickFromRoom() {
		this.tier.socket.emit('forcedisconnect', this.target_name);
		this.teardown();
	}
	
  handleUpdate(deltaTime, movex, movey) {
    // no-op
  }
  handleKey(key) {
    switch (key) {
      case Gichu.Key.ESC:
      case Gichu.Key.X:
      case Gichu.Key.O:
        this.teardown();
        break;
      default:
        error('unrecognized key pressed in PlayerInteractWindow: ' + key);
    }
  }
  // Renderer teardown.
  teardown() {
    SB.clear();
    this.context.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    SU.PopTier();
  }
};


})();
