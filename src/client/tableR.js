/*
 * Main game renderer.
 *
 */
(function() {

Gichu.TableRenderer = class {
  tier = null;
  botcontext = null;
  midcontext = null;
  topcontext = null;
	table3d = null;
  first_printed_trick = false;
	time_up_timer = null;  // Get the player's attention if they take too long.
	show_time_up = false;
	show_dragon_wait = false;
  constructor(tier) {
    this.tier = tier;
    this.botcontext = tier.botcontext;
    this.midcontext = tier.midcontext;
    this.topcontext = tier.topcontext;
		if (!S$.table_name) {
			SU.text(this.botcontext, 'No table specified. Use "?table=asdf" in the URL.', SF.HALF_WIDTH, SF.HALF_HEIGHT, 'bold 20pt sans-serif', "#AAA", 'center')
			return;
		}
		this.table3d = new Gichu.TableRenderer3D(tier);
		this.table3d.Setup();
  }

  FullRedraw() {
		if (SG.activeTier !== this.tier) {
			// An overlay is active. Skip redraw. It will redraw on overlay close.
			return;
		}
		if (!S$.table_name) {
			return;
		}
    this.botcontext.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    this.topcontext.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    this.DrawBackground();
    this.AddButtons();
    this.DrawIcons();
    this.DrawTricks();
		this.DrawSeeAll();
		if (this.show_dragon_wait) {
			this.ShowDragonWait();
		}
		this.table3d.Redraw();
  }

  DrawCards() {
    if (S$.game_stage !== SF.GAME_STAGE_TRADE &&
        S$.game_stage !== SF.GAME_STAGE_PLAY) {
      return;
    }
		if (!(this.tier.GetTableNum() >= 0)) {
			this.tier.card_icons = [];
			return;
		}		
    // Blank cards for trading.
    for (let icon of this.tier.trade_icons) {
      icon.update();
    }
    // Need to walk in reverse, because the top card is last in the list.
    let selected = undefined;
    for (let i = this.tier.card_icons.length - 1; i >= 0; i--) {
      if (this.tier.card_icons[i].mouseIsOver()) {
        selected = this.tier.card_icons[i];
        break;
      }
    }
    if (this.tier.force_selected_sort !== null) {
      selected = this.tier.card_icons[this.tier.force_selected_sort];
    }
    for (let icon of this.tier.card_icons) {
      icon.update(selected === icon);
    }
  }

  DrawIcons() {
		if (!S$.table_name) {
			return;
		}
    this.midcontext.clearRect(0, 0, SF.WIDTH, SF.HEIGHT);
    this.DrawCards();
    this.DrawPlayers();
  }

  DrawPlayers() {
    for (let obj in this.tier.empty_icons) {
      this.tier.empty_icons[obj].update();
    }
    for (let obj in this.tier.player_icons) {
      this.tier.player_icons[obj].update();
    }
  }

  AddButtons() {
		let buttons_high_y = SF.HEIGHT-380;
    SB.clear();
		// Options button.
    SB.add(
        SF.WIDTH - 60, 20, SM.buttGear, this.tier.ShowOptions.bind(this.tier),
        40, 40);
    let size = 80;  // Standard button size.
		
		// Score button.
		if (S$.player_tables[this.tier.player_name] === -1 && S$.see_all[this.tier.player_name]) {
			// Print the player names, since it's not obvious while spectating.
      SU.text(
				this.topcontext, (S$.table_players[0]||"")+" "+(S$.table_players[2]||""), SF.WIDTH - 180, 15, SF.FONT_M, '#AAA', 'right');
	      SU.text(
					this.topcontext, (S$.table_players[1]||"")+" "+(S$.table_players[3]||""), SF.WIDTH - 160, 15, SF.FONT_M, '#AAA', 'left');
		}
    let scores = this.tier.GetScores(S$);
    SB.add(
        SF.WIDTH - 250, 20,
        SB.imgText(scores[0]+" | "+scores[1], 20, 150),
        this.tier.ShowScores.bind(this.tier));
		
		
		// Start next stage button.
    if ((S$.game_stage === SF.GAME_STAGE_GATHER ||
         S$.game_stage === SF.GAME_STAGE_END_GAME ||
		     S$.game_stage === SF.GAME_STAGE_END_HAND) &&
        this.tier.GetTableNum() >= 0) {
      if (S$.ready_tables[this.tier.GetTableNum()]) {
        SB.add(
            SF.HALF_WIDTH-85-size, buttons_high_y+size*0.1, SM.buttX,
            this.tier.ToggleTableReady.bind(this.tier), size*0.8, size*0.8);
      } else {
        SB.add(
            SF.HALF_WIDTH-size / 2, buttons_high_y, SM.buttPlay,
            this.tier.ToggleTableReady.bind(this.tier), size, size);
      }
    }
		
		// Magnifying glass for last hand details.
    if ((S$.game_stage === SF.GAME_STAGE_END_GAME ||
		     S$.game_stage === SF.GAME_STAGE_END_HAND) &&
        S$.trick_history.length > 0) {
	    SB.add(
	        SF.HALF_WIDTH-size/2, SF.HALF_HEIGHT+120,
	        SM.buttMagnify,
	        this.ShowHandDetails.bind(this));
    }

		// Pick up buttons.
    let table = S$.player_tables[this.tier.player_name];
    if (S$.game_stage === SF.GAME_STAGE_TRADE && table >= 0) {
      if (!S$.picked_up[table]) {
        // Pick up cards.
        SB.add(
            SF.HALF_WIDTH- size / 2, buttons_high_y, SM.buttPickup,
            this.tier.PickUpCards.bind(this.tier), size, size);
      } else {
        // Lock-in trades button. Or cancel.
        const button =
            S$.ready_trades[S$.player_tables[this.tier.player_name]] ?
            SM.buttX :
            SM.buttLock;
        //const xoff = S$.ready_trades[S$.player_tables[this.tier.player_name]] ?
        //    -85 :
        //    5;
				const xoff = -size / 2
        // SB.add(SF.HALF_WIDTH-size/2+300, SF.HALF_HEIGHT-size/2-80, button,
        // this.tier.ToggleTradeCards.bind(this.tier), size, size);
        SB.add(
            SF.HALF_WIDTH + xoff, buttons_high_y, button,
            this.tier.ToggleTradeCards.bind(this.tier), size, size);
      }
    }

    // Clear pinned button.
    if (this.tier.card_icons && this.tier.card_icons.length > 0 && 
			this.tier.GetPinned().length > 0) {
      SB.add(
          SF.HALF_WIDTH - 455, SF.HEIGHT - 170,
          SF.IMAGE_BROOM,
          this.tier.ClearPinned.bind(this.tier), 40, 40);
    }
    // Tichu button.
    if (this.tier.CanCallTichu()) {
      SB.add(
          SF.HALF_WIDTH - 490, SF.HEIGHT - 100,
          SB.imgText(SF.SYMBOL_TICHU, 30, 80),
          this.tier.ToggleTichu.bind(this.tier));
    }
    // Grand tichu button.
    if (this.tier.CanCallGrand()) {
      SB.add(
          SF.HALF_WIDTH - 490, SF.HEIGHT - 50,
          SB.imgText(SF.SYMBOL_GRAND, 30, 80),
          this.tier.ToggleGrand.bind(this.tier));
    }

		let hide_cards = this.tier.ai && !this.tier.ai.is_debug_bot;
    if ((S$.game_stage === SF.GAME_STAGE_TRADE ||
        S$.game_stage === SF.GAME_STAGE_PLAY && table >= 0) && !hide_cards) {
			// Bombs.
			let bombs = this.tier.AvailableBombs();
			let longest_bomb = 0;
			for (let bomb of bombs) {
				if (bomb.length > longest_bomb) {
					longest_bomb = bomb.length;
				}
			}
			let bombxy = function(bomb, slots, longest_bomb) {
				let x = 0;
				let y = 0;
				if (bomb.length === 4) {
					x = 0;
					y = slots[0];
					slots[0]++;
				} else {
					x = longest_bomb - bomb.length + 1;
					y = slots[x];
					slots[x]++;
				}
				return {x: x, y: y};
			}
			let slots = new Array(14);
			slots.fill(0);
			for (let i = 0; i < bombs.length; i++) {
				// Bomb buttons are a little tricky. There can be a lot of
				// permutations, but they should be easy to find.
				// Put all the bombs length 4 in the first slot.
				// Put the longest flush bomb in the next slot.
				// Then shorter flush bombs to the right.
				// Stack more bombs going up, so they don't interfere with card
				// selection.
				let bomb = bombs[i];
				let bombcards = SU.Clone(bomb);
				let callback = function() {
				  this.tier.BombIn(bombcards)	
				}
				let tilexy = bombxy(bomb, slots, longest_bomb);
				let bomb_x = SF.HALF_WIDTH + 95 + tilexy.x * 85;
				let bomb_y = buttons_high_y - tilexy.y * 85;
				//let bomb_y = buttons_high_y;
				// Can only print 6 bombs across.
				//bomb_y += Math.floor(i/6)*(size+5);
				//let bomb_x = SF.HALF_WIDTH + 95 + (i%6)*85
        SB.add(
            bomb_x, bomb_y, SB.imgText("", 10, 10),
            callback.bind(this), size, size);
				// Note the bomb straight cards are ordered backwards.
				let text = bomb.length === 4 ? cardStr(bomb[0]) : cardStr(bomb[bomb.length-1])+"-"+cardStr(bomb[0]);
				this.topcontext.drawImage(SM.buttBomb, 0, 0, SM.buttBomb.width, SM.buttBomb.height, bomb_x, bomb_y, size, size)
	      SU.text(
					this.topcontext, text, bomb_x+40, bomb_y+55, '30pt sans-serif', '#CAF', 'center');
			}
			// Play and pass.
      if (table >= 0 && S$.active_table === table) {
        if (this.tier.CanPass() ||
            this.tier.disable_checks) {
          SB.add(
              SF.HALF_WIDTH - 85-size, buttons_high_y+size*0.1, SM.buttX,
              this.tier.Pass.bind(this.tier), size*0.8, size*0.8);
        }
        if (this.tier.CanPlayerPlay() || this.tier.disable_checks) {
          SB.add(
              SF.HALF_WIDTH - size / 2, buttons_high_y, SM.buttPlay,
              this.tier.Play.bind(this.tier), size, size);
        }
      }
    }

		if (S$.game_stage === SF.GAME_STAGE_TRADE ||
				S$.game_stage === SF.GAME_STAGE_PLAY) {
	    // Buttons to make selections for special cards.
	    if (this.tier.HasCard(SF.ONE)) {
	      let one_button;
	      if (this.tier.choice_one === null) {
	        one_button = SF.IMAGE_ONE;
	      } else if (this.tier.choice_one === SF.SYMBOL_NO_WISH) {
	        one_button = SM.buttNoWish;
	      } else {
	        one_button = SM.buttCards[this.tier.choice_one];
	      }
	      SB.add(
	          SF.HALF_WIDTH + 405, SF.HEIGHT - 90, one_button,
	          this.tier.ChoiceOne.bind(this.tier), size, size);
	    }

	    if (this.tier.HasCard(SF.PHOENIX)) {
	      let phoenix_button = this.tier.choice_phoenix === null ?
	          SF.IMAGE_PHOENIX :
	          SM.buttCards[this.tier.choice_phoenix];
	      SB.add(
	          SF.HALF_WIDTH + 405, SF.HEIGHT - 180, phoenix_button,
	          this.tier.ChoicePhoenix.bind(this.tier), size, size);
	    }
		}
		/*
    if (this.tier.HasCard(SF.DRAGON)) {
      let dragon_button = this.tier.choice_dragon === null ?
          SF.IMAGE_DRAGON :
          SB.imgText(this.tier.choice_dragon, size, size);
      SB.add(
          SF.HALF_WIDTH + 495, SF.HEIGHT - 90, dragon_button,
          this.tier.ChoiceDragon.bind(this.tier), size, size);
    }
		*/

    if (this.tier.choose_one) {
      size = 40;
      // Choose a wish.
      // Button level drawing.
			SC.layer3.drawImage(SF.IMAGE_WISH, 0, 0, SF.IMAGE_WISH.width, SF.IMAGE_WISH.height, SF.HALF_WIDTH-200, SF.HEIGHT * 0.02, 400, 400);
      for (let i = -2; i < SF.SUIT_SIZE; i++) {
        // Using '-1' here to represent 'no-wish'.
        // Using '-2' here to remove the selection.
        let callback = function() {
          let value = i == -2 ? null : i == -1 ? SF.SYMBOL_NO_WISH : i;
          this.tier.ChooseOne(value);
        };
        let x =
            SF.WIDTH * 0.5 + (i - (SF.SUIT_SIZE - 2) / 2) * (size * 1.4 + 5);
        let image = i == -2 ? SF.IMAGE_BROOM : i == -1 ? SB.imgText(SF.SYMBOL_NO_WISH, size, size * 1.4): SB.imgText(cardStr(i), size, size * 1.4);
        SB.add(
            x, SF.HALF_HEIGHT-40, image,
            callback.bind(this), size * 1.4, size);
      }
    }

    if (this.tier.choose_phoenix) {
      size = 40;
      // Button level drawing.
			SC.layer3.drawImage(SF.IMAGE_PHOENIX, 0, 0, SF.IMAGE_PHOENIX.width, SF.IMAGE_PHOENIX.height, SF.HALF_WIDTH-200, SF.HEIGHT * 0.02, 400, 400);
      for (let i = -1; i < SF.SUIT_SIZE; i++) {
        // Using '-1' here to remove the selection.
        let callback = function() {
          this.tier.ChoosePhoenix(i < 0 ? null : i);
        };
        let x =
            SF.WIDTH * 0.5 + (i - (SF.SUIT_SIZE - 1) / 2) * (size * 1.4 + 5);
        let image = i < 0 ? SF.IMAGE_BROOM : SB.imgText(cardStr(i), size, size * 1.4);
        SB.add(
					x, SF.HALF_HEIGHT-40, image, callback.bind(this), size * 1.4, size);
      }
    }

    if (this.tier.choose_dragon) {
      size = 60;
      // Button level drawing.
			SC.layer3.drawImage(SF.IMAGE_DRAGON, 0, 0, SF.IMAGE_DRAGON.width, SF.IMAGE_DRAGON.height, SF.HALF_WIDTH-200, SF.HEIGHT * 0.02, 400, 400);
      let symbols = [SF.SYMBOL_DRAGON_LEFT, SF.SYMBOL_DRAGON_RIGHT];
      for (let i = 0; i < symbols.length; i++) {
        // Using '-1' here to remove the selection.
        let symbol = symbols[i];
        let callback = function() {
          this.tier.ChooseDragon(symbol);
        };
        let x = SF.WIDTH * 0.5 + (i - (symbols.length) / 2) * (size * 1.4 + 5);
			
        let image = symbol === SF.SYMBOL_CLEAR ? SF.IMAGE_BROOM : SB.imgText(symbol, size, size * 1.4);
			
        SB.add(
            x, SF.HALF_HEIGHT-40, SB.imgText(symbol, size, size * 1.4),
            callback.bind(this), size * 1.4, size);
			}
    }
		
		if (table === -1) {
			// Add a spectate option to see all the cards.
      SB.add(
          300, 10, SM.buttSeeAll,
          this.tier.ToggleSeeAllCards.bind(this.tier), size/2, size/2);
			// Join a random table.
			if (this.tier.OpenTables().length !== 0) {
	      SB.add(
	          350, 10, SM.buttDice,
	          this.tier.JoinRandomTable.bind(this.tier), size/2, size/2);
			} else if (this.CanQueue()) {
	      SB.add(
	          350, 10, SM.buttClock,
	          this.JoinRandomQueue.bind(this), size/2, size/2);
			}
			// Add a bot.
	    SB.add(
	        400, 10, SM.buttBot,
	        Gichu.AI.AddBotButton.bind(this.tier), size/2, size/2);					
		} else {  // Table !== -1.
			// Change the 3D view of the table.
	    SB.add(SF.WIDTH - 60, 70,
	        SF.IMAGE_EYES,
	        this.table3d.ToggleSpectateView.bind(this.table3d), 40, 40);		
			// Undo.
	    SB.add(SF.WIDTH - 60, 120,
	        SB.imgText(SF.SYMBOL_UNDO, 30, 30),
	        this.tier.AttemptUndo.bind(this.tier));		
		}
				
				/*
		if (this.show_time_up) {
	    SB.add(SF.HALF_WIDTH - 50, 80,
				SM.buttClock, this.ClearAlertTimer.bind(this));		
		}
		*/
		
  }

  DrawBackground() {
    // "Your turn" indicator - now handled by iconplayer.js.
		/*
    let table = S$.player_tables[this.tier.player_name];
    if (table >= 0 && S$.active_table === table) {
      SU.rect(
          this.botcontext, 0, 0, SF.WIDTH, 40,
        'rgba(255,200,155,0.75)');
      SU.rect(
          this.botcontext, 0, SF.HEIGHT - 40, SF.WIDTH, 115,
          'rgba(255,200,155,0.75)');
      //let color_stops = [0, 'rgba(255,255,255,0)', 0.8, 'rgba(255,255,255,0)', 1, 'rgba(255,255,255,1)'];
      //SU.circleRad(this.botcontext, SF.HALF_WIDTH, SF.HALF_HEIGHT, SF.WIDTH*0.62, color_stops);
    }
		*/

    if (S$.wish !== null) {
      //SU.text(
      //    this.botcontext, SF.SYMBOL_WISH, 100, SF.HEIGHT - 25,
      //    '60pt sans-serif', '#FFF', 'center');
			this.botcontext.drawImage(SF.IMAGE_WISH, 0, 0, SF.IMAGE_WISH.width, SF.IMAGE_WISH.height, 10, SF.HEIGHT - 90, 60, 60);
      SU.text(
          this.botcontext,
          S$.wish === SF.SYMBOL_NO_WISH ? SF.SYMBOL_NO_WISH : cardStr(S$.wish),
          80, SF.HEIGHT - 40, '38pt sans-serif', '#FFF',
          'center');
    }
  }

  DrawCardPass(left_text, cards, right_text, color, xstart) {
    if (!cards || cards.length === 0) {
      return;
    }
    // Note lots duplicated from DrawTrick().
    if (this.first_printed_trick) {
			let y = SF.HALF_HEIGHT*0.73;
      // Draw big.
      const HEIGHT = 150;
      const WIDTH = Math.floor(HEIGHT / SF.CARD_SIZE_RATIO);
      this.first_printed_trick = false;
      for (let i = 0; i < cards.length; i++) {
        let x = xstart + (i - (cards.length - 1) / 2) * WIDTH*0.8;
				let yoff = i == 1 ? 25 : 0;
        this.topcontext.drawImage(
            SM.cards[cards[i]], x - WIDTH / 2, y - HEIGHT - yoff, WIDTH, HEIGHT);
      }
      //let xoff = ((cards.length - 1) / 2) * WIDTH / 2;
			let xoff = WIDTH;
			let arrowoff = 25;
      SU.text(
          this.topcontext, left_text, xstart - xoff - arrowoff+4,
          y - HEIGHT / 2 + 32, '80pt sans-serif', "#444", 'center')
      SU.text(
          this.topcontext, right_text, xstart + xoff + arrowoff+4,
          y - HEIGHT / 2 + 32, '80pt sans-serif', "#444", 'center')
      SU.text(
          this.topcontext, left_text, xstart - xoff - arrowoff,
          y - HEIGHT / 2 + 28, '80pt sans-serif', color, 'center')
      SU.text(
          this.topcontext, right_text, xstart + xoff + arrowoff,
          y - HEIGHT / 2 + 28, '80pt sans-serif', color, 'center')
      return HEIGHT;
    }
		let y = SF.HALF_HEIGHT*0.26;
    // Draw small.
    const HEIGHT = 60;
    const WIDTH = Math.floor(HEIGHT / SF.CARD_SIZE_RATIO);
    for (let i = 0; i < cards.length; i++) {
      let x = xstart + (i - (cards.length - 1) / 2) * WIDTH * 1.1;
			let yoff = i == 1 ? 10 : 0;
      this.topcontext.drawImage(
          SM.cards_small[cards[i]], x - WIDTH / 2, y - HEIGHT - yoff, WIDTH, HEIGHT);
    }
    let xoff = ((cards.length - 1) / 2) * WIDTH * 1.1;
		let arrowoff = 42;
    SU.text(
        this.topcontext, left_text, xstart - xoff - arrowoff+2,
        y - HEIGHT / 2 + 16, '40pt sans-serif', "#444", 'center')
    SU.text(
        this.topcontext, right_text, xstart + xoff + arrowoff+2,
        y - HEIGHT / 2 + 16, '40pt sans-serif', "#444", 'center')
    SU.text(
        this.topcontext, left_text, xstart - xoff - arrowoff,
        y - HEIGHT / 2 + 14, '40pt sans-serif', color, 'center')
    SU.text(
        this.topcontext, right_text, xstart + xoff + arrowoff,
        y - HEIGHT / 2 + 14, '40pt sans-serif', color, 'center')
    return HEIGHT;
  }

  GetPassedCards(do_received) {
    let my_table = S$.player_tables[this.tier.player_name];
    if (!S$.orig_passed_cards || my_table === undefined || my_table === null) {
      return [];
    }
    if (!do_received) {
      // Return passed.
      return S$.orig_passed_cards[my_table];
    }
    // Get received cards, accounting for the order of the pass.
    let received = [];
    for (let i = 0; i < 3; i++) {
      let source_table = plus1(my_table + i);
      // 3nd card from left player. 2nd card from 2nd player, 1st card from
      // right player.
      received.push(S$.orig_passed_cards[source_table][2 - i]);
    }
    return received;
  }

  // Draws the active trick and trick history.
  // Tricks should be drawn back for the last hand, or longer if the player
  // hasn't played yet.
  DrawTricks() {
		// Note the history draw is obsolete and unused.
    if (S$.game_stage === SF.GAME_STAGE_GATHER) {
      return;
    }
    let table = S$.player_tables[this.tier.player_name];
		if (!(table >= 0)) {
			return;
		}
    if (S$.game_stage === SF.GAME_STAGE_TRADE && table >= 0 &&
        S$.picked_up[table]) {
      // Hide the history after picking up.
      return;
    }
		
    let lines_to_print = 5;
    let y = SF.HEIGHT * 0.38;
    this.first_printed_trick = true;

		// Hide the passed cards display after the player has played.
		if (S$.trick) {
			for (let play of S$.trick) {
				let play_table = play.table;
				if (play.shape === SF.SHAPE_DOG) {  // Dog table field is switched.
					play_table = plus2(play_table);
				}
				if (play_table === table) {
					return;
				}
			}
		}
		if (S$.trick_history) {
			for (let trick of S$.trick_history) {
				for (let play of trick) {
					let play_table = play.table;
					if (play.shape === SF.SHAPE_DOG) {  // Dog table field is switched.
						play_table = plus2(play_table);
					}
					if (play_table === table) {
						return;
					}
				}
			}
		}
		//if (S$.trick) {
			// Don't want to cover the cards entirely.
		//	this.botcontext.globalAlpha = 0.4;
		//}
		//if (S$.trick || (S$.trick_history && S$.trick_history.length !== 0)) {
		//	return;
		//}

    // Draw passes, it there's still room.
    //if (lines_to_print <= 0) {
    //  return;
    //}
//    let color_stops = [0, 'rgba(255,255,255,0.3)', 0.9, 'rgba(255,255,255,0.3)', 1, 'rgba(255,255,255,0.5)'];
//    SU.circleRad(this.botcontext, SF.HALF_WIDTH*0.48, SF.HALF_HEIGHT*0.33, SF.WIDTH*0.14, color_stops);
//SU.rectCornerGrad(
//    this.botcontext, 20, x, y, width, height, colorStops, stroke, strokeWidth,
//    horizontal);

		let cards = this.GetPassedCards(/*received=*/ true);
		if (!cards || cards.length === 0) {
		  return;
		}
		let xstart = SF.HALF_WIDTH*0.31;		
		SU.rectCorner(this.topcontext, 20, xstart-SF.HALF_WIDTH*0.22, SF.HALF_HEIGHT*0.05, SF.HALF_WIDTH*0.44, SF.HALF_WIDTH*0.45, 'rgba(55,55,55,1)', 'rgba(0,0,0,0.7)', 2);
    y -= this.DrawCardPass(
             '', this.GetPassedCards(/*received=*/ true), '', '#AAA', xstart) +
        45;
    lines_to_print--;
    //if (lines_to_print <= 0) {
    //  return;
    //}
    y -= this.DrawCardPass(
        '⇽', this.GetPassedCards(/*received=*/ false), '⇾', '#AAA', xstart);
		//this.botcontext.globalAlpha = 1;
  }
	
	DrawShiftedCard(card, card_num, total_cards, table) {
    const height = 50;
    const width = Math.floor(height / SF.CARD_SIZE_RATIO);
		const card_spacing = 33;
		
		let card_image = SU.SmallCardImage(card);
		
		let x = 0;
		let y = 0;
		
		switch (table) {
		case 0:  // Bottom.
			x = SF.HALF_WIDTH+card_num*card_spacing-total_cards*card_spacing/2;
			y = SF.HEIGHT-135;
			break;
		case 1:
			x = card_num*card_spacing+5;
			y = 405;
			break;
		case 2:
			x = SF.HALF_WIDTH+card_num*card_spacing-total_cards*card_spacing/2;
			y = 95;
			break;
		case 3:
			//x = SF.WIDTH-card_num*card_spacing-card_spacing-5;
			x = SF.WIDTH-total_cards*card_spacing+card_num*card_spacing-5;
			y = 405;
			break;
		}
		/*
		x *= 31;  // Card spacing.
		let y = SF.HALF_HEIGHT-95;
		if (table % 2 === 1) y += 150;
		let xy = SU.RotateOnCenter(0, y, -table/4*PIx2);
		*/
		//this.topcontext.drawImage(card_image, SF.HALF_WIDTH+xy.x-width/2+x, SF.HALF_HEIGHT+xy.y-height/2, width, height);
		this.topcontext.drawImage(card_image, x, y, width, height);
	}
	
	// See everything if the player is spectating.
	DrawSeeAll() {
		if (S$.player_tables[this.tier.player_name] !== -1 || !S$.see_all[this.tier.player_name]) {
			return;
		}
		if (!S$.cards) {
			return;
		}
		for (let table = 0; table < 4; table++) {
			let cards = S$.cards[table];
			if (cards && cards.length > 0) {
				if (S$.game_stage === SF.GAME_STAGE_TRADE && !S$.picked_up[table]) {
					cards = cards.slice(0, 8);
				}
		    cards = CardLogic.SortCards(cards);		
				for (let i = 0; i < cards.length; i++) {
					let card = cards[i];
					//let x = (i - (cards.length-1)/2);
					this.DrawShiftedCard(card, i, cards.length, table);
				}
			}
		}
		
	}

	UpdateTimeUp() {
		this.show_time_up = true;
		this.FullRedraw();
		// Player icon will handle the graphic.
		
		/*
		// Draw something to draw attention.
		Math.seedrandom(new Date());
		let play_image = null;
    for (let obj in this.tier.player_icons) {
      play_image = this.tier.player_icons[obj].GetTurnImage();
    }
		for (let i = 0; i < Math.random()*10+8; i++) {
			this.botcontext.drawImage(play_image, Math.random()*SF.WIDTH-play_image.width/2, Math.random()*SF.HEIGHT-play_image.height/2)
		}
		
		this.time_up_timer = setTimeout(this.UpdateTimeUp.bind(this), 2000);  // 2 seconds.
		*/
	}

	StartAlertTimer() {
		if (this.time_up_timer !== null) {
			return;
		}
		this.time_up_timer = setTimeout(this.UpdateTimeUp.bind(this), 10000);  // 10 seconds.
	}

	ClearAlertTrigger() {
		if (this.time_up_timer) {
			clearTimeout(this.time_up_timer);
			this.time_up_timer = null;
		}
	}
	
	ClearAlertTimer() {
		this.ClearAlertTrigger();
		this.show_time_up = false;
		this.FullRedraw();
	}
	
	ShowDragonWait() {
		this.botcontext.drawImage(SF.IMAGE_DRAGON, SF.HALF_WIDTH-SF.IMAGE_DRAGON.width/2, 100)
	}
	
	// Returns true if any slots can hold a queue.
	CanQueue() {
		if (S$.player_queue[this.tier.player_name] >= 0) {
			// Already queued.
			return false;
		}
		let num_tables = 4;
		for (let obj in S$.player_queue) {
			num_tables--;
		}
		return num_tables > 0;
	}
	
	JoinRandomQueue() {
		// If one of the teams already has players queued, choose the other team.
		let available = [true, true, true, true];
		let num_available = 4;
		for (let obj in S$.player_queue) {
			available[S$.player_queue[obj]] = false;
			num_available--;
		}
		if (num_available === 3) {
			// Special case where one of the seats shouldn't be selected.
			for (let i = 0; i < 4; i++) {
				if (!available[i]) {
					available[plus2(i)] = false;
					break;
				}
			}
		}
		let choices = [];
		for (let i = 0; i < 4; i++) {
			if (available[i]) {
				choices.push(i);
			}
		}
		Math.seedrandom(new Date());
		let chosen_table = choices[Math.floor(Math.random()*choices.length)];
    S$$.event_message = {small: SF.SYMBOL_CLOCK+" Random "+this.tier.player_name};
		Gichu.IconPlayer.QueueOnTable(chosen_table, this.tier);
	}

	ShowHandDetails	() {
    SU.PushTier(new Gichu.HandDetailsRenderer(this.tier));
	}
};
})();
