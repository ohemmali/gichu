/*
 * Score Renderer object
 */
(function() {

Gichu.HandDetailsRenderer = class {
	context = null;
  teir = null;
	in_trick = false;
  constructor(tier) {
    this.context = SC.layer2;
    this.tier = tier;
  }
  activate() {
    SG.activeTier = this;
    this.render();
  }
  render() {
		this.in_trick = false;
    SB.clear();
		let table_num = this.tier.GetTableNum();
		if (!(table_num) >= 0) {
			// Spectator.
			table_num = 0;
		}
		SU.rect(this.context, 0, 0, SF.WIDTH, SF.HEIGHT, "#444");
		
		SU.text(this.context, "Hand Details", 30, 40, SF.FONT_XLB, "#AAA", 'left');
		SU.rectCorner(this.context, 5, SF.HALF_WIDTH-100, 10, 200, 40, "#444", "#888", 2);
		let scores = S$.score_history[S$.score_history.length-1].scores;
		let score_text = (scores[table_num]+scores[plus2(table_num)])+" | "+(scores[plus1(table_num)]+scores[plus3(table_num)]);
		SU.text(this.context, score_text, SF.HALF_WIDTH, 40, SF.FONT_XL, "#FFF", 'center');
		
		
    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 100, 20, buttx, this.teardown.bind(this));

		let red_bar_text_y = 108;
		SU.rectCorner(this.context, 10, 10, 70, SF.WIDTH-20, 60, "#866");
		SU.text(this.context, "Pre-pass:", 40, red_bar_text_y, SF.FONT_XL, "#FAA", 'left');
		this.DrawCards(130, 100, S$.orig_cards[table_num]);
		SU.text(this.context, "Pass:", 680, red_bar_text_y, SF.FONT_XL, "#FAA", 'left');
		this.DrawCards(725, 100, S$.orig_passed_cards[table_num], /*skip_sort=*/true);
		SU.text(this.context, "Received:", 900, red_bar_text_y, SF.FONT_XL, "#FAA", 'left');
		this.DrawCards(995, 100, [S$.orig_passed_cards[plus1(table_num)][2], S$.orig_passed_cards[plus2(table_num)][1], S$.orig_passed_cards[plus3(table_num)][0]], /*skip_sort=*/true);
		
		SU.rectCorner(this.context, 10, 10, 150, SF.WIDTH-20, 210, "#686");
		SU.text(this.context, "Post-pass", SF.HALF_WIDTH, 180, SF.FONT_XL, "#AFA", 'center');
		for (let i = 0; i < 4; i++) {
			let table = (i+table_num)%4;
			let cards = S$.orig_cards_resolved[table];
			
			let x = 80 + i%2*(SF.HALF_WIDTH);
			let y = 234 + Math.floor(i/2)*75;
			
			this.PrintPlayerIcon(S$.table_players[table], x, y)
			
			this.DrawCards(x, y, cards);
		}
		
		SU.text(this.context, "Tricks", SF.HALF_WIDTH, 395, SF.FONT_XL, "#AAA", 'center');
		for (let i = 0; i < S$.trick_history.length; i++) {
			let trick = S$.trick_history[i];
			this.PrintTrick(table_num, trick, i, 50+Math.floor(i/5)*400, 430+i%5*75);
		}
  }
	
	PrintTrick(table_num, trick, num_in, x, y) {
		let num = num_in + 1;
		let callback = function() {
			this.LoadTrick(table_num, trick, num);
		}
    SB.add(x-10, y, SB.imgText(num+".", 20, 40), callback.bind(this));
		let last_cards = null;
		let last_player = null;
		for (let play of trick) {
			if (play.cards && play.cards.length > 0) {
				last_cards = play.cards;
				last_player = play.table;
			}
		}
		this.PrintPlayerIcon(S$.table_players[last_player], x+90, y+15);
		this.DrawCards(x+100, y+15, last_cards);
	}
	
	LoadTrick(table_num, trick, num) {
		this.in_trick = true;
    SB.clear();
		SU.rect(this.context, 0, 0, SF.WIDTH, SF.HEIGHT, "#444");
		SU.text(this.context, "Trick "+num, 30, 40, SF.FONT_XLB, "#AAA", 'left');
    let buttx = SU.InitIconImage(SF.SYMBOL_X);
    SB.add(SF.WIDTH - 100, 20, buttx, this.render.bind(this));
		
		let cards = this.CalculateTrickCards(num-1);
		let first_player = trick[0].table;
		if (trick.length === 1 && trick[0].cards.length === 1 && trick[0].cards[0] === SF.DOG) {
			// Special handling for dog.
			first_player = plus2(first_player);
		}
		// Printing is similar to above.
		SU.rectCorner(this.context, 10, 10, 53, SF.WIDTH-20, 164, "#686");
		for (let i = 0; i < 4; i++) {
			let table = (i+table_num)%4;
			let x = 90 + i%2*(SF.HALF_WIDTH);
			let y = 100 + Math.floor(i/2)*75;
			this.PrintPlayerIcon(S$.table_players[table], x, y)
			if (first_player === table) {
				SU.text(this.context, "⇨", x-75, y+15, "30pt sans-serif", "#FFF", 'left');
			}
			this.DrawCards(x, y, cards[table]);
		}
		
		
		for (let i = 0; i < trick.length; i++) {
			let play = trick[i];
			let x = 50 + Math.floor(i/8)*400;
			let y = 250 + i%8*70;
			if (play.wish >= 0) {
				SU.text(this.context, cardStr(play.wish), x+15, y+7, SF.FONT_XL, "#FFF", 'center');
				SU.text(this.context, "wish", x+15, y+33, SF.FONT_XL, "#FFF", 'center');
			}
			let play_table = play.table;
			if (play.cards.length === 1 && play.cards[0] === SF.DOG) {
				play_table = plus2(play_table);
			}			
			this.PrintPlayerIcon(S$.table_players[play_table], x+90, y+15);
			if (play.cards && play.cards.length > 0) {
				this.DrawCards(x+100, y+15, play.cards);
			} else {
				SU.text(this.context, "-", x+150, y+20, SF.FONT_XL, "#FFF", 'left');
			}
		}
	}
	
	// Returns the cards players had at the start of this trick.
	CalculateTrickCards(num) {
		let cards = SU.Clone(S$.orig_cards_resolved);
		for (let i = 0; i < num; i++) {
			let trick = S$.trick_history[i];
			for (let play of trick) {
				if (play.cards && play.cards.length > 0) {
					let table = play.table;
					if (play.cards.length === 1 && play.cards[0] === SF.DOG) {
						table = plus2(table);
					}
					cards[table] = CardLogic.RemoveCards(cards[table], play.cards);
				}				
			}
		}
		return cards;
	}
	
	DrawCards(x, y, cards, skip_sort) {
		if (!skip_sort) {
	    cards = CardLogic.SortCards(cards);
		}
    const height = 50;
    const width = Math.floor(height / SF.CARD_SIZE_RATIO);
		
		for (let c = 0; c < cards.length; c++) {
			let card = cards[c];
			let card_image = SU.SmallCardImage(card);
			this.context.drawImage(card_image, x+c*width*1.05+40, y-25, width, height);
		}
	}
	
	PrintPlayerIcon(name, x, y) {
		if (!name) {
			return;
		}
		let icon = this.tier.player_icons[name];
		if (!icon) {
			return;
		}
		icon.update(x, y, this.context);
	}	

  handleUpdate(deltaTime, movex, movey) {
    // no-op
  }
  handleKey(key) {
    switch (key) {
      case Gichu.Key.ESC:
      case Gichu.Key.X:
      case Gichu.Key.O:
				if (this.in_trick) {
					this.render();
				} else {
	        this.teardown();
				}
        break;
      default:
        error('unrecognized key pressed in handdetailsr: ' + key);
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
